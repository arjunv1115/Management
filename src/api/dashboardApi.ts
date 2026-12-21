import { ITEM_TYPES, JOB_WORK_STATUSES, MANUFACTURING_PROCESSES } from '@/constants';
import type { DashboardSummary } from '@/types';
import {
  calculateJobWorkProgress,
  calculateStockSummaries,
  calculateSubcontractorHoldings,
  roundQty,
} from '@/utils/calculations';
import { todayISO } from '@/utils/formatters';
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

    const today = todayISO();
    const todayMs = new Date(today).getTime();
    const overdueJobWorks = db.jobWorks
      .filter((j) => activeJobWorkStatuses.has(j.status) && j.expectedReturnDate < today)
      .map((jw) => {
        const p = calculateJobWorkProgress(jw, db.dispatches, db.returns);
        const dueMs = new Date(jw.expectedReturnDate).getTime();
        const daysOverdue = Math.max(1, Math.round((todayMs - dueMs) / (1000 * 60 * 60 * 24)));
        return {
          jobWork: jw,
          pendingQty: p.pendingOutput,
          daysOverdue,
        };
      })
      .sort((a, b) => b.daysOverdue - a.daysOverdue);

    const lowStockItems = stockSummaries
      .filter((s) => s.status === 'Active' && s.factoryStock <= 5)
      .sort((a, b) => a.factoryStock - b.factoryStock);

    const validReturns = db.returns.filter((r) => !r.isReversed && !r.reversesReturnId);
    const accepted = roundQty(validReturns.reduce((sum, r) => sum + r.acceptedQuantity, 0));
    const rejected = roundQty(validReturns.reduce((sum, r) => sum + r.rejectedQuantity, 0));
    const lost = roundQty(validReturns.reduce((sum, r) => sum + r.lostQuantity, 0));
    const totalProcessed = roundQty(accepted + rejected + lost);

    const qualityMetrics = {
      totalProcessed,
      accepted,
      rejected,
      lost,
      acceptanceRate: totalProcessed > 0 ? Math.round((accepted / totalProcessed) * 1000) / 10 : 100,
      rejectionRate: totalProcessed > 0 ? Math.round((rejected / totalProcessed) * 1000) / 10 : 0,
      lossRate: totalProcessed > 0 ? Math.round((lost / totalProcessed) * 1000) / 10 : 0,
    };

    const processWorkload = MANUFACTURING_PROCESSES.map((process) => {
      const matching = db.jobWorks.filter((j) => j.requiredProcess === process);
      return {
        process,
        activeCount: matching.filter((j) => activeJobWorkStatuses.has(j.status)).length,
        completedCount: matching.filter((j) => completedStatuses.has(j.status)).length,
      };
    }).filter((p) => p.activeCount > 0 || p.completedCount > 0);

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
      overdueJobWorks,
      lowStockItems,
      qualityMetrics,
      processWorkload,
    };
  },
};
