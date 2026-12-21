import { ITEM_TYPES, JOB_WORK_STATUSES } from '@/constants';
import type { DashboardSummary } from '@/types';
import {
  calculateJobWorkProgress,
  calculateStockSummaries,
  calculateSubcontractorHoldings,
  roundQty,
} from '@/utils/calculations';
import { simulateDelay } from './mock/delay';
import { maybeSimulateFailure } from './mock/errors';
import { loadDatabase } from './mock/storage';

export const dashboardApi = {
  async getSummary(): Promise<DashboardSummary> {
    await simulateDelay();
    maybeSimulateFailure('Fetch Dashboard Summary');

    const db = loadDatabase();
    const stockSummaries = calculateStockSummaries(db.items, db.stockMovements);
    const holdings = calculateSubcontractorHoldings(
      db.stockMovements,
      db.items,
      db.subcontractors
    );

    const activeJobWorkStatuses = new Set([
      'Draft',
      'Ready for Dispatch',
      'Dispatched',
      'Partially Returned',
    ]);
    const completedStatuses = new Set(['Completed', 'Completed with Variance']);

    const pendingReturnJobWorks = db.jobWorks
      .filter((j) => ['Dispatched', 'Partially Returned'].includes(j.status))
      .map((jw) => {
        const p = calculateJobWorkProgress(jw, db.dispatches, db.returns);
        return {
          jobWork: jw,
          plannedQty: p.plannedOutput,
          acceptedQty: p.acceptedOutput,
          rejectedQty: p.rejectedOutput,
          lostQty: p.lostOutput,
          pendingQty: p.pendingOutput,
        };
      })
      .filter((x) => x.pendingQty > 0);

    const statusDistribution = JOB_WORK_STATUSES.map((status) => ({
      status,
      count: db.jobWorks.filter((j) => j.status === status).length,
    }));

    const stockByCategory = ITEM_TYPES.map((category) => {
      const catItems = stockSummaries.filter((s) => s.itemType === category);
      return {
        category,
        factoryStock: roundQty(catItems.reduce((sum, s) => sum + s.factoryStock, 0)),
        subcontractorStock: roundQty(catItems.reduce((sum, s) => sum + s.subcontractorStock, 0)),
      };
    });

    const subHoldingsMap = new Map<
      string,
      { subcontractorId: string; subcontractorName: string; itemCount: number; totalQuantity: number }
    >();
    for (const h of holdings) {
      const curr = subHoldingsMap.get(h.subcontractorId) ?? {
        subcontractorId: h.subcontractorId,
        subcontractorName: h.subcontractorName,
        itemCount: 0,
        totalQuantity: 0,
      };
      curr.itemCount += 1;
      curr.totalQuantity = roundQty(curr.totalQuantity + h.quantity);
      subHoldingsMap.set(h.subcontractorId, curr);
    }

    return {
      totalItems: db.items.length,
      activeItems: db.items.filter((i) => i.status === 'Active').length,
      totalSubcontractors: db.subcontractors.length,
      activeSubcontractors: db.subcontractors.filter((s) => s.status === 'Active').length,
      activeJobWorks: db.jobWorks.filter((j) => activeJobWorkStatuses.has(j.status)).length,
      pendingReturnsCount: pendingReturnJobWorks.length,
      totalFactoryStockUnits: roundQty(
        stockSummaries.reduce((sum, s) => sum + s.factoryStock, 0)
      ),
      totalSubcontractorStockUnits: roundQty(
        stockSummaries.reduce((sum, s) => sum + s.subcontractorStock, 0)
      ),
      completedJobWorks: db.jobWorks.filter((j) => completedStatuses.has(j.status)).length,
      statusDistribution,
      stockByCategory,
      recentJobWorks: [...db.jobWorks]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 5),
      recentMovements: [...db.stockMovements]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 6),
      pendingReturnJobWorks,
      subcontractorHoldingsSummary: Array.from(subHoldingsMap.values()),
    };
  },
};
