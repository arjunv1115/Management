import type {
  FilterParameters,
  Item,
  JobWork,
  StockMovement,
  StockMovementWithBalance,
  StockSummary,
  Subcontractor,
  SubcontractorHolding,
} from '@/types';
import {
  calculateItemMovementLedger,
  calculateStockSummaries,
  calculateSubcontractorHoldings,
} from '@/utils/calculations';
import { simulateDelay } from './mock/delay';
import { MockApiError, maybeSimulateFailure } from './mock/errors';
import { loadDatabase } from './mock/storage';

export interface EnrichedMovement extends StockMovement {
  item?: Item;
  jobWork?: JobWork;
  subcontractor?: Subcontractor;
}

export interface ItemStockDetails {
  summary: StockSummary;
  ledger: Array<
    StockMovementWithBalance & {
      jobWork?: JobWork;
      subcontractor?: Subcontractor;
    }
  >;
  subcontractorHoldings: SubcontractorHolding[];
}

export const stockApi = {
  async getSummary(filters?: FilterParameters): Promise<StockSummary[]> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Stock Summary');

    const db = loadDatabase();
    let summaries = calculateStockSummaries(db.items, db.stockMovements);

    if (filters?.search) {
      const q = filters.search.trim().toLowerCase();
      summaries = summaries.filter(
        (s) => s.itemCode.toLowerCase().includes(q) || s.itemName.toLowerCase().includes(q)
      );
    }
    if (filters?.type && filters.type !== 'All') {
      summaries = summaries.filter((s) => s.itemType === filters.type);
    }
    if (filters?.stockAvailability && filters.stockAvailability !== 'all') {
      if (filters.stockAvailability === 'in_stock') {
        summaries = summaries.filter((s) => s.factoryStock > 0);
      } else if (filters.stockAvailability === 'out_of_stock') {
        summaries = summaries.filter((s) => s.factoryStock <= 0);
      } else if (filters.stockAvailability === 'with_subcontractor') {
        summaries = summaries.filter((s) => s.subcontractorStock > 0);
      }
    }
    if (filters?.subcontractorId && filters.subcontractorId !== 'All') {
      const holdings = calculateSubcontractorHoldings(
        db.stockMovements,
        db.items,
        db.subcontractors
      );
      const itemIdsForSub = new Set(
        holdings
          .filter((h) => h.subcontractorId === filters.subcontractorId)
          .map((h) => h.itemId)
      );
      summaries = summaries.filter((s) => itemIdsForSub.has(s.itemId));
    }

    return summaries.sort((a, b) => a.itemCode.localeCompare(b.itemCode));
  },

  async getItemMovements(itemId: string): Promise<ItemStockDetails> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Item Stock Details');

    const db = loadDatabase();
    const item = db.items.find((i) => i.id === itemId);
    if (!item) {
      throw new MockApiError('NOT_FOUND', 'Item not found.');
    }

    const summary = calculateStockSummaries([item], db.stockMovements)[0];
    const itemMovements = db.stockMovements.filter((m) => m.itemId === itemId);
    const ledgerRaw = calculateItemMovementLedger(itemMovements);

    const jwMap = new Map(db.jobWorks.map((j) => [j.id, j]));
    const subMap = new Map(db.subcontractors.map((s) => [s.id, s]));

    const ledger = ledgerRaw.map((m) => ({
      ...m,
      jobWork: m.jobWorkId ? jwMap.get(m.jobWorkId) : undefined,
      subcontractor: m.subcontractorId ? subMap.get(m.subcontractorId) : undefined,
    }));

    const subcontractorHoldings = calculateSubcontractorHoldings(
      db.stockMovements,
      [item],
      db.subcontractors
    );

    return {
      summary,
      ledger,
      subcontractorHoldings,
    };
  },

  async getAllMovements(filters?: FilterParameters): Promise<EnrichedMovement[]> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Stock Movement History');

    const db = loadDatabase();
    const itemMap = new Map(db.items.map((i) => [i.id, i]));
    const jwMap = new Map(db.jobWorks.map((j) => [j.id, j]));
    const subMap = new Map(db.subcontractors.map((s) => [s.id, s]));

    let list: EnrichedMovement[] = db.stockMovements.map((m) => ({
      ...m,
      item: itemMap.get(m.itemId),
      jobWork: m.jobWorkId ? jwMap.get(m.jobWorkId) : undefined,
      subcontractor: m.subcontractorId ? subMap.get(m.subcontractorId) : undefined,
    }));

    if (filters?.search) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (m) =>
          m.referenceNumber.toLowerCase().includes(q) ||
          (m.item?.code.toLowerCase().includes(q) ?? false) ||
          (m.item?.name.toLowerCase().includes(q) ?? false) ||
          (m.jobWork?.jobWorkNumber.toLowerCase().includes(q) ?? false)
      );
    }
    if (filters?.type && filters.type !== 'All') {
      list = list.filter((m) => m.movementType === filters.type);
    }
    if (filters?.subcontractorId && filters.subcontractorId !== 'All') {
      list = list.filter((m) => m.subcontractorId === filters.subcontractorId);
    }
    if (filters?.dateFrom) {
      list = list.filter((m) => m.date >= filters.dateFrom!);
    }
    if (filters?.dateTo) {
      list = list.filter((m) => m.date <= filters.dateTo!);
    }

    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getSubcontractorHoldings(subcontractorId?: string): Promise<SubcontractorHolding[]> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Subcontractor Holdings');

    const db = loadDatabase();
    let holdings = calculateSubcontractorHoldings(
      db.stockMovements,
      db.items,
      db.subcontractors
    );
    if (subcontractorId && subcontractorId !== 'All') {
      holdings = holdings.filter((h) => h.subcontractorId === subcontractorId);
    }
    return holdings;
  },
};
