import type { BOMVersion, FilterParameters, Item } from '@/types';
import type { BOMFormValues } from '@/schemas';
import { validateBOMGraph } from '@/utils/calculations';
import { simulateDelay } from './mock/delay';
import { MockApiError, maybeSimulateFailure } from './mock/errors';
import { loadDatabase, withTransaction } from './mock/storage';

export interface BOMWithDetails extends BOMVersion {
  outputItem?: Item;
  inputDetails: Array<{
    itemId: string;
    item?: Item;
    quantityPerUnit: number;
  }>;
}

function enrichBOM(bom: BOMVersion, itemsById: Map<string, Item>): BOMWithDetails {
  return {
    ...bom,
    outputItem: itemsById.get(bom.outputItemId),
    inputDetails: bom.inputs.map((inp) => ({
      itemId: inp.itemId,
      item: itemsById.get(inp.itemId),
      quantityPerUnit: inp.quantityPerUnit,
    })),
  };
}

export const bomApi = {
  async getAll(filters?: FilterParameters): Promise<BOMWithDetails[]> {
    await simulateDelay();
    maybeSimulateFailure('Fetch BOMs');

    const db = loadDatabase();
    const itemsById = new Map(db.items.map((i) => [i.id, i]));
    let list = db.boms.map((b) => enrichBOM(b, itemsById));

    if (filters?.search) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (b) =>
          b.code.toLowerCase().includes(q) ||
          b.outputItem?.name.toLowerCase().includes(q) ||
          b.outputItem?.code.toLowerCase().includes(q)
      );
    }
    if (filters?.status && filters.status !== 'All') {
      list = list.filter((b) => b.status === filters.status);
    }
    if (filters?.process && filters.process !== 'All') {
      list = list.filter((b) => b.requiredProcess === filters.process);
    }

    return list.sort((a, b) => {
      const codeCmp = a.code.localeCompare(b.code);
      if (codeCmp !== 0) return codeCmp;
      return b.versionNumber - a.versionNumber;
    });
  },

  async getById(id: string): Promise<BOMWithDetails> {
    await simulateDelay();
    maybeSimulateFailure('Fetch BOM Details');

    const db = loadDatabase();
    const bom = db.boms.find((b) => b.id === id);
    if (!bom) {
      throw new MockApiError('NOT_FOUND', 'Bill of Materials not found.');
    }
    const itemsById = new Map(db.items.map((i) => [i.id, i]));
    return enrichBOM(bom, itemsById);
  },

  async getByOutputItem(outputItemId: string): Promise<BOMWithDetails | null> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Active BOM');

    const db = loadDatabase();
    const bom = db.boms.find((b) => b.outputItemId === outputItemId && b.status === 'Active');
    if (!bom) return null;
    const itemsById = new Map(db.items.map((i) => [i.id, i]));
    return enrichBOM(bom, itemsById);
  },

  async getWhereUsed(inputItemId: string): Promise<BOMWithDetails[]> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Where Used');

    const db = loadDatabase();
    const itemsById = new Map(db.items.map((i) => [i.id, i]));
    return db.boms
      .filter((b) => b.inputs.some((i) => i.itemId === inputItemId))
      .map((b) => enrichBOM(b, itemsById))
      .sort((a, b) => b.versionNumber - a.versionNumber);
  },

  async create(input: BOMFormValues): Promise<BOMVersion> {
    await simulateDelay();
    maybeSimulateFailure('Create BOM');

    return withTransaction((db) => {
      const outputItem = db.items.find((i) => i.id === input.outputItemId);
      if (!outputItem || outputItem.status !== 'Active') {
        throw new MockApiError('INVALID_ITEM', 'Only active items can be selected as output item.');
      }

      for (const inp of input.inputs) {
        const item = db.items.find((i) => i.id === inp.itemId);
        if (!item || item.status !== 'Active') {
          throw new MockApiError('INVALID_ITEM', 'Only active items can be selected as BOM inputs.');
        }
      }

      const existingActive = db.boms.find(
        (b) => b.outputItemId === input.outputItemId && b.status === 'Active'
      );
      if (existingActive) {
        throw new MockApiError(
          'ACTIVE_BOM_EXISTS',
          `An active BOM (${existingActive.code} v${existingActive.versionNumber}) already exists for ${outputItem.name}. Edit the existing BOM to create a new version.`
        );
      }

      const validation = validateBOMGraph(input.outputItemId, input.inputs, db.boms);
      if (!validation.valid) {
        throw new MockApiError('INVALID_BOM_GRAPH', validation.error ?? 'Invalid BOM structure.');
      }

      const maxVersion = db.boms
        .filter((b) => b.outputItemId === input.outputItemId)
        .reduce((max, b) => Math.max(max, b.versionNumber), 0);

      const now = new Date().toISOString();
      const newBom: BOMVersion = {
        id: `bom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        code: input.code.trim().toUpperCase(),
        outputItemId: input.outputItemId,
        inputs: input.inputs.map((i) => ({
          itemId: i.itemId,
          quantityPerUnit: Number(i.quantityPerUnit),
        })),
        requiredProcess: input.requiredProcess as BOMVersion['requiredProcess'],
        versionNumber: maxVersion + 1,
        status: 'Active',
        notes: input.notes?.trim() ?? '',
        createdAt: now,
        updatedAt: now,
      };

      db.boms.push(newBom);
      return newBom;
    });
  },

  async createVersion(bomId: string, input: BOMFormValues): Promise<BOMVersion> {
    await simulateDelay();
    maybeSimulateFailure('Create BOM Version');

    return withTransaction((db) => {
      const idx = db.boms.findIndex((b) => b.id === bomId);
      if (idx === -1) {
        throw new MockApiError('NOT_FOUND', 'BOM not found.');
      }
      const prev = db.boms[idx];

      const outputItem = db.items.find((i) => i.id === prev.outputItemId);
      if (!outputItem || outputItem.status !== 'Active') {
        throw new MockApiError('INVALID_ITEM', 'Output item must be active.');
      }

      for (const inp of input.inputs) {
        const item = db.items.find((i) => i.id === inp.itemId);
        if (!item || item.status !== 'Active') {
          throw new MockApiError('INVALID_ITEM', 'Only active items can be selected as BOM inputs.');
        }
      }

      const validation = validateBOMGraph(prev.outputItemId, input.inputs, db.boms, prev.id);
      if (!validation.valid) {
        throw new MockApiError('INVALID_BOM_GRAPH', validation.error ?? 'Invalid BOM structure.');
      }

      const now = new Date().toISOString();
      // Archive all previous active versions for this output item
      db.boms = db.boms.map((b) =>
        b.outputItemId === prev.outputItemId && b.status === 'Active'
          ? { ...b, status: 'Archived', updatedAt: now }
          : b
      );

      const maxVersion = db.boms
        .filter((b) => b.outputItemId === prev.outputItemId)
        .reduce((max, b) => Math.max(max, b.versionNumber), 0);

      const newVersion: BOMVersion = {
        id: `bom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        code: input.code.trim().toUpperCase(),
        outputItemId: prev.outputItemId,
        inputs: input.inputs.map((i) => ({
          itemId: i.itemId,
          quantityPerUnit: Number(i.quantityPerUnit),
        })),
        requiredProcess: input.requiredProcess as BOMVersion['requiredProcess'],
        versionNumber: maxVersion + 1,
        status: 'Active',
        notes: input.notes?.trim() ?? '',
        createdAt: now,
        updatedAt: now,
      };

      db.boms.push(newVersion);
      return newVersion;
    });
  },

  async archive(id: string): Promise<BOMVersion> {
    await simulateDelay();
    maybeSimulateFailure('Archive BOM');

    return withTransaction((db) => {
      const idx = db.boms.findIndex((b) => b.id === id);
      if (idx === -1) {
        throw new MockApiError('NOT_FOUND', 'BOM not found.');
      }
      db.boms[idx] = {
        ...db.boms[idx],
        status: 'Archived',
        updatedAt: new Date().toISOString(),
      };
      return db.boms[idx];
    });
  },
};
