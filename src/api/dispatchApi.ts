import type { Dispatch, FilterParameters, JobWork, StockMovement, Subcontractor } from '@/types';
import type { DispatchFormValues } from '@/schemas';
import {
  calculateJobWorkProgress,
  calculateStockSummaries,
  calculateSubcontractorHoldings,
  deriveJobWorkStatus,
  roundQty,
} from '@/utils/calculations';
import { simulateDelay } from './mock/delay';
import { MockApiError, maybeSimulateFailure } from './mock/errors';
import { loadDatabase, withTransaction } from './mock/storage';

export interface DispatchWithDetails extends Dispatch {
  jobWork?: JobWork;
  subcontractor?: Subcontractor;
}

export const dispatchApi = {
  async getAll(filters?: FilterParameters): Promise<DispatchWithDetails[]> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Dispatches');

    const db = loadDatabase();
    const jwMap = new Map(db.jobWorks.map((j) => [j.id, j]));
    const subMap = new Map(db.subcontractors.map((s) => [s.id, s]));

    let list: DispatchWithDetails[] = db.dispatches.map((d) => ({
      ...d,
      jobWork: jwMap.get(d.jobWorkId),
      subcontractor: subMap.get(d.subcontractorId),
    }));

    if (filters?.search) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (d) =>
          d.dispatchNumber.toLowerCase().includes(q) ||
          d.challanNumber.toLowerCase().includes(q) ||
          (d.jobWork?.jobWorkNumber.toLowerCase().includes(q) ?? false) ||
          (d.subcontractor?.name.toLowerCase().includes(q) ?? false)
      );
    }
    if (filters?.subcontractorId && filters.subcontractorId !== 'All') {
      list = list.filter((d) => d.subcontractorId === filters.subcontractorId);
    }

    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getById(id: string): Promise<DispatchWithDetails> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Dispatch Details');

    const db = loadDatabase();
    const dispatch = db.dispatches.find((d) => d.id === id);
    if (!dispatch) {
      throw new MockApiError('NOT_FOUND', 'Dispatch record not found.');
    }

    return {
      ...dispatch,
      jobWork: db.jobWorks.find((j) => j.id === dispatch.jobWorkId),
      subcontractor: db.subcontractors.find((s) => s.id === dispatch.subcontractorId),
    };
  },

  async create(input: DispatchFormValues): Promise<Dispatch> {
    await simulateDelay();
    maybeSimulateFailure('Create Dispatch');

    return withTransaction((db) => {
      const jwIdx = db.jobWorks.findIndex((j) => j.id === input.jobWorkId);
      if (jwIdx === -1) {
        throw new MockApiError('NOT_FOUND', 'Job Work not found.');
      }
      const jobWork = db.jobWorks[jwIdx];

      if (['Cancelled', 'Completed', 'Completed with Variance'].includes(jobWork.status)) {
        throw new MockApiError(
          'INVALID_JOB_STATUS',
          `Cannot dispatch materials for a job work in "${jobWork.status}" status.`
        );
      }

      const normalizedChallan = input.challanNumber.trim().toUpperCase();
      const duplicateChallan = db.dispatches.some(
        (d) =>
          !d.isReversed &&
          !d.reversesDispatchId &&
          d.subcontractorId === jobWork.subcontractorId &&
          d.challanNumber.toUpperCase() === normalizedChallan
      );
      if (duplicateChallan) {
        throw new MockApiError(
          'DUPLICATE_CHALLAN',
          `Challan number "${normalizedChallan}" already exists for this subcontractor.`,
          { challanNumber: `Challan "${normalizedChallan}" already exists for this subcontractor.` }
        );
      }

      const dispatchItems = input.items
        .map((i) => ({ itemId: i.itemId, quantity: roundQty(Number(i.quantity)) }))
        .filter((i) => i.quantity > 0);

      if (dispatchItems.length === 0) {
        throw new MockApiError(
          'INVALID_QTY',
          'At least one input material must have a dispatch quantity greater than zero.'
        );
      }

      const progress = calculateJobWorkProgress(jobWork, db.dispatches, db.returns);
      const stockSummaries = calculateStockSummaries(db.items, db.stockMovements);
      const stockMap = new Map(stockSummaries.map((s) => [s.itemId, s]));
      const itemsById = new Map(db.items.map((i) => [i.id, i]));

      for (const di of dispatchItems) {
        const snapshotInput = jobWork.bomSnapshot.inputs.find((si) => si.itemId === di.itemId);
        if (!snapshotInput) {
          throw new MockApiError('INVALID_INPUT_ITEM', 'Item does not belong to this job work BOM.');
        }

        const remaining = progress.remainingDispatchByItem[di.itemId] ?? 0;
        if (di.quantity > remaining) {
          throw new MockApiError(
            'EXCEEDS_REQUIRED_QTY',
            `Dispatch quantity (${di.quantity} ${snapshotInput.unit}) for ${snapshotInput.itemName} exceeds remaining required quantity (${remaining} ${snapshotInput.unit}).`
          );
        }

        const available = stockMap.get(di.itemId)?.factoryStock ?? 0;
        const itemObj = itemsById.get(di.itemId);
        const unit = itemObj?.unit ?? snapshotInput.unit;
        if (di.quantity > available) {
          throw new MockApiError(
            'INSUFFICIENT_STOCK',
            `Insufficient stock. Available quantity: ${available} ${unit}. Required quantity: ${di.quantity} ${unit}.`
          );
        }
      }

      db.counters.dispatch += 1;
      const now = new Date().toISOString();
      const dispatchNumber = `DSP-2026-${String(db.counters.dispatch).padStart(3, '0')}`;
      const newDispatch: Dispatch = {
        id: `disp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        dispatchNumber,
        jobWorkId: jobWork.id,
        subcontractorId: jobWork.subcontractorId,
        challanNumber: normalizedChallan,
        dispatchDate: input.dispatchDate,
        items: dispatchItems,
        remarks: input.remarks?.trim() ?? '',
        isReversed: false,
        createdAt: now,
      };

      db.dispatches.push(newDispatch);

      for (const di of dispatchItems) {
        db.counters.movement += 1;
        const mov: StockMovement = {
          id: `mov-${Date.now()}-${db.counters.movement}`,
          date: input.dispatchDate,
          itemId: di.itemId,
          movementType: 'Dispatch',
          referenceNumber: dispatchNumber,
          referenceId: newDispatch.id,
          jobWorkId: jobWork.id,
          subcontractorId: jobWork.subcontractorId,
          factoryIn: 0,
          factoryOut: di.quantity,
          subcontractorIn: di.quantity,
          subcontractorOut: 0,
          rejectedQty: 0,
          lossQty: 0,
          remarks: `Dispatched under challan ${normalizedChallan}`,
          createdAt: now,
        };
        db.stockMovements.push(mov);
      }

      const updatedProgress = calculateJobWorkProgress(jobWork, db.dispatches, db.returns);
      db.jobWorks[jwIdx] = {
        ...jobWork,
        status: deriveJobWorkStatus(jobWork.status, updatedProgress),
        updatedAt: now,
      };

      return newDispatch;
    });
  },

  async reverse(dispatchId: string, reason: string): Promise<Dispatch> {
    await simulateDelay();
    maybeSimulateFailure('Reverse Dispatch');

    return withTransaction((db) => {
      if (!reason.trim()) {
        throw new MockApiError('REASON_REQUIRED', 'A reversal reason is required.');
      }

      const idx = db.dispatches.findIndex((d) => d.id === dispatchId);
      if (idx === -1) {
        throw new MockApiError('NOT_FOUND', 'Dispatch record not found.');
      }

      const original = db.dispatches[idx];
      if (original.isReversed || original.reversesDispatchId) {
        throw new MockApiError(
          'ALREADY_REVERSED',
          'This dispatch has already been reversed or is itself a reversal entry.'
        );
      }

      // Check subcontractor still holds enough of each dispatched item (dependent returns check)
      const holdings = calculateSubcontractorHoldings(
        db.stockMovements,
        db.items,
        db.subcontractors
      );
      const holdingMap = new Map(
        holdings
          .filter((h) => h.subcontractorId === original.subcontractorId)
          .map((h) => [h.itemId, h.quantity])
      );

      const jwIdx = db.jobWorks.findIndex((j) => j.id === original.jobWorkId);
      const jobWork = db.jobWorks[jwIdx];
      const progress = calculateJobWorkProgress(jobWork, db.dispatches, db.returns);

      for (const di of original.items) {
        const held = holdingMap.get(di.itemId) ?? 0;
        const dispatchedTotal = progress.dispatchedByItem[di.itemId] ?? 0;
        const consumedTotal = progress.consumedByItem[di.itemId] ?? 0;
        if (held < di.quantity || roundQty(dispatchedTotal - di.quantity) < consumedTotal) {
          throw new MockApiError(
            'REVERSAL_BLOCKED',
            'Cannot reverse this dispatch because dependent material returns have already consumed part of the dispatched quantity.'
          );
        }
      }

      db.counters.dispatch += 1;
      const now = new Date().toISOString();
      const revNumber = `DSP-REV-${String(db.counters.dispatch).padStart(3, '0')}`;

      const reversalDispatch: Dispatch = {
        id: `disp-rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        dispatchNumber: revNumber,
        jobWorkId: original.jobWorkId,
        subcontractorId: original.subcontractorId,
        challanNumber: `REV-${original.challanNumber}`,
        dispatchDate: now.slice(0, 10),
        items: original.items.map((i) => ({ ...i })),
        remarks: `Reversal of ${original.dispatchNumber}: ${reason.trim()}`,
        isReversed: false,
        reversesDispatchId: original.id,
        createdAt: now,
      };

      db.dispatches[idx] = {
        ...original,
        isReversed: true,
        reversedByDispatchId: reversalDispatch.id,
      };
      db.dispatches.push(reversalDispatch);

      db.reversals.push({
        id: `rev-${Date.now()}`,
        entityType: 'Dispatch',
        originalId: original.id,
        reversalId: reversalDispatch.id,
        reason: reason.trim(),
        createdAt: now,
      });

      for (const di of original.items) {
        db.counters.movement += 1;
        db.stockMovements.push({
          id: `mov-${Date.now()}-${db.counters.movement}`,
          date: now.slice(0, 10),
          itemId: di.itemId,
          movementType: 'Dispatch Reversal',
          referenceNumber: revNumber,
          referenceId: reversalDispatch.id,
          jobWorkId: original.jobWorkId,
          subcontractorId: original.subcontractorId,
          factoryIn: di.quantity,
          factoryOut: 0,
          subcontractorIn: 0,
          subcontractorOut: di.quantity,
          rejectedQty: 0,
          lossQty: 0,
          remarks: `Reversal of ${original.dispatchNumber}: ${reason.trim()}`,
          createdAt: now,
        });
      }

      if (jwIdx !== -1) {
        const updatedProgress = calculateJobWorkProgress(jobWork, db.dispatches, db.returns);
        db.jobWorks[jwIdx] = {
          ...jobWork,
          status: deriveJobWorkStatus(jobWork.status, updatedProgress),
          updatedAt: now,
        };
      }

      return reversalDispatch;
    });
  },
};
