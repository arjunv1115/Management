import type {
  BOMInput,
  BOMVersion,
  Dispatch,
  Item,
  JobWork,
  JobWorkBOMSnapshot,
  JobWorkStatus,
  MaterialReturn,
  StockMovement,
  StockMovementWithBalance,
  StockSummary,
  Subcontractor,
  SubcontractorHolding,
} from '@/types';

export function roundQty(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function calculateRequiredInputQuantity(quantityPerUnit: number, outputQuantity: number): number {
  return roundQty(quantityPerUnit * outputQuantity);
}

export function buildJobWorkBOMSnapshot(
  bom: BOMVersion,
  outputItem: Item,
  outputQuantity: number,
  itemsById: Map<string, Item>
): JobWorkBOMSnapshot {
  return {
    bomId: bom.id,
    bomCode: bom.code,
    versionNumber: bom.versionNumber,
    outputItemId: outputItem.id,
    outputItemCode: outputItem.code,
    outputItemName: outputItem.name,
    outputUnit: outputItem.unit,
    requiredProcess: bom.requiredProcess,
    inputs: bom.inputs.map((inp) => {
      const inputItem = itemsById.get(inp.itemId);
      return {
        itemId: inp.itemId,
        itemCode: inputItem?.code ?? 'UNKNOWN',
        itemName: inputItem?.name ?? 'Unknown Item',
        unit: inputItem?.unit ?? 'Nos',
        quantityPerUnit: inp.quantityPerUnit,
        requiredQuantity: calculateRequiredInputQuantity(inp.quantityPerUnit, outputQuantity),
      };
    }),
  };
}

/**
 * Checks whether adding/updating a BOM with `outputItemId` and `inputs`
 * creates a self-reference, duplicate inputs, or a circular dependency across active BOMs.
 */
export function validateBOMGraph(
  outputItemId: string,
  inputs: BOMInput[],
  allBoms: BOMVersion[],
  excludeBomId?: string
): { valid: boolean; error?: string } {
  if (inputs.length === 0) {
    return { valid: false, error: 'At least one input item is required.' };
  }

  const seen = new Set<string>();
  for (const inp of inputs) {
    if (inp.itemId === outputItemId) {
      return { valid: false, error: 'An item cannot be its own BOM input.' };
    }
    if (seen.has(inp.itemId)) {
      return { valid: false, error: 'Duplicate input items are not allowed in a BOM.' };
    }
    if (inp.quantityPerUnit <= 0) {
      return { valid: false, error: 'Input quantity per unit must be greater than zero.' };
    }
    seen.add(inp.itemId);
  }

  // Build adjacency map: outputItem -> inputItemIds for all Active BOMs (plus the candidate)
  const adjacency = new Map<string, string[]>();
  for (const b of allBoms) {
    if (b.status === 'Active' && b.id !== excludeBomId && b.outputItemId !== outputItemId) {
      adjacency.set(
        b.outputItemId,
        b.inputs.map((i) => i.itemId)
      );
    }
  }
  adjacency.set(
    outputItemId,
    inputs.map((i) => i.itemId)
  );

  // DFS from each input of outputItemId to see if we can reach outputItemId
  const visiting = new Set<string>();
  const visited = new Set<string>();

  function hasCycle(node: string): boolean {
    if (visiting.has(node)) return true;
    if (visited.has(node)) return false;

    visiting.add(node);
    const neighbors = adjacency.get(node) ?? [];
    for (const next of neighbors) {
      if (hasCycle(next)) return true;
    }
    visiting.delete(node);
    visited.add(node);
    return false;
  }

  if (hasCycle(outputItemId)) {
    return {
      valid: false,
      error: 'Circular BOM dependency detected. An input item depends on this output item.',
    };
  }

  return { valid: true };
}

export function filterSuitableActiveSubcontractors(
  subcontractors: Subcontractor[],
  requiredProcess: JobWork['requiredProcess']
): Subcontractor[] {
  return subcontractors.filter(
    (s) => s.status === 'Active' && s.processes.includes(requiredProcess)
  );
}

/**
 * Computes stock summary for all items purely from the immutable StockMovement ledger.
 */
export function calculateStockSummaries(items: Item[], movements: StockMovement[]): StockSummary[] {
  const map = new Map<string, StockSummary>();

  for (const item of items) {
    map.set(item.id, {
      itemId: item.id,
      itemCode: item.code,
      itemName: item.name,
      itemType: item.type,
      unit: item.unit,
      status: item.status,
      factoryStock: 0,
      subcontractorStock: 0,
      rejectedStock: 0,
      lossStock: 0,
      totalAccountedStock: 0,
      lastMovementDate: undefined,
    });
  }

  const sorted = [...movements].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  for (const m of sorted) {
    const entry = map.get(m.itemId);
    if (!entry) continue;

    entry.factoryStock = roundQty(entry.factoryStock + m.factoryIn - m.factoryOut);
    entry.subcontractorStock = roundQty(
      entry.subcontractorStock + m.subcontractorIn - m.subcontractorOut
    );
    entry.rejectedStock = roundQty(entry.rejectedStock + m.rejectedQty);
    entry.lossStock = roundQty(entry.lossStock + m.lossQty);
    entry.totalAccountedStock = roundQty(
      entry.factoryStock + entry.subcontractorStock + entry.rejectedStock
    );
    if (!entry.lastMovementDate || m.date > entry.lastMovementDate) {
      entry.lastMovementDate = m.date;
    }
  }

  return Array.from(map.values());
}

/**
 * Computes running balances for a single item's movement ledger in chronological order.
 */
export function calculateItemMovementLedger(movements: StockMovement[]): StockMovementWithBalance[] {
  const sorted = [...movements].sort((a, b) => {
    const dateCmp = a.date.localeCompare(b.date);
    if (dateCmp !== 0) return dateCmp;
    return a.createdAt.localeCompare(b.createdAt);
  });

  let factory = 0;
  let subcontractor = 0;
  let rejected = 0;

  return sorted.map((m) => {
    factory = roundQty(factory + m.factoryIn - m.factoryOut);
    subcontractor = roundQty(subcontractor + m.subcontractorIn - m.subcontractorOut);
    rejected = roundQty(rejected + m.rejectedQty);
    return {
      ...m,
      runningFactoryBalance: factory,
      runningSubcontractorBalance: subcontractor,
      runningRejectedBalance: rejected,
    };
  });
}

/**
 * Computes current material holdings per (subcontractor, item) from the movement ledger.
 */
export function calculateSubcontractorHoldings(
  movements: StockMovement[],
  items: Item[],
  subcontractors: Subcontractor[]
): SubcontractorHolding[] {
  const itemsById = new Map(items.map((i) => [i.id, i]));
  const subsById = new Map(subcontractors.map((s) => [s.id, s]));
  const holdings = new Map<string, number>();

  for (const m of movements) {
    if (!m.subcontractorId) continue;
    const delta = m.subcontractorIn - m.subcontractorOut;
    if (delta === 0) continue;
    const key = `${m.subcontractorId}::${m.itemId}`;
    holdings.set(key, roundQty((holdings.get(key) ?? 0) + delta));
  }

  const result: SubcontractorHolding[] = [];
  for (const [key, qty] of holdings.entries()) {
    if (qty <= 0) continue;
    const [subcontractorId, itemId] = key.split('::');
    const item = itemsById.get(itemId);
    const sub = subsById.get(subcontractorId);
    if (!item || !sub) continue;
    result.push({
      subcontractorId,
      subcontractorName: sub.name,
      itemId,
      itemCode: item.code,
      itemName: item.name,
      unit: item.unit,
      quantity: qty,
    });
  }

  return result.sort((a, b) => a.subcontractorName.localeCompare(b.subcontractorName));
}

export interface JobWorkProgressMetrics {
  plannedOutput: number;
  acceptedOutput: number;
  rejectedOutput: number;
  lostOutput: number;
  totalAccountedOutput: number;
  pendingOutput: number;
  varianceOutput: number;
  dispatchedByItem: Record<string, number>;
  consumedByItem: Record<string, number>;
  remainingDispatchByItem: Record<string, number>;
  hasActiveDispatches: boolean;
  hasActiveReturns: boolean;
  completionPercent: number;
}

export function calculateJobWorkProgress(
  jobWork: JobWork,
  dispatches: Dispatch[],
  returns: MaterialReturn[]
): JobWorkProgressMetrics {
  const activeDispatches = dispatches.filter(
    (d) => d.jobWorkId === jobWork.id && !d.isReversed && !d.reversesDispatchId
  );
  const activeReturns = returns.filter(
    (r) => r.jobWorkId === jobWork.id && !r.isReversed && !r.reversesReturnId
  );

  const dispatchedByItem: Record<string, number> = {};
  for (const d of activeDispatches) {
    for (const item of d.items) {
      dispatchedByItem[item.itemId] = roundQty((dispatchedByItem[item.itemId] ?? 0) + item.quantity);
    }
  }

  let acceptedOutput = 0;
  let rejectedOutput = 0;
  let lostOutput = 0;
  let varianceOutput = 0;

  for (const r of activeReturns) {
    acceptedOutput = roundQty(acceptedOutput + r.acceptedQuantity);
    rejectedOutput = roundQty(rejectedOutput + r.rejectedQuantity);
    lostOutput = roundQty(lostOutput + r.lostQuantity);
    varianceOutput = roundQty(varianceOutput + r.varianceQuantity);
  }

  const totalAccountedOutput = roundQty(acceptedOutput + rejectedOutput + lostOutput);
  const pendingOutput = Math.max(0, roundQty(jobWork.outputQuantity - totalAccountedOutput));

  const consumedByItem: Record<string, number> = {};
  const remainingDispatchByItem: Record<string, number> = {};

  for (const inp of jobWork.bomSnapshot.inputs) {
    consumedByItem[inp.itemId] = roundQty(inp.quantityPerUnit * totalAccountedOutput);
    const disp = dispatchedByItem[inp.itemId] ?? 0;
    remainingDispatchByItem[inp.itemId] = Math.max(0, roundQty(inp.requiredQuantity - disp));
  }

  const completionPercent =
    jobWork.outputQuantity > 0
      ? Math.min(100, Math.round((totalAccountedOutput / jobWork.outputQuantity) * 100))
      : 0;

  return {
    plannedOutput: jobWork.outputQuantity,
    acceptedOutput,
    rejectedOutput,
    lostOutput,
    totalAccountedOutput,
    pendingOutput,
    varianceOutput,
    dispatchedByItem,
    consumedByItem,
    remainingDispatchByItem,
    hasActiveDispatches: activeDispatches.length > 0,
    hasActiveReturns: activeReturns.length > 0,
    completionPercent,
  };
}

export function deriveJobWorkStatus(
  currentStatus: JobWorkStatus,
  metrics: JobWorkProgressMetrics
): JobWorkStatus {
  if (currentStatus === 'Cancelled') return 'Cancelled';
  if (!metrics.hasActiveDispatches && !metrics.hasActiveReturns) {
    return currentStatus === 'Draft' ? 'Draft' : 'Ready for Dispatch';
  }
  if (metrics.totalAccountedOutput === 0) {
    return 'Dispatched';
  }
  if (metrics.totalAccountedOutput < metrics.plannedOutput) {
    return 'Partially Returned';
  }
  if (metrics.rejectedOutput > 0 || metrics.lostOutput > 0 || metrics.varianceOutput !== 0) {
    return 'Completed with Variance';
  }
  return 'Completed';
}
