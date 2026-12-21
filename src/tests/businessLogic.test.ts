import { describe, it, expect } from 'vitest';
import {
  calculateItemMovementLedger,
  calculateRequiredInputQuantity,
  calculateStockSummaries,
  filterSuitableActiveSubcontractors,
  validateBOMGraph,
} from '@/utils/calculations';
import { itemApi } from '@/api/itemApi';
import { bomApi } from '@/api/bomApi';
import { subcontractorApi } from '@/api/subcontractorApi';
import { jobWorkApi } from '@/api/jobWorkApi';
import { dispatchApi } from '@/api/dispatchApi';
import { returnApi } from '@/api/returnApi';
import { stockApi } from '@/api/stockApi';
import { loadDatabase } from '@/api/mock/storage';
import { todayISO, addDaysISO } from '@/utils/formatters';

describe('Manufacturing Inventory Manager - Business Rules & Ledger', () => {
  it('1. calculates BOM input requirements accurately', () => {
    expect(calculateRequiredInputQuantity(1, 100)).toBe(100);
    expect(calculateRequiredInputQuantity(2, 100)).toBe(200);
    expect(calculateRequiredInputQuantity(1.5, 25)).toBe(37.5);
  });

  it('2. prevents an item from being its own BOM input', async () => {
    const res = validateBOMGraph('item-cp001', [{ itemId: 'item-cp001', quantityPerUnit: 1 }], []);
    expect(res.valid).toBe(false);
    expect(res.error).toMatch(/own BOM input/i);

    await expect(
      bomApi.create({
        code: 'BOM-SELF',
        outputItemId: 'item-cp001',
        requiredProcess: 'Assembly',
        inputs: [{ itemId: 'item-cp001', quantityPerUnit: 1 }],
      })
    ).rejects.toThrow(/own BOM input/i);
  });

  it('3. prevents duplicate BOM inputs', () => {
    const res = validateBOMGraph(
      'item-sf001',
      [
        { itemId: 'item-cp001', quantityPerUnit: 1 },
        { itemId: 'item-cp001', quantityPerUnit: 2 },
      ],
      []
    );
    expect(res.valid).toBe(false);
    expect(res.error).toMatch(/duplicate/i);
  });

  it('4. prevents circular BOM dependencies', async () => {
    // Seed has FP001 -> SF001 -> CP001. Trying to make CP001 depend on FP001 creates a cycle.
    const db = loadDatabase();
    const res = validateBOMGraph('item-cp001', [{ itemId: 'item-fp001', quantityPerUnit: 1 }], db.boms);
    expect(res.valid).toBe(false);
    expect(res.error).toMatch(/circular/i);

    await expect(
      bomApi.create({
        code: 'BOM-CYCLE',
        outputItemId: 'item-cp001',
        requiredProcess: 'CNC Machining',
        inputs: [{ itemId: 'item-fp001', quantityPerUnit: 1 }],
      })
    ).rejects.toThrow(/circular/i);
  });

  it('5. filters suitable active subcontractors by required process', async () => {
    const db = loadDatabase();
    const assemblySubs = filterSuitableActiveSubcontractors(db.subcontractors, 'Assembly');
    expect(assemblySubs.length).toBeGreaterThan(0);
    expect(assemblySubs.every((s) => s.status === 'Active' && s.processes.includes('Assembly'))).toBe(
      true
    );

    // Deactivate one and verify it is excluded
    await subcontractorApi.setStatus(assemblySubs[0].id, 'Inactive');
    const updatedSubs = await subcontractorApi.getSuitableForProcess('Assembly');
    expect(updatedSubs.some((s) => s.id === assemblySubs[0].id)).toBe(false);
  });

  it('6. prevents dispatch when factory stock is insufficient', async () => {
    // JW-004 is Ready for Dispatch for 20 FP001 (requires 20 SF001, 20 SF003, 100 RM003, 20 CP006)
    // Make a new JW for 1000 SF001 which exceeds available stock of CP001/CP002/CP003
    const jw = await jobWorkApi.create({
      jobWorkNumber: 'JW-TEST-LOWSTOCK',
      outputItemId: 'item-sf001',
      outputQuantity: 1000,
      subcontractorId: 'sub-001',
      jobDate: todayISO(),
      expectedReturnDate: addDaysISO(5),
      status: 'Ready for Dispatch',
    });

    await expect(
      dispatchApi.create({
        jobWorkId: jw.id,
        challanNumber: 'CH-LOW-1',
        dispatchDate: todayISO(),
        items: [
          { itemId: 'item-cp001', quantity: 1000 },
          { itemId: 'item-cp002', quantity: 100 },
          { itemId: 'item-cp003', quantity: 100 },
        ],
      })
    ).rejects.toThrow(/Insufficient stock/i);
  });

  it('7 & 8. decreases factory stock and increases subcontractor holdings after dispatch', async () => {
    const beforeStock = await stockApi.getSummary();
    const shaftBefore = beforeStock.find((s) => s.itemId === 'item-cp001')!;
    const rotorBefore = beforeStock.find((s) => s.itemId === 'item-cp002')!;

    const jw = await jobWorkApi.create({
      jobWorkNumber: 'JW-TEST-DISP',
      outputItemId: 'item-sf001',
      outputQuantity: 10,
      subcontractorId: 'sub-001',
      jobDate: todayISO(),
      expectedReturnDate: addDaysISO(5),
      status: 'Ready for Dispatch',
    });

    await dispatchApi.create({
      jobWorkId: jw.id,
      challanNumber: 'CH-DISP-1',
      dispatchDate: todayISO(),
      items: [
        { itemId: 'item-cp001', quantity: 10 },
        { itemId: 'item-cp002', quantity: 10 },
        { itemId: 'item-cp003', quantity: 20 },
      ],
    });

    const afterStock = await stockApi.getSummary();
    const shaftAfter = afterStock.find((s) => s.itemId === 'item-cp001')!;
    const rotorAfter = afterStock.find((s) => s.itemId === 'item-cp002')!;

    expect(shaftAfter.factoryStock).toBe(shaftBefore.factoryStock - 10);
    expect(shaftAfter.subcontractorStock).toBe(shaftBefore.subcontractorStock + 10);
    expect(rotorAfter.factoryStock).toBe(rotorBefore.factoryStock - 10);
    expect(rotorAfter.subcontractorStock).toBe(rotorBefore.subcontractorStock + 10);
  });

  it('9 & 10. reconciles partial returns, accepted, rejected, and lost quantities', async () => {
    // Seeded JW-002 has planned 40 SF002, already 20 accepted, 2 rejected, 1 lost (23 accounted, 17 pending)
    const before = await jobWorkApi.getById('jw-002');
    expect(before.progress.pendingOutput).toBe(17);

    await returnApi.create({
      jobWorkId: 'jw-002',
      challanReference: 'SUB-CH-900',
      returnDate: todayISO(),
      acceptedQuantity: 10,
      rejectedQuantity: 2,
      lostQuantity: 0,
      rejectionReason: 'Surface scratch',
    });

    const after = await jobWorkApi.getById('jw-002');
    expect(after.progress.acceptedOutput).toBe(30);
    expect(after.progress.rejectedOutput).toBe(4);
    expect(after.progress.lostOutput).toBe(1);
    expect(after.progress.pendingOutput).toBe(5);
    expect(after.jobWork.status).toBe('Partially Returned');
  });

  it('11 & 12. locks job work editing and cancellation after first dispatch', async () => {
    // jw-003 is Dispatched
    await expect(
      jobWorkApi.update('jw-003', {
        jobWorkNumber: 'JW-2026-003',
        outputItemId: 'item-sf003',
        outputQuantity: 35,
        subcontractorId: 'sub-004',
        jobDate: '2026-12-10',
        expectedReturnDate: '2026-12-22',
        status: 'Ready for Dispatch',
      })
    ).rejects.toThrow(/cannot be edited/i);

    await expect(jobWorkApi.cancel('jw-003')).rejects.toThrow(/cannot be cancelled/i);

    // jw-004 has no dispatches, so cancellation succeeds
    const cancelled = await jobWorkApi.cancel('jw-004');
    expect(cancelled.status).toBe('Cancelled');
  });

  it('13. ensures BOM edits create a new version without affecting existing job works', async () => {
    const jwBefore = await jobWorkApi.getById('jw-004');
    expect(jwBefore.jobWork.bomVersion).toBe(1);
    const oldInputCount = jwBefore.jobWork.bomSnapshot.inputs.length;

    const newBom = await bomApi.createVersion('bom-fp001-v1', {
      code: 'BOM-FP001',
      outputItemId: 'item-fp001',
      requiredProcess: 'Assembly',
      inputs: [
        { itemId: 'item-sf001', quantityPerUnit: 2 },
        { itemId: 'item-sf003', quantityPerUnit: 1 },
      ],
    });

    expect(newBom.versionNumber).toBe(2);
    expect(newBom.status).toBe('Active');

    const oldBom = await bomApi.getById('bom-fp001-v1');
    expect(oldBom.status).toBe('Archived');

    const jwAfter = await jobWorkApi.getById('jw-004');
    expect(jwAfter.jobWork.bomVersion).toBe(1);
    expect(jwAfter.jobWork.bomSnapshot.inputs.length).toBe(oldInputCount);
  });

  it('14. calculates stock movement ledger and running balances accurately', () => {
    const db = loadDatabase();
    const summaries = calculateStockSummaries(db.items, db.stockMovements);
    const sf001 = summaries.find((s) => s.itemId === 'item-sf001')!;
    // Opening 25 + Return 50 = 75
    expect(sf001.factoryStock).toBe(75);

    const cp001Movements = db.stockMovements.filter((m) => m.itemId === 'item-cp001');
    const ledger = calculateItemMovementLedger(cp001Movements);
    const last = ledger[ledger.length - 1];
    const cp001Summary = summaries.find((s) => s.itemId === 'item-cp001')!;
    expect(last.runningFactoryBalance).toBe(cp001Summary.factoryStock);
    expect(last.runningSubcontractorBalance).toBe(cp001Summary.subcontractorStock);
  });

  it('15. supports dispatch and return reversals while preventing duplicate reversals', async () => {
    // Reverse disp-003 (no returns recorded on jw-003)
    const rev = await dispatchApi.reverse('disp-003', 'Wrong challan date');
    expect(rev.reversesDispatchId).toBe('disp-003');

    // Duplicate reversal must fail
    await expect(dispatchApi.reverse('disp-003', 'Again')).rejects.toThrow(/already been reversed/i);

    // jw-003 should revert to Ready for Dispatch
    const jw3 = await jobWorkApi.getById('jw-003');
    expect(jw3.jobWork.status).toBe('Ready for Dispatch');

    // Reverse ret-001 (jw-001)
    const retRev = await returnApi.reverse('ret-001', 'QC re-inspection required');
    expect(retRev.reversesReturnId).toBe('ret-001');
    const jw1 = await jobWorkApi.getById('jw-001');
    expect(jw1.jobWork.status).toBe('Dispatched');
  });

  it('16. prevents inactive items from being selected in new BOMs or job works', async () => {
    await itemApi.setStatus('item-cp006', 'Inactive');

    await expect(
      bomApi.create({
        code: 'BOM-INACTIVE',
        outputItemId: 'item-cp006',
        requiredProcess: 'Assembly',
        inputs: [{ itemId: 'item-rm001', quantityPerUnit: 1 }],
      })
    ).rejects.toThrow(/active/i);

    await expect(
      jobWorkApi.create({
        jobWorkNumber: 'JW-INACTIVE-1',
        outputItemId: 'item-cp006',
        outputQuantity: 10,
        subcontractorId: 'sub-001',
        jobDate: todayISO(),
        expectedReturnDate: addDaysISO(5),
        status: 'Ready for Dispatch',
      })
    ).rejects.toThrow(/active/i);
  });
});
