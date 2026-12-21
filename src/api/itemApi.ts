import { DEFAULT_PAGE_SIZE } from '@/constants';
import type {
  FilterParameters,
  Item,
  PaginatedResult,
  PaginationParams,
  StockSummary,
} from '@/types';
import type { ItemFormValues } from '@/schemas';
import { calculateStockSummaries } from '@/utils/calculations';
import { simulateDelay } from './mock/delay';
import { MockApiError, maybeSimulateFailure } from './mock/errors';
import { loadDatabase, withTransaction } from './mock/storage';

export interface ItemWithStock extends Item {
  factoryStock: number;
  subcontractorStock: number;
  rejectedStock: number;
  totalAccountedStock: number;
  hasTransactions: boolean;
}

function itemHasTransactions(itemId: string): boolean {
  const db = loadDatabase();
  if (db.stockMovements.some((m) => m.itemId === itemId)) return true;
  if (db.boms.some((b) => b.outputItemId === itemId || b.inputs.some((i) => i.itemId === itemId))) {
    return true;
  }
  if (
    db.jobWorks.some(
      (j) =>
        j.outputItemId === itemId || j.bomSnapshot.inputs.some((inp) => inp.itemId === itemId)
    )
  ) {
    return true;
  }
  return false;
}

export const itemApi = {
  async getAll(
    filters?: FilterParameters,
    pagination?: PaginationParams
  ): Promise<PaginatedResult<ItemWithStock>> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Items');

    const db = loadDatabase();
    const summaries = calculateStockSummaries(db.items, db.stockMovements);
    const summaryMap = new Map<string, StockSummary>(summaries.map((s) => [s.itemId, s]));

    let filtered = db.items.map((item): ItemWithStock => {
      const s = summaryMap.get(item.id);
      return {
        ...item,
        factoryStock: s?.factoryStock ?? 0,
        subcontractorStock: s?.subcontractorStock ?? 0,
        rejectedStock: s?.rejectedStock ?? 0,
        totalAccountedStock: s?.totalAccountedStock ?? 0,
        hasTransactions: itemHasTransactions(item.id),
      };
    });

    if (filters?.search) {
      const q = filters.search.trim().toLowerCase();
      filtered = filtered.filter(
        (i) => i.code.toLowerCase().includes(q) || i.name.toLowerCase().includes(q)
      );
    }
    if (filters?.type && filters.type !== 'All') {
      filtered = filtered.filter((i) => i.type === filters.type);
    }
    if (filters?.status && filters.status !== 'All') {
      filtered = filtered.filter((i) => i.status === filters.status);
    }

    filtered.sort((a, b) => a.code.localeCompare(b.code));

    const total = filtered.length;
    const page = pagination?.page ?? 1;
    const pageSize = pagination?.pageSize ?? DEFAULT_PAGE_SIZE;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const start = (page - 1) * pageSize;

    return {
      items: filtered.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      totalPages,
    };
  },

  async getAllActive(): Promise<Item[]> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Active Items');
    const db = loadDatabase();
    return db.items
      .filter((i) => i.status === 'Active')
      .sort((a, b) => a.code.localeCompare(b.code));
  },

  async getById(id: string): Promise<ItemWithStock> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Item Details');

    const db = loadDatabase();
    const item = db.items.find((i) => i.id === id);
    if (!item) {
      throw new MockApiError('NOT_FOUND', 'Item not found.');
    }

    const summary = calculateStockSummaries([item], db.stockMovements)[0];
    return {
      ...item,
      factoryStock: summary?.factoryStock ?? 0,
      subcontractorStock: summary?.subcontractorStock ?? 0,
      rejectedStock: summary?.rejectedStock ?? 0,
      totalAccountedStock: summary?.totalAccountedStock ?? 0,
      hasTransactions: itemHasTransactions(item.id),
    };
  },

  async create(input: ItemFormValues): Promise<Item> {
    await simulateDelay();
    maybeSimulateFailure('Create Item');

    return withTransaction((db) => {
      const normalizedCode = input.code.trim().toUpperCase();
      if (db.items.some((i) => i.code.toUpperCase() === normalizedCode)) {
        throw new MockApiError('DUPLICATE_CODE', `Item code "${normalizedCode}" already exists.`, {
          code: `Item code "${normalizedCode}" is already in use.`,
        });
      }

      const now = new Date().toISOString();
      const newItem: Item = {
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        code: normalizedCode,
        name: input.name.trim(),
        type: input.type as Item['type'],
        unit: input.unit as Item['unit'],
        description: input.description?.trim() ?? '',
        status: input.status as Item['status'],
        createdAt: now,
        updatedAt: now,
      };

      db.items.push(newItem);
      return newItem;
    });
  },

  async update(id: string, input: ItemFormValues): Promise<Item> {
    await simulateDelay();
    maybeSimulateFailure('Update Item');

    return withTransaction((db) => {
      const idx = db.items.findIndex((i) => i.id === id);
      if (idx === -1) {
        throw new MockApiError('NOT_FOUND', 'Item not found.');
      }

      const existing = db.items[idx];
      const normalizedCode = input.code.trim().toUpperCase();
      if (
        normalizedCode !== existing.code.toUpperCase() &&
        db.items.some((i) => i.id !== id && i.code.toUpperCase() === normalizedCode)
      ) {
        throw new MockApiError('DUPLICATE_CODE', `Item code "${normalizedCode}" already exists.`, {
          code: `Item code "${normalizedCode}" is already in use.`,
        });
      }

      const hasTx =
        db.stockMovements.some((m) => m.itemId === id) ||
        db.boms.some((b) => b.outputItemId === id || b.inputs.some((inp) => inp.itemId === id)) ||
        db.jobWorks.some(
          (j) =>
            j.outputItemId === id || j.bomSnapshot.inputs.some((inp) => inp.itemId === id)
        );

      if (hasTx && (input.type !== existing.type || input.unit !== existing.unit)) {
        throw new MockApiError(
          'LOCKED_FIELDS',
          'Item type and unit of measure cannot be changed because transactions or BOMs already exist for this item.'
        );
      }

      const updated: Item = {
        ...existing,
        code: normalizedCode,
        name: input.name.trim(),
        type: input.type as Item['type'],
        unit: input.unit as Item['unit'],
        description: input.description?.trim() ?? '',
        status: input.status as Item['status'],
        updatedAt: new Date().toISOString(),
      };

      db.items[idx] = updated;
      return updated;
    });
  },

  async setStatus(id: string, status: Item['status']): Promise<Item> {
    await simulateDelay();
    maybeSimulateFailure('Update Item Status');

    return withTransaction((db) => {
      const idx = db.items.findIndex((i) => i.id === id);
      if (idx === -1) {
        throw new MockApiError('NOT_FOUND', 'Item not found.');
      }
      db.items[idx] = {
        ...db.items[idx],
        status,
        updatedAt: new Date().toISOString(),
      };
      return db.items[idx];
    });
  },
};
