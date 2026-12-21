import type {
  Dispatch,
  FilterParameters,
  JobWork,
  ManufacturingProcess,
  MaterialReturn,
  Subcontractor,
  SubcontractorHolding,
} from '@/types';
import type { SubcontractorFormValues } from '@/schemas';
import {
  calculateSubcontractorHoldings,
  filterSuitableActiveSubcontractors,
} from '@/utils/calculations';
import { simulateDelay } from './mock/delay';
import { MockApiError, maybeSimulateFailure } from './mock/errors';
import { loadDatabase, withTransaction } from './mock/storage';

export interface SubcontractorDetailsData {
  subcontractor: Subcontractor;
  jobWorks: JobWork[];
  activeJobWorks: JobWork[];
  holdings: SubcontractorHolding[];
  dispatches: Dispatch[];
  returns: MaterialReturn[];
}

export const subcontractorApi = {
  async getAll(filters?: FilterParameters): Promise<Subcontractor[]> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Subcontractors');

    const db = loadDatabase();
    let list = [...db.subcontractors];

    if (filters?.search) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.contactPerson.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q)
      );
    }
    if (filters?.status && filters.status !== 'All') {
      list = list.filter((s) => s.status === filters.status);
    }
    if (filters?.process && filters.process !== 'All') {
      list = list.filter((s) => s.processes.includes(filters.process as ManufacturingProcess));
    }

    return list.sort((a, b) => a.name.localeCompare(b.name));
  },

  async getSuitableForProcess(process: ManufacturingProcess): Promise<Subcontractor[]> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Suitable Subcontractors');
    const db = loadDatabase();
    return filterSuitableActiveSubcontractors(db.subcontractors, process);
  },

  async getById(id: string): Promise<SubcontractorDetailsData> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Subcontractor Details');

    const db = loadDatabase();
    const subcontractor = db.subcontractors.find((s) => s.id === id);
    if (!subcontractor) {
      throw new MockApiError('NOT_FOUND', 'Subcontractor not found.');
    }

    const jobWorks = db.jobWorks
      .filter((j) => j.subcontractorId === id)
      .sort((a, b) => b.jobDate.localeCompare(a.jobDate));
    const activeJobWorks = jobWorks.filter((j) =>
      ['Draft', 'Ready for Dispatch', 'Dispatched', 'Partially Returned'].includes(j.status)
    );
    const holdings = calculateSubcontractorHoldings(
      db.stockMovements,
      db.items,
      [subcontractor]
    );
    const dispatches = db.dispatches
      .filter((d) => d.subcontractorId === id)
      .sort((a, b) => b.dispatchDate.localeCompare(a.dispatchDate));
    const returns = db.returns
      .filter((r) => r.subcontractorId === id)
      .sort((a, b) => b.returnDate.localeCompare(a.returnDate));

    return {
      subcontractor,
      jobWorks,
      activeJobWorks,
      holdings,
      dispatches,
      returns,
    };
  },

  async create(input: SubcontractorFormValues): Promise<Subcontractor> {
    await simulateDelay();
    maybeSimulateFailure('Create Subcontractor');

    return withTransaction((db) => {
      if (input.processes.length === 0) {
        throw new MockApiError('INVALID_INPUT', 'At least one manufacturing process is required.');
      }
      const now = new Date().toISOString();
      const created: Subcontractor = {
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: input.name.trim(),
        contactPerson: input.contactPerson.trim(),
        phone: input.phone.trim(),
        email: input.email.trim(),
        address: input.address.trim(),
        gstNumber: input.gstNumber?.trim() ? input.gstNumber.trim().toUpperCase() : undefined,
        processes: input.processes as ManufacturingProcess[],
        status: input.status as Subcontractor['status'],
        createdAt: now,
        updatedAt: now,
      };
      db.subcontractors.push(created);
      return created;
    });
  },

  async update(id: string, input: SubcontractorFormValues): Promise<Subcontractor> {
    await simulateDelay();
    maybeSimulateFailure('Update Subcontractor');

    return withTransaction((db) => {
      const idx = db.subcontractors.findIndex((s) => s.id === id);
      if (idx === -1) {
        throw new MockApiError('NOT_FOUND', 'Subcontractor not found.');
      }
      const updated: Subcontractor = {
        ...db.subcontractors[idx],
        name: input.name.trim(),
        contactPerson: input.contactPerson.trim(),
        phone: input.phone.trim(),
        email: input.email.trim(),
        address: input.address.trim(),
        gstNumber: input.gstNumber?.trim() ? input.gstNumber.trim().toUpperCase() : undefined,
        processes: input.processes as ManufacturingProcess[],
        status: input.status as Subcontractor['status'],
        updatedAt: new Date().toISOString(),
      };
      db.subcontractors[idx] = updated;
      return updated;
    });
  },

  async setStatus(id: string, status: Subcontractor['status']): Promise<Subcontractor> {
    await simulateDelay();
    maybeSimulateFailure('Update Subcontractor Status');

    return withTransaction((db) => {
      const idx = db.subcontractors.findIndex((s) => s.id === id);
      if (idx === -1) {
        throw new MockApiError('NOT_FOUND', 'Subcontractor not found.');
      }
      db.subcontractors[idx] = {
        ...db.subcontractors[idx],
        status,
        updatedAt: new Date().toISOString(),
      };
      return db.subcontractors[idx];
    });
  },
};
