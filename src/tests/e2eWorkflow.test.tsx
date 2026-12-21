import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { itemApi } from '@/api/itemApi';
import { bomApi } from '@/api/bomApi';
import { subcontractorApi } from '@/api/subcontractorApi';
import { jobWorkApi } from '@/api/jobWorkApi';
import { dispatchApi } from '@/api/dispatchApi';
import { returnApi } from '@/api/returnApi';
import { stockApi } from '@/api/stockApi';
import { loadDatabase, saveDatabase } from '@/api/mock/storage';
import { todayISO, addDaysISO } from '@/utils/formatters';
import { StatusBadge } from '@/components/common/StatusBadge';
import { QuantitySummary } from '@/components/common/QuantitySummary';

describe('End-to-End Manufacturing Workflow & UI Components', () => {
  it('executes complete workflow from item creation to job work completion and stock reconciliation', async () => {
    // 1-3. Create shaft, rotor, and shaft-with-rotor assembly items
    const shaft = await itemApi.create({
      code: 'E2E-SH',
      name: 'E2E Drive Shaft',
      type: 'Component',
      unit: 'Nos',
      description: 'Test shaft',
      status: 'Active',
    });
    const rotor = await itemApi.create({
      code: 'E2E-RT',
      name: 'E2E Rotor Core',
      type: 'Component',
      unit: 'Nos',
      description: 'Test rotor',
      status: 'Active',
    });
    const assembly = await itemApi.create({
      code: 'E2E-ASM',
      name: 'E2E Shaft Rotor Assembly',
      type: 'Semi-Finished Product',
      unit: 'Nos',
      description: 'Test assembly',
      status: 'Active',
    });

    // Seed opening stock for shaft and rotor (150 each)
    const db = loadDatabase();
    db.stockMovements.push(
      {
        id: 'mov-e2e-ob1',
        date: todayISO(),
        itemId: shaft.id,
        movementType: 'Opening Balance',
        referenceNumber: 'OB-E2E-1',
        factoryIn: 150,
        factoryOut: 0,
        subcontractorIn: 0,
        subcontractorOut: 0,
        rejectedQty: 0,
        lossQty: 0,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'mov-e2e-ob2',
        date: todayISO(),
        itemId: rotor.id,
        movementType: 'Opening Balance',
        referenceNumber: 'OB-E2E-2',
        factoryIn: 150,
        factoryOut: 0,
        subcontractorIn: 0,
        subcontractorOut: 0,
        rejectedQty: 0,
        lossQty: 0,
        createdAt: new Date().toISOString(),
      }
    );
    saveDatabase(db);

    // 4. Define BOM
    const bom = await bomApi.create({
      code: 'BOM-E2E-ASM',
      outputItemId: assembly.id,
      requiredProcess: 'Assembly',
      inputs: [
        { itemId: shaft.id, quantityPerUnit: 1 },
        { itemId: rotor.id, quantityPerUnit: 1 },
      ],
    });
    expect(bom.versionNumber).toBe(1);

    // 5. Add subcontractor offering Assembly
    const sub = await subcontractorApi.create({
      name: 'E2E Assembly Partners',
      contactPerson: 'Arun',
      phone: '+91 98765 43210',
      email: 'arun@e2e.in',
      address: 'Plot 5, Industrial Area',
      processes: ['Assembly'],
      status: 'Active',
    });

    // 6-8. Create Job Work for 100 assemblies
    const jw = await jobWorkApi.create({
      jobWorkNumber: 'JW-E2E-100',
      outputItemId: assembly.id,
      outputQuantity: 100,
      subcontractorId: sub.id,
      jobDate: todayISO(),
      expectedReturnDate: addDaysISO(10),
      status: 'Ready for Dispatch',
    });
    expect(jw.bomSnapshot.inputs.find((i) => i.itemId === shaft.id)?.requiredQuantity).toBe(100);

    // 9-11. Dispatch 100 shafts and 100 rotors
    await dispatchApi.create({
      jobWorkId: jw.id,
      challanNumber: 'CH-E2E-01',
      dispatchDate: todayISO(),
      items: [
        { itemId: shaft.id, quantity: 100 },
        { itemId: rotor.id, quantity: 100 },
      ],
    });

    let summary = await stockApi.getSummary();
    expect(summary.find((s) => s.itemId === shaft.id)?.factoryStock).toBe(50);
    expect(summary.find((s) => s.itemId === shaft.id)?.subcontractorStock).toBe(100);

    // 12-14. Partial return: 60 accepted, 5 rejected, 2 lost (67 processed)
    await returnApi.create({
      jobWorkId: jw.id,
      challanReference: 'SUB-E2E-01',
      returnDate: todayISO(),
      acceptedQuantity: 60,
      rejectedQuantity: 5,
      lostQuantity: 2,
      rejectionReason: 'Misalignment',
      lossReason: 'Damaged in press',
    });

    summary = await stockApi.getSummary();
    expect(summary.find((s) => s.itemId === assembly.id)?.factoryStock).toBe(60);
    expect(summary.find((s) => s.itemId === assembly.id)?.rejectedStock).toBe(5);
    expect(summary.find((s) => s.itemId === assembly.id)?.lossStock).toBe(2);
    expect(summary.find((s) => s.itemId === shaft.id)?.subcontractorStock).toBe(33);

    // 15-18. Receive remaining 33 accepted -> Complete with variance
    await returnApi.create({
      jobWorkId: jw.id,
      challanReference: 'SUB-E2E-02',
      returnDate: todayISO(),
      acceptedQuantity: 33,
      rejectedQuantity: 0,
      lostQuantity: 0,
    });

    const finalJw = await jobWorkApi.getById(jw.id);
    expect(finalJw.jobWork.status).toBe('Completed with Variance');
    expect(finalJw.progress.acceptedOutput).toBe(93);
    expect(finalJw.progress.pendingOutput).toBe(0);

    summary = await stockApi.getSummary();
    expect(summary.find((s) => s.itemId === assembly.id)?.factoryStock).toBe(93);
    expect(summary.find((s) => s.itemId === shaft.id)?.subcontractorStock).toBe(0);
    expect(summary.find((s) => s.itemId === rotor.id)?.subcontractorStock).toBe(0);
  });

  it('renders StatusBadge and QuantitySummary components accurately', () => {
    render(
      <div>
        <StatusBadge status="Partially Returned" />
        <QuantitySummary planned={100} accepted={85} rejected={5} lost={2} pending={8} unit="Nos" />
      </div>
    );

    expect(screen.getByText('Partially Returned')).toBeInTheDocument();
    expect(screen.getByText('100 Nos')).toBeInTheDocument();
    expect(screen.getByText('85 Nos')).toBeInTheDocument();
    expect(screen.getByText('5 Nos')).toBeInTheDocument();
    expect(screen.getByText('2 Nos')).toBeInTheDocument();
    expect(screen.getByText('8 Nos')).toBeInTheDocument();
  });
});
