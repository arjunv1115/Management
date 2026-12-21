import type {
  FilterParameters,
  Item,
  JobWork,
  MaterialReturn,
  StockMovement,
  Subcontractor,
} from '@/types';
import type { ReturnFormValues } from '@/schemas';
import {
  calculateJobWorkProgress,
  calculateStockSummaries,
  deriveJobWorkStatus,
  roundQty,
} from '@/utils/calculations';
import { simulateDelay } from './mock/delay';
import { MockApiError, maybeSimulateFailure } from './mock/errors';
import { loadDatabase, withTransaction } from './mock/storage';

export interface ReturnWithDetails extends MaterialReturn {
  jobWork?: JobWork;
  subcontractor?: Subcontractor;
  outputItem?: Item;
}

export const returnApi = {
  async getAll(filters?: FilterParameters): Promise<ReturnWithDetails[]> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Returns');

    const db = loadDatabase();
    const jwMap = new Map(db.jobWorks.map((j) => [j.id, j]));
    const subMap = new Map(db.subcontractors.map((s) => [s.id, s]));
    const itemMap = new Map(db.items.map((i) => [i.id, i]));

    let list: ReturnWithDetails[] = db.returns.map((r) => ({
      ...r,
      jobWork: jwMap.get(r.jobWorkId),
      subcontractor: subMap.get(r.subcontractorId),
      outputItem: itemMap.get(r.outputItemId),
    }));

    if (filters?.search) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (r) =>
          r.returnNumber.toLowerCase().includes(q) ||
          r.challanReference.toLowerCase().includes(q) ||
          (r.jobWork?.jobWorkNumber.toLowerCase().includes(q) ?? false) ||
          (r.subcontractor?.name.toLowerCase().includes(q) ?? false)
      );
    }
    if (filters?.subcontractorId && filters.subcontractorId !== 'All') {
      list = list.filter((r) => r.subcontractorId === filters.subcontractorId);
    }

    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getById(id: string): Promise<ReturnWithDetails> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Return Details');

    const db = loadDatabase();
    const ret = db.returns.find((r) => r.id === id);
    if (!ret) {
      throw new MockApiError('NOT_FOUND', 'Return record not found.');
    }

    return {
      ...ret,
      jobWork: db.jobWorks.find((j) => j.id === ret.jobWorkId),
      subcontractor: db.subcontractors.find((s) => s.id === ret.subcontractorId),
      outputItem: db.items.find((i) => i.id === ret.outputItemId),
    };
  },

  async create(input: ReturnFormValues): Promise<MaterialReturn> {
    await simulateDelay();
    maybeSimulateFailure('Record Material Return');

    return withTransaction((db) => {
      const jwIdx = db.jobWorks.findIndex((j) => j.id === input.jobWorkId);
      if (jwIdx === -1) {
        throw new MockApiError('NOT_FOUND', 'Job Work not found.');
      }
      const jobWork = db.jobWorks[jwIdx];

      if (!['Dispatched', 'Partially Returned'].includes(jobWork.status)) {
        throw new MockApiError(
          'INVALID_JOB_STATUS',
          `Cannot record return for job work in "${jobWork.status}" status.`
        );
      }

      const accepted = roundQty(Number(input.acceptedQuantity));
      const rejected = roundQty(Number(input.rejectedQuantity));
      const lost = roundQty(Number(input.lostQuantity));

      if (accepted < 0 || rejected < 0 || lost < 0) {
        throw new MockApiError('INVALID_QTY', 'Quantities cannot be negative.');
      }

      const totalProcessed = roundQty(accepted + rejected + lost);
      if (totalProcessed <= 0) {
        throw new MockApiError(
          'INVALID_QTY',
          'At least one of Accepted, Rejected, or Lost quantity must be greater than zero.'
        );
      }

      if (rejected > 0 && !input.rejectionReason?.trim()) {
        throw new MockApiError(
          'REASON_REQUIRED',
          'Rejection reason is required when rejected quantity is greater than zero.'
        );
      }
      if (lost > 0 && !input.lossReason?.trim()) {
        throw new MockApiError(
          'REASON_REQUIRED',
          'Loss reason is required when lost quantity is greater than zero.'
        );
      }

      const progress = calculateJobWorkProgress(jobWork, db.dispatches, db.returns);
      const varianceQuantity =
        totalProcessed > progress.pendingOutput
          ? roundQty(totalProcessed - progress.pendingOutput)
          : 0;

      if (varianceQuantity > 0 && !input.varianceReason?.trim()) {
        throw new MockApiError(
          'VARIANCE_REASON_REQUIRED',
          `Total return quantity (${totalProcessed}) exceeds pending quantity (${progress.pendingOutput}). A variance reason is required.`
        );
      }

      // Reconcile material consumption against dispatched inputs and BOM
      for (const inp of jobWork.bomSnapshot.inputs) {
        const neededInput = roundQty(inp.quantityPerUnit * totalProcessed);
        const dispatched = progress.dispatchedByItem[inp.itemId] ?? 0;
        const alreadyConsumed = progress.consumedByItem[inp.itemId] ?? 0;
        const availableForJobWork = roundQty(dispatched - alreadyConsumed);

        if (neededInput > availableForJobWork) {
          throw new MockApiError(
            'INSUFFICIENT_DISPATCHED_MATERIAL',
            `Cannot consume ${neededInput} ${inp.unit} of ${inp.itemName}. Only ${availableForJobWork} ${inp.unit} of dispatched material remains unconsumed for this job work.`
          );
        }
      }

      db.counters.return += 1;
      const now = new Date().toISOString();
      const returnNumber = `RET-2026-${String(db.counters.return).padStart(3, '0')}`;

      const newReturn: MaterialReturn = {
        id: `ret-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        returnNumber,
        jobWorkId: jobWork.id,
        subcontractorId: jobWork.subcontractorId,
        outputItemId: jobWork.outputItemId,
        challanReference: input.challanReference.trim().toUpperCase(),
        returnDate: input.returnDate,
        acceptedQuantity: accepted,
        rejectedQuantity: rejected,
        lostQuantity: lost,
        varianceQuantity,
        rejectionReason: input.rejectionReason?.trim() || undefined,
        lossReason: input.lossReason?.trim() || undefined,
        varianceReason: input.varianceReason?.trim() || undefined,
        remarks: input.remarks?.trim() || undefined,
        isReversed: false,
        createdAt: now,
      };

      db.returns.push(newReturn);

      const movementsToAdd: StockMovement[] = [];
      const pushMovement = (mov: Omit<StockMovement, 'id' | 'createdAt'>) => {
        db.counters.movement += 1;
        movementsToAdd.push({
          ...mov,
          id: `mov-${Date.now()}-${db.counters.movement}`,
          createdAt: now,
        });
      };

      if (accepted > 0) {
        pushMovement({
          date: input.returnDate,
          itemId: jobWork.outputItemId,
          movementType: 'Return',
          referenceNumber: returnNumber,
          referenceId: newReturn.id,
          jobWorkId: jobWork.id,
          subcontractorId: jobWork.subcontractorId,
          factoryIn: accepted,
          factoryOut: 0,
          subcontractorIn: 0,
          subcontractorOut: 0,
          rejectedQty: 0,
          lossQty: 0,
          remarks: `Accepted output from ${jobWork.jobWorkNumber}`,
        });
      }

      if (rejected > 0) {
        pushMovement({
          date: input.returnDate,
          itemId: jobWork.outputItemId,
          movementType: 'Rejected Return',
          referenceNumber: returnNumber,
          referenceId: newReturn.id,
          jobWorkId: jobWork.id,
          subcontractorId: jobWork.subcontractorId,
          factoryIn: 0,
          factoryOut: 0,
          subcontractorIn: 0,
          subcontractorOut: 0,
          rejectedQty: rejected,
          lossQty: 0,
          remarks: input.rejectionReason?.trim() ?? 'Rejected output',
        });
      }

      if (lost > 0) {
        pushMovement({
          date: input.returnDate,
          itemId: jobWork.outputItemId,
          movementType: 'Material Loss',
          referenceNumber: returnNumber,
          referenceId: newReturn.id,
          jobWorkId: jobWork.id,
          subcontractorId: jobWork.subcontractorId,
          factoryIn: 0,
          factoryOut: 0,
          subcontractorIn: 0,
          subcontractorOut: 0,
          rejectedQty: 0,
          lossQty: lost,
          remarks: input.lossReason?.trim() ?? 'Material loss',
        });
      }

      for (const inp of jobWork.bomSnapshot.inputs) {
        const consumedQty = roundQty(inp.quantityPerUnit * totalProcessed);
        if (consumedQty > 0) {
          pushMovement({
            date: input.returnDate,
            itemId: inp.itemId,
            movementType: 'Material Consumption',
            referenceNumber: returnNumber,
            referenceId: newReturn.id,
            jobWorkId: jobWork.id,
            subcontractorId: jobWork.subcontractorId,
            factoryIn: 0,
            factoryOut: 0,
            subcontractorIn: 0,
            subcontractorOut: consumedQty,
            rejectedQty: 0,
            lossQty: 0,
            remarks: `Consumed for ${totalProcessed} processed units of ${jobWork.bomSnapshot.outputItemCode}`,
          });
        }
      }

      db.stockMovements.push(...movementsToAdd);

      const updatedProgress = calculateJobWorkProgress(jobWork, db.dispatches, db.returns);
      db.jobWorks[jwIdx] = {
        ...jobWork,
        status: deriveJobWorkStatus(jobWork.status, updatedProgress),
        updatedAt: now,
      };

      return newReturn;
    });
  },

  async reverse(returnId: string, reason: string): Promise<MaterialReturn> {
    await simulateDelay();
    maybeSimulateFailure('Reverse Return');

    return withTransaction((db) => {
      if (!reason.trim()) {
        throw new MockApiError('REASON_REQUIRED', 'A reversal reason is required.');
      }

      const idx = db.returns.findIndex((r) => r.id === returnId);
      if (idx === -1) {
        throw new MockApiError('NOT_FOUND', 'Return record not found.');
      }

      const original = db.returns[idx];
      if (original.isReversed || original.reversesReturnId) {
        throw new MockApiError(
          'ALREADY_REVERSED',
          'This return has already been reversed or is itself a reversal entry.'
        );
      }

      // Ensure reversing accepted stock does not cause negative factory stock
      if (original.acceptedQuantity > 0) {
        const summaries = calculateStockSummaries(db.items, db.stockMovements);
        const outputSummary = summaries.find((s) => s.itemId === original.outputItemId);
        const currentFactory = outputSummary?.factoryStock ?? 0;
        if (currentFactory < original.acceptedQuantity) {
          throw new MockApiError(
            'REVERSAL_BLOCKED',
            `Cannot reverse return because factory stock (${currentFactory}) of the output item is less than the accepted quantity (${original.acceptedQuantity}).`
          );
        }
      }

      const jwIdx = db.jobWorks.findIndex((j) => j.id === original.jobWorkId);
      if (jwIdx === -1) {
        throw new MockApiError('NOT_FOUND', 'Associated job work not found.');
      }
      const jobWork = db.jobWorks[jwIdx];

      db.counters.return += 1;
      const now = new Date().toISOString();
      const revNumber = `RET-REV-${String(db.counters.return).padStart(3, '0')}`;

      const reversalReturn: MaterialReturn = {
        id: `ret-rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        returnNumber: revNumber,
        jobWorkId: original.jobWorkId,
        subcontractorId: original.subcontractorId,
        outputItemId: original.outputItemId,
        challanReference: `REV-${original.challanReference}`,
        returnDate: now.slice(0, 10),
        acceptedQuantity: -original.acceptedQuantity,
        rejectedQuantity: -original.rejectedQuantity,
        lostQuantity: -original.lostQuantity,
        varianceQuantity: -original.varianceQuantity,
        remarks: `Reversal of ${original.returnNumber}: ${reason.trim()}`,
        isReversed: false,
        reversesReturnId: original.id,
        createdAt: now,
      };

      db.returns[idx] = {
        ...original,
        isReversed: true,
        reversedByReturnId: reversalReturn.id,
      };
      db.returns.push(reversalReturn);

      db.reversals.push({
        id: `rev-${Date.now()}`,
        entityType: 'Return',
        originalId: original.id,
        reversalId: reversalReturn.id,
        reason: reason.trim(),
        createdAt: now,
      });

      const totalProcessed = roundQty(
        original.acceptedQuantity + original.rejectedQuantity + original.lostQuantity
      );

      if (original.acceptedQuantity > 0 || original.rejectedQuantity > 0 || original.lostQuantity > 0) {
        db.counters.movement += 1;
        db.stockMovements.push({
          id: `mov-${Date.now()}-${db.counters.movement}`,
          date: now.slice(0, 10),
          itemId: original.outputItemId,
          movementType: 'Return Reversal',
          referenceNumber: revNumber,
          referenceId: reversalReturn.id,
          jobWorkId: original.jobWorkId,
          subcontractorId: original.subcontractorId,
          factoryIn: 0,
          factoryOut: original.acceptedQuantity,
          subcontractorIn: 0,
          subcontractorOut: 0,
          rejectedQty: -original.rejectedQuantity,
          lossQty: -original.lostQuantity,
          remarks: `Reversal of ${original.returnNumber}: ${reason.trim()}`,
          createdAt: now,
        });
      }

      for (const inp of jobWork.bomSnapshot.inputs) {
        const consumedQty = roundQty(inp.quantityPerUnit * totalProcessed);
        if (consumedQty > 0) {
          db.counters.movement += 1;
          db.stockMovements.push({
            id: `mov-${Date.now()}-${db.counters.movement}`,
            date: now.slice(0, 10),
            itemId: inp.itemId,
            movementType: 'Return Reversal',
            referenceNumber: revNumber,
            referenceId: reversalReturn.id,
            jobWorkId: original.jobWorkId,
            subcontractorId: original.subcontractorId,
            factoryIn: 0,
            factoryOut: 0,
            subcontractorIn: consumedQty,
            subcontractorOut: 0,
            rejectedQty: 0,
            lossQty: 0,
            remarks: `Restored consumed input from reversal of ${original.returnNumber}`,
            createdAt: now,
          });
        }
      }

      const updatedProgress = calculateJobWorkProgress(jobWork, db.dispatches, db.returns);
      db.jobWorks[jwIdx] = {
        ...jobWork,
        status: deriveJobWorkStatus(jobWork.status, updatedProgress),
        updatedAt: now,
      };

      return reversalReturn;
    });
  },
};
