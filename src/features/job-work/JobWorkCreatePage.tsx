import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { itemApi } from '@/api/itemApi';
import { bomApi } from '@/api/bomApi';
import { subcontractorApi } from '@/api/subcontractorApi';
import { stockApi } from '@/api/stockApi';
import { jobWorkApi } from '@/api/jobWorkApi';
import { jobWorkSchema, type JobWorkFormValues } from '@/schemas';
import { PageHeader } from '@/components/common/PageHeader';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormNumberInput } from '@/components/forms/FormNumberInput';
import { FormDatePicker } from '@/components/forms/FormDatePicker';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { BOMCalculationTable } from '@/components/tables/BOMCalculationTable';
import { ConfirmationDialog } from '@/components/dialogs/ConfirmationDialog';
import { useToast } from '@/hooks/useToast';
import { addDaysISO, todayISO } from '@/utils/formatters';

export function JobWorkCreatePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [pendingSubmit, setPendingSubmit] = useState<JobWorkFormValues | null>(null);

  const itemsQuery = useQuery({
    queryKey: ['items-active'],
    queryFn: () => itemApi.getAllActive(),
  });

  const nextNumQuery = useQuery({
    queryKey: ['jobWork-next-number'],
    queryFn: () => jobWorkApi.getNextNumber(),
  });

  const stockQuery = useQuery({
    queryKey: ['stock-summary-all'],
    queryFn: () => stockApi.getSummary(),
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<JobWorkFormValues>({
    resolver: zodResolver(jobWorkSchema),
    defaultValues: {
      jobWorkNumber: '',
      outputItemId: '',
      outputQuantity: 100,
      subcontractorId: '',
      jobDate: todayISO(),
      expectedReturnDate: addDaysISO(7),
      status: 'Ready for Dispatch',
      remarks: '',
    },
  });

  useEffect(() => {
    if (nextNumQuery.data) {
      setValue('jobWorkNumber', nextNumQuery.data);
    }
  }, [nextNumQuery.data, setValue]);

  const selectedOutputItemId = watch('outputItemId');
  const outputQuantity = Number(watch('outputQuantity')) || 0;

  const bomQuery = useQuery({
    queryKey: ['bom-by-output', selectedOutputItemId],
    queryFn: () => bomApi.getByOutputItem(selectedOutputItemId),
    enabled: Boolean(selectedOutputItemId),
  });

  const activeBom = bomQuery.data;
  const requiredProcess = activeBom?.requiredProcess;

  const suitableSubsQuery = useQuery({
    queryKey: ['suitable-subcontractors', requiredProcess],
    queryFn: () => subcontractorApi.getSuitableForProcess(requiredProcess!),
    enabled: Boolean(requiredProcess),
  });

  const createMutation = useMutation({
    mutationFn: (values: JobWorkFormValues) => jobWorkApi.create(values),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['jobWorks'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Job Work created successfully.', created.jobWorkNumber);
      setPendingSubmit(null);
      navigate(`/job-work/${created.id}`);
    },
    onError: (err) => {
      setPendingSubmit(null);
      toast.error(
        'Failed to create Job Work',
        err instanceof Error ? err.message : undefined
      );
    },
  });

  if (itemsQuery.isLoading) return <LoadingSkeleton variant="detail" />;

  const activeItems = itemsQuery.data ?? [];
  const stockMap = new Map((stockQuery.data ?? []).map((s) => [s.itemId, s.factoryStock]));
  const suitableSubs = suitableSubsQuery.data ?? [];

  const bomRows = activeBom
    ? activeBom.inputDetails.map((d) => ({
        itemId: d.itemId,
        itemCode: d.item?.code ?? '—',
        itemName: d.item?.name ?? 'Unknown',
        unit: d.item?.unit ?? 'Nos',
        quantityPerUnit: d.quantityPerUnit,
        availableFactoryStock: stockMap.get(d.itemId) ?? 0,
      }))
    : [];

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Create Job Work"
        description="Select output product, calculate BOM requirements, and assign a qualified subcontractor."
        breadcrumbs={[{ label: 'Job Work', to: '/job-work' }, { label: 'Create Job Work' }]}
      />

      <form
        onSubmit={handleSubmit((values) => setPendingSubmit(values))}
        className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        {/* Step 1 & 2: Output Item & Quantity */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormInput
            label="Job Work Number"
            required
            error={errors.jobWorkNumber?.message}
            {...register('jobWorkNumber')}
          />
          <FormSelect
            label="Output Item"
            required
            placeholder="Select output item..."
            options={activeItems.map((i) => ({
              value: i.id,
              label: `${i.code} - ${i.name} (${i.unit})`,
            }))}
            error={errors.outputItemId?.message}
            {...register('outputItemId', {
              onChange: () => setValue('subcontractorId', ''),
            })}
          />
          <FormNumberInput
            label="Planned Output Quantity"
            required
            min={1}
            error={errors.outputQuantity?.message}
            {...register('outputQuantity')}
          />
        </div>

        {/* Step 3, 4, 5: Auto-loaded BOM & Calculated Inputs + Available Stock */}
        {selectedOutputItemId && (
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
            {bomQuery.isLoading ? (
              <p className="text-sm text-slate-500">Loading active BOM...</p>
            ) : !activeBom ? (
              <div className="flex items-start gap-2.5 text-sm text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-medium">No active BOM found for this output item.</p>
                  <p className="text-xs">
                    Please{' '}
                    <Link to="/boms/new" className="underline">
                      create an active BOM
                    </Link>{' '}
                    before creating a job work.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Active BOM: {activeBom.code} (v{activeBom.versionNumber})
                    </h2>
                    <p className="text-xs text-slate-600">
                      Required Manufacturing Process:{' '}
                      <strong className="text-blue-700">{activeBom.requiredProcess}</strong>
                    </p>
                  </div>
                </div>
                <BOMCalculationTable
                  rows={bomRows}
                  outputQuantity={outputQuantity > 0 ? outputQuantity : 0}
                  showStockAvailability
                />
              </>
            )}
          </div>
        )}

        {/* Step 6: Suitable Active Subcontractor */}
        <div>
          <FormSelect
            label="Subcontractor"
            required
            disabled={!activeBom}
            placeholder={
              !activeBom
                ? 'Select an output item with an active BOM first...'
                : suitableSubs.length === 0
                  ? 'No suitable active subcontractors available'
                  : 'Select a qualified subcontractor...'
            }
            options={suitableSubs.map((s) => ({
              value: s.id,
              label: `${s.name} (${s.contactPerson})`,
            }))}
            error={errors.subcontractorId?.message}
            {...register('subcontractorId')}
          />
          {activeBom && !suitableSubsQuery.isLoading && suitableSubs.length === 0 && (
            <p className="mt-1.5 text-xs text-red-600">
              No suitable active subcontractors are available for this process (
              {activeBom.requiredProcess}).
            </p>
          )}
        </div>

        {/* Step 7: Dates, Initial Status & Remarks */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormDatePicker
            label="Job Date"
            required
            error={errors.jobDate?.message}
            {...register('jobDate')}
          />
          <FormDatePicker
            label="Expected Return Date"
            required
            error={errors.expectedReturnDate?.message}
            {...register('expectedReturnDate')}
          />
          <FormSelect
            label="Initial Status"
            required
            options={[
              { value: 'Ready for Dispatch', label: 'Ready for Dispatch' },
              { value: 'Draft', label: 'Draft' },
            ]}
            error={errors.status?.message}
            {...register('status')}
          />
        </div>

        <FormTextarea
          label="Remarks"
          placeholder="Batch instructions, quality notes, or delivery schedule..."
          error={errors.remarks?.message}
          {...register('remarks')}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <Link
            to="/job-work"
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={!activeBom || createMutation.isPending}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
          >
            Review & Create Job Work
          </button>
        </div>
      </form>

      {/* Step 8 & 9: Confirmation Summary */}
      <ConfirmationDialog
        open={Boolean(pendingSubmit)}
        onClose={() => setPendingSubmit(null)}
        onConfirm={() => pendingSubmit && createMutation.mutate(pendingSubmit)}
        title="Confirm Job Work Creation"
        confirmLabel="Create Job Work"
        isSubmitting={createMutation.isPending}
        message={
          pendingSubmit && activeBom ? (
            <div className="space-y-2 text-sm">
              <p>
                Create Job Work <strong>{pendingSubmit.jobWorkNumber}</strong> for{' '}
                <strong>
                  {pendingSubmit.outputQuantity} {activeBom.outputItem?.unit}
                </strong>{' '}
                of <strong>{activeBom.outputItem?.name}</strong>?
              </p>
              <p className="text-xs text-slate-500">
                BOM {activeBom.code} v{activeBom.versionNumber} will be snapshotted. Stock balances
                will remain unchanged until materials are dispatched.
              </p>
            </div>
          ) : null
        }
      />
    </div>
  );
}
