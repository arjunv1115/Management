import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { jobWorkApi } from '@/api/jobWorkApi';
import { stockApi } from '@/api/stockApi';
import { dispatchApi } from '@/api/dispatchApi';
import { dispatchSchema, type DispatchFormValues } from '@/schemas';
import { PageHeader } from '@/components/common/PageHeader';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormDatePicker } from '@/components/forms/FormDatePicker';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { ConfirmationDialog } from '@/components/dialogs/ConfirmationDialog';
import { useToast } from '@/hooks/useToast';
import { todayISO } from '@/utils/formatters';

export function CreateDispatchPage() {
  const [searchParams] = useSearchParams();
  const initialJobWorkId = searchParams.get('jobWorkId') ?? '';
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [pendingSubmit, setPendingSubmit] = useState<DispatchFormValues | null>(null);

  const jobWorksQuery = useQuery({
    queryKey: ['jobWorks-eligible-dispatch'],
    queryFn: () => jobWorkApi.getAll({}, { page: 1, pageSize: 200 }),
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
  } = useForm<DispatchFormValues>({
    resolver: zodResolver(dispatchSchema),
    defaultValues: {
      jobWorkId: initialJobWorkId,
      challanNumber: '',
      dispatchDate: todayISO(),
      items: [],
      remarks: '',
    },
  });

  const selectedJobWorkId = watch('jobWorkId');

  const eligibleJobWorks = (jobWorksQuery.data?.items ?? []).filter((jw) =>
    ['Draft', 'Ready for Dispatch', 'Dispatched', 'Partially Returned'].includes(jw.status)
  );

  const selectedJobWork = eligibleJobWorks.find((j) => j.id === selectedJobWorkId);
  const stockMap = new Map((stockQuery.data ?? []).map((s) => [s.itemId, s.factoryStock]));

  useEffect(() => {
    if (selectedJobWork) {
      setValue(
        'items',
        selectedJobWork.bomSnapshot.inputs.map((inp) => {
          const remaining = selectedJobWork.progress.remainingDispatchByItem[inp.itemId] ?? 0;
          const avail = stockMap.get(inp.itemId) ?? 0;
          return {
            itemId: inp.itemId,
            quantity: Math.min(remaining, avail),
          };
        })
      );
    } else {
      setValue('items', []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedJobWorkId, selectedJobWork?.id]);

  const mutation = useMutation({
    mutationFn: (values: DispatchFormValues) => dispatchApi.create(values),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['dispatches'] });
      void queryClient.invalidateQueries({ queryKey: ['jobWorks'] });
      void queryClient.invalidateQueries({ queryKey: ['jobWork', created.jobWorkId] });
      void queryClient.invalidateQueries({ queryKey: ['stock'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Material dispatched successfully.', created.dispatchNumber);
      setPendingSubmit(null);
      navigate(`/dispatch/${created.id}`);
    },
    onError: (err) => {
      setPendingSubmit(null);
      toast.error('Dispatch failed', err instanceof Error ? err.message : undefined);
    },
  });

  if (jobWorksQuery.isLoading || stockQuery.isLoading) {
    return <LoadingSkeleton variant="detail" />;
  }

  const watchedItems = watch('items');

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Dispatch Material"
        description="Issue required input materials from factory stock to the assigned subcontractor."
        breadcrumbs={[{ label: 'Dispatch', to: '/dispatch' }, { label: 'Create Dispatch' }]}
      />

      <form
        onSubmit={handleSubmit((values) => setPendingSubmit(values))}
        className="space-y-5 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormSelect
            label="Job Work"
            required
            placeholder="Select eligible job work..."
            options={eligibleJobWorks.map((jw) => ({
              value: jw.id,
              label: `${jw.jobWorkNumber} — ${jw.bomSnapshot.outputItemName}`,
            }))}
            error={errors.jobWorkId?.message}
            {...register('jobWorkId')}
          />
          <FormInput
            label="Challan Number"
            required
            placeholder="e.g., CH-1004"
            error={errors.challanNumber?.message}
            {...register('challanNumber')}
          />
          <FormDatePicker
            label="Dispatch Date"
            required
            error={errors.dispatchDate?.message}
            {...register('dispatchDate')}
          />
        </div>

        {selectedJobWork && (
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                Subcontractor:{' '}
                <strong className="text-slate-900">
                  {selectedJobWork.subcontractor?.name}
                </strong>
              </span>
              <span>
                Output: <strong>{selectedJobWork.outputQuantity}</strong>{' '}
                {selectedJobWork.bomSnapshot.outputUnit} of{' '}
                <strong>{selectedJobWork.bomSnapshot.outputItemName}</strong>
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-semibold uppercase text-slate-500">
                      Input Material
                    </th>
                    <th className="px-3 py-2 text-right text-xs font-semibold uppercase text-slate-500">
                      Required
                    </th>
                    <th className="px-3 py-2 text-right text-xs font-semibold uppercase text-slate-500">
                      Dispatched
                    </th>
                    <th className="px-3 py-2 text-right text-xs font-semibold uppercase text-slate-500">
                      Remaining
                    </th>
                    <th className="px-3 py-2 text-right text-xs font-semibold uppercase text-slate-500">
                      Factory Stock
                    </th>
                    <th className="w-36 px-3 py-2 text-right text-xs font-semibold uppercase text-slate-500">
                      Dispatch Qty
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedJobWork.bomSnapshot.inputs.map((inp, idx) => {
                    const dispatched = selectedJobWork.progress.dispatchedByItem[inp.itemId] ?? 0;
                    const remaining =
                      selectedJobWork.progress.remainingDispatchByItem[inp.itemId] ?? 0;
                    const avail = stockMap.get(inp.itemId) ?? 0;
                    const entered = Number(watchedItems?.[idx]?.quantity ?? 0);
                    const exceedsStock = entered > avail;
                    const exceedsRemaining = entered > remaining;

                    return (
                      <tr key={inp.itemId}>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-900">
                            {inp.itemCode} — {inp.itemName}
                          </div>
                          <div className="text-xs text-slate-500">Unit: {inp.unit}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {inp.requiredQuantity} {inp.unit}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">
                          {dispatched} {inp.unit}
                        </td>
                        <td className="px-3 py-2.5 text-right font-medium tabular-nums">
                          {remaining} {inp.unit}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-medium tabular-nums ${
                            avail < remaining ? 'text-amber-700' : 'text-emerald-700'
                          }`}
                        >
                          {avail} {inp.unit}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <input
                            type="number"
                            step="any"
                            min={0}
                            aria-label={`Dispatch quantity for ${inp.itemName}`}
                            {...register(`items.${idx}.quantity`)}
                            className={`w-28 rounded-md border px-2.5 py-1.5 text-right text-sm ${
                              exceedsStock || exceedsRemaining
                                ? 'border-red-400 bg-red-50'
                                : 'border-slate-300'
                            }`}
                          />
                          {exceedsStock && (
                            <p className="mt-1 text-[11px] text-red-600">
                              Exceeds stock ({avail})
                            </p>
                          )}
                          {exceedsRemaining && !exceedsStock && (
                            <p className="mt-1 text-[11px] text-red-600">
                              Exceeds remaining ({remaining})
                            </p>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {errors.items?.message && (
              <p role="alert" className="text-xs text-red-600">
                {errors.items.message}
              </p>
            )}
          </div>
        )}

        <FormTextarea
          label="Remarks"
          placeholder="Vehicle number, transporter, or dispatch notes..."
          error={errors.remarks?.message}
          {...register('remarks')}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <Link
            to="/dispatch"
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={!selectedJobWork || mutation.isPending}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
          >
            Review & Dispatch
          </button>
        </div>
      </form>

      <ConfirmationDialog
        open={Boolean(pendingSubmit)}
        onClose={() => setPendingSubmit(null)}
        onConfirm={() => pendingSubmit && mutation.mutate(pendingSubmit)}
        title="Confirm Material Dispatch"
        confirmLabel="Record Dispatch"
        isSubmitting={mutation.isPending}
        message={
          pendingSubmit && selectedJobWork ? (
            <div className="space-y-2 text-sm">
              <p>
                Dispatch materials for <strong>{selectedJobWork.jobWorkNumber}</strong> to{' '}
                <strong>{selectedJobWork.subcontractor?.name}</strong> under Challan{' '}
                <strong>{pendingSubmit.challanNumber}</strong>?
              </p>
              <p className="text-xs text-slate-500">
                Factory stock will decrease and subcontractor holdings will increase immediately.
                Dispatch records are insert-only and cannot be edited or deleted.
              </p>
            </div>
          ) : null
        }
      />
    </div>
  );
}
