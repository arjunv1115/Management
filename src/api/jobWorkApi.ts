import { DEFAULT_PAGE_SIZE } from '@/constants';
import type {
  Dispatch,
  FilterParameters,
  JobWork,
  MaterialReturn,
  PaginatedResult,
  PaginationParams,
  Reversal,
  Subcontractor,
} from '@/types';
import type { JobWorkFormValues } from '@/schemas';
import {
  buildJobWorkBOMSnapshot,
  calculateJobWorkProgress,
  type JobWorkProgressMetrics,
} from '@/utils/calculations';
import { simulateDelay } from './mock/delay';
import { MockApiError, maybeSimulateFailure } from './mock/errors';
import { loadDatabase, withTransaction } from './mock/storage';

export interface JobWorkWithDetails extends JobWork {
  subcontractor?: Subcontractor;
  progress: JobWorkProgressMetrics;
}

export interface JobWorkDetailBundle {
  jobWork: JobWork;
  subcontractor?: Subcontractor;
  progress: JobWorkProgressMetrics;
  dispatches: Dispatch[];
  returns: MaterialReturn[];
  reversals: Reversal[];
}

export const jobWorkApi = {
  async getAll(
    filters?: FilterParameters,
    pagination?: PaginationParams
  ): Promise<PaginatedResult<JobWorkWithDetails>> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Job Works');

    const db = loadDatabase();
    const subsById = new Map(db.subcontractors.map((s) => [s.id, s]));

    let list: JobWorkWithDetails[] = db.jobWorks.map((jw) => ({
      ...jw,
      subcontractor: subsById.get(jw.subcontractorId),
      progress: calculateJobWorkProgress(jw, db.dispatches, db.returns),
    }));

    if (filters?.search) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (j) =>
          j.jobWorkNumber.toLowerCase().includes(q) ||
          j.bomSnapshot.outputItemName.toLowerCase().includes(q) ||
          j.bomSnapshot.outputItemCode.toLowerCase().includes(q) ||
          (j.subcontractor?.name.toLowerCase().includes(q) ?? false)
      );
    }
    if (filters?.status && filters.status !== 'All') {
      list = list.filter((j) => j.status === filters.status);
    }
    if (filters?.subcontractorId && filters.subcontractorId !== 'All') {
      list = list.filter((j) => j.subcontractorId === filters.subcontractorId);
    }
    if (filters?.dateFrom) {
      list = list.filter((j) => j.jobDate >= filters.dateFrom!);
    }
    if (filters?.dateTo) {
      list = list.filter((j) => j.jobDate <= filters.dateTo!);
    }

    list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const total = list.length;
    const page = pagination?.page ?? 1;
    const pageSize = pagination?.pageSize ?? DEFAULT_PAGE_SIZE;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const start = (page - 1) * pageSize;

    return {
      items: list.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      totalPages,
    };
  },

  async getNextNumber(): Promise<string> {
    await simulateDelay();
    const db = loadDatabase();
    const next = db.counters.jobWork + 1;
    return `JW-2026-${String(next).padStart(3, '0')}`;
  },

  async getById(id: string): Promise<JobWorkDetailBundle> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Job Work Details');

    const db = loadDatabase();
    const jobWork = db.jobWorks.find((j) => j.id === id);
    if (!jobWork) {
      throw new MockApiError('NOT_FOUND', 'Job Work not found.');
    }

    const subcontractor = db.subcontractors.find((s) => s.id === jobWork.subcontractorId);
    const dispatches = db.dispatches
      .filter((d) => d.jobWorkId === id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const returns = db.returns
      .filter((r) => r.jobWorkId === id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const relatedIds = new Set([...dispatches.map((d) => d.id), ...returns.map((r) => r.id)]);
    const reversals = db.reversals.filter((rev) => relatedIds.has(rev.originalId));

    return {
      jobWork,
      subcontractor,
      progress: calculateJobWorkProgress(jobWork, db.dispatches, db.returns),
      dispatches,
      returns,
      reversals,
    };
  },

  async create(input: JobWorkFormValues): Promise<JobWork> {
    await simulateDelay();
    maybeSimulateFailure('Create Job Work');

    return withTransaction((db) => {
      const normalizedNumber = input.jobWorkNumber.trim().toUpperCase();
      if (db.jobWorks.some((j) => j.jobWorkNumber.toUpperCase() === normalizedNumber)) {
        throw new MockApiError(
          'DUPLICATE_NUMBER',
          `Job Work number "${normalizedNumber}" already exists.`,
          { jobWorkNumber: `Job Work number "${normalizedNumber}" is already in use.` }
        );
      }

      if (input.outputQuantity <= 0) {
        throw new MockApiError('INVALID_QTY', 'Output quantity must be greater than zero.');
      }

      const outputItem = db.items.find((i) => i.id === input.outputItemId);
      if (!outputItem || outputItem.status !== 'Active') {
        throw new MockApiError('INVALID_ITEM', 'Selected output item must be active.');
      }

      const activeBom = db.boms.find(
        (b) => b.outputItemId === input.outputItemId && b.status === 'Active'
      );
      if (!activeBom) {
        throw new MockApiError(
          'NO_ACTIVE_BOM',
          `No active BOM found for "${outputItem.name}". Create an active BOM first.`
        );
      }

      const subcontractor = db.subcontractors.find((s) => s.id === input.subcontractorId);
      if (!subcontractor || subcontractor.status !== 'Active') {
        throw new MockApiError('INVALID_SUBCONTRACTOR', 'Selected subcontractor must be active.');
      }
      if (!subcontractor.processes.includes(activeBom.requiredProcess)) {
        throw new MockApiError(
          'UNSUITABLE_SUBCONTRACTOR',
          `${subcontractor.name} does not offer the required process "${activeBom.requiredProcess}".`
        );
      }

      const itemsById = new Map(db.items.map((i) => [i.id, i]));
      const bomSnapshot = buildJobWorkBOMSnapshot(
        activeBom,
        outputItem,
        Number(input.outputQuantity),
        itemsById
      );

      const now = new Date().toISOString();
      db.counters.jobWork += 1;

      const created: JobWork = {
        id: `jw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        jobWorkNumber: normalizedNumber,
        outputItemId: outputItem.id,
        outputQuantity: Number(input.outputQuantity),
        bomId: activeBom.id,
        bomVersion: activeBom.versionNumber,
        bomSnapshot,
        requiredProcess: activeBom.requiredProcess,
        subcontractorId: subcontractor.id,
        jobDate: input.jobDate,
        expectedReturnDate: input.expectedReturnDate,
        status: input.status,
        remarks: input.remarks?.trim() ?? '',
        createdAt: now,
        updatedAt: now,
      };

      db.jobWorks.push(created);
      return created;
    });
  },

  async update(id: string, input: JobWorkFormValues): Promise<JobWork> {
    await simulateDelay();
    maybeSimulateFailure('Update Job Work');

    return withTransaction((db) => {
      const idx = db.jobWorks.findIndex((j) => j.id === id);
      if (idx === -1) {
        throw new MockApiError('NOT_FOUND', 'Job Work not found.');
      }

      const existing = db.jobWorks[idx];
      const hasActiveDispatches = db.dispatches.some(
        (d) => d.jobWorkId === id && !d.isReversed && !d.reversesDispatchId
      );

      if (hasActiveDispatches) {
        throw new MockApiError(
          'JOB_WORK_LOCKED',
          'This job work cannot be edited because material has already been dispatched.'
        );
      }

      if (existing.status === 'Cancelled' || existing.status === 'Completed') {
        throw new MockApiError(
          'JOB_WORK_LOCKED',
          `Job work in "${existing.status}" status cannot be edited.`
        );
      }

      const normalizedNumber = input.jobWorkNumber.trim().toUpperCase();
      if (
        normalizedNumber !== existing.jobWorkNumber.toUpperCase() &&
        db.jobWorks.some((j) => j.id !== id && j.jobWorkNumber.toUpperCase() === normalizedNumber)
      ) {
        throw new MockApiError(
          'DUPLICATE_NUMBER',
          `Job Work number "${normalizedNumber}" already exists.`
        );
      }

      const outputItem = db.items.find((i) => i.id === input.outputItemId);
      if (!outputItem || outputItem.status !== 'Active') {
        throw new MockApiError('INVALID_ITEM', 'Selected output item must be active.');
      }

      let bomToUse = db.boms.find((b) => b.id === existing.bomId);
      if (input.outputItemId !== existing.outputItemId || !bomToUse) {
        bomToUse = db.boms.find(
          (b) => b.outputItemId === input.outputItemId && b.status === 'Active'
        );
      }
      if (!bomToUse) {
        throw new MockApiError('NO_ACTIVE_BOM', 'No active BOM found for the selected output item.');
      }

      const subcontractor = db.subcontractors.find((s) => s.id === input.subcontractorId);
      if (!subcontractor || subcontractor.status !== 'Active') {
        throw new MockApiError('INVALID_SUBCONTRACTOR', 'Selected subcontractor must be active.');
      }
      if (!subcontractor.processes.includes(bomToUse.requiredProcess)) {
        throw new MockApiError(
          'UNSUITABLE_SUBCONTRACTOR',
          `${subcontractor.name} does not offer the required process "${bomToUse.requiredProcess}".`
        );
      }

      const itemsById = new Map(db.items.map((i) => [i.id, i]));
      const bomSnapshot = buildJobWorkBOMSnapshot(
        bomToUse,
        outputItem,
        Number(input.outputQuantity),
        itemsById
      );

      const updated: JobWork = {
        ...existing,
        jobWorkNumber: normalizedNumber,
        outputItemId: outputItem.id,
        outputQuantity: Number(input.outputQuantity),
        bomId: bomToUse.id,
        bomVersion: bomToUse.versionNumber,
        bomSnapshot,
        requiredProcess: bomToUse.requiredProcess,
        subcontractorId: subcontractor.id,
        jobDate: input.jobDate,
        expectedReturnDate: input.expectedReturnDate,
        status: input.status,
        remarks: input.remarks?.trim() ?? '',
        updatedAt: new Date().toISOString(),
      };

      db.jobWorks[idx] = updated;
      return updated;
    });
  },

  async cancel(id: string): Promise<JobWork> {
    await simulateDelay();
    maybeSimulateFailure('Cancel Job Work');

    return withTransaction((db) => {
      const idx = db.jobWorks.findIndex((j) => j.id === id);
      if (idx === -1) {
        throw new MockApiError('NOT_FOUND', 'Job Work not found.');
      }

      const existing = db.jobWorks[idx];
      const hasActiveDispatches = db.dispatches.some(
        (d) => d.jobWorkId === id && !d.isReversed && !d.reversesDispatchId
      );

      if (hasActiveDispatches) {
        throw new MockApiError(
          'CANCEL_RESTRICTED',
          'Job work cannot be cancelled because materials have already been dispatched.'
        );
      }

      if (existing.status === 'Cancelled') {
        throw new MockApiError('ALREADY_CANCELLED', 'Job work is already cancelled.');
      }

      db.jobWorks[idx] = {
        ...existing,
        status: 'Cancelled',
        updatedAt: new Date().toISOString(),
      };
      return db.jobWorks[idx];
    });
  },
};
