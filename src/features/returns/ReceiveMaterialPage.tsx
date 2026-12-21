import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { jobWorkApi } from '@/api/jobWorkApi';
import { returnApi } from '@/api/returnApi';
import { returnSchema, type ReturnFormValues } from '@/schemas';
import { roundQty } from '@/utils/calculations';
import { PageHeader } from '@/components/common/PageHeader';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { QuantitySummary } from '@/components/common/QuantitySummary';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormNumberInput } from '@/components/forms/FormNumberInput';
import { FormDatePicker } from '@/components/forms/FormDatePicker';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { ConfirmationDialog } from '@/components/dialogs/ConfirmationDialog';
import { useToast } from '@/hooks/useToast';
import { todayISO } from '@/utils/formatters';

export function ReceiveMaterialPage() {
  const [searchParams] = useSearchParams();
  const initialJobWorkId = searchParams.get('jobWorkId') ?? '';
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [pendingSubmit, setPendingSubmit] = useState<ReturnFormValues | null>(null);

  const jobWorksQuery = useQuery({
    queryKey: ['jobWorks-eligible-return'],
    queryFn: () => jobWorkApi.getAll({}, { page: 1, pageSize: 200 }),
  });

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ReturnFormValues>({
    resolver: zodResolver(returnSchema),
    defaultValues: {
      jobWorkId: initialJobWorkId,
      challanReference: '',
      returnDate: todayISO(),
      acceptedQuantity: 0,
      rejectedQuantity: 0,
      lostQuantity: 0,
      rejectionReason: '',
      lossReason: '',
      varianceReason: '',
      remarks: '',
    },
  });

  const eligibleJobWorks = (jobWorksQuery.data?.items ?? []).filter((jw) =>
    ['Dispatched', 'Partially Returned'].includes(jw.status)
  );

  const selectedJobWorkId = watch('jobWorkId');
  const selectedJobWork = eligibleJobWorks.find((j) => j.id === selectedJobWorkId);

  const accepted = Number(watch('acceptedQuantity')) || 0;
  const rejected = Number(watch('rejectedQuantity')) || 0;
  const lost = Number(watch('lostQuantity')) || 0;
  const totalCurrent = roundQty(accepted + rejected + lost);

  const prevAccepted = selectedJobWork?.progress.acceptedOutput ?? 0;
  const prevRejected = selectedJobWork?.progress.rejectedOutput ?? 0;
  const prevLost = selectedJobWork?.progress.lostOutput ?? 0;
  const planned = selectedJobWork?.progress.plannedOutput ?? 0;

  const liveAcceptedTotal = roundQty(prevAccepted + accepted);
  const liveRejectedTotal = roundQty(prevRejected + rejected);
  const liveLostTotal = roundQty(prevLost + lost);
  const liveAccountedTotal = roundQty(liveAcceptedTotal + liveRejectedTotal + liveLostTotal);
  const livePending = Math.max(0, roundQty(planned - liveAccountedTotal));
  const pendingBefore = selectedJobWork?.progress.pendingOutput ?? 0;
  const varianceQty = totalCurrent > pendingBefore ? roundQty(totalCurrent - pendingBefore) : 0;

  const mutation = useMutation({
    mutationFn: (values: ReturnFormValues) => returnApi.create(values),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['returns'] });
      void queryClient.invalidateQueries({ queryKey: ['jobWorks'] });
      void queryClient.invalidateQueries({ queryKey: ['jobWork', created.jobWorkId] });
      void queryClient.invalidateQueries({ queryKey: ['stock'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Material return recorded.', created.returnNumber);
      setPendingSubmit(null);
      navigate(`/returns/${created.id}`);
    },
    onError: (err) => {
      setPendingSubmit(null);
      toast.error('Failed to record return', err instanceof Error ? err.message : undefined);
    },
  });

  if (jobWorksQuery.isLoading) return <LoadingSkeleton variant="detail" />;

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Receive Material"
        description="Record accepted output, rejected units, and lost materials against a dispatched job work."
        breadcrumbs={[{ label: 'Returns', to: '/returns' }, { label: 'Receive Material' }]}
      />

      <form
        onSubmit={handleSubmit((values) => setPendingSubmit(values))}
        className="space-y-5 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormSelect
            label="Dispatched Job Work"
            required
            placeholder="Select job work..."
            options={eligibleJobWorks.map((jw) => ({
              value: jw.id,
              label: `${jw.jobWorkNumber} — ${jw.bomSnapshot.outputItemName} (${jw.progress.pendingOutput} pending)`,
            }))}
            error={errors.jobWorkId?.message}
            {...register('jobWorkId')}
          />
          <FormInput
            label="Subcontractor Challan Ref"
            required
            placeholder="e.g., SUB-CH-615"
            error={errors.challanReference?.message}
            {...register('challanReference')}
          />
          <FormDatePicker
            label="Return Date"
            required
            error={errors.returnDate?.message}
            {...register('returnDate')}
          />
        </div>

        {selectedJobWork && (
          <div className="space-y-4">
            <div>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Live Quantity Reconciliation ({selectedJobWork.bomSnapshot.outputItemName})
              </h2>
              <QuantitySummary
                planned={planned}
                accepted={liveAcceptedTotal}
                rejected={liveRejectedTotal}
                lost={liveLostTotal}
                pending={livePending}
                unit={selectedJobWork.bomSnapshot.outputUnit}
              />
            </div>

            {/* BOM Expected Input Consumption */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-600">
                BOM Input Consumption Reconciliation (for {totalCurrent} units in this receipt)
              </h3>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500">
                      <th className="py-1.5">Input Material</th>
                      <th className="py-1.5 text-right">Dispatched</th>
                      <th className="py-1.5 text-right">Previously Consumed</th>
                      <th className="py-1.5 text-right">This Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {selectedJobWork.bomSnapshot.inputs.map((inp) => {
                      const disp = selectedJobWork.progress.dispatchedByItem[inp.itemId] ?? 0;
                      const prevCons = selectedJobWork.progress.consumedByItem[inp.itemId] ?? 0;
                      const thisCons = roundQty(inp.quantityPerUnit * totalCurrent);
                      const over = roundQty(prevCons + thisCons) > disp;
                      return (
                        <tr key={inp.itemId}>
                          <td className="py-1.5 font-medium text-slate-800">
                            {inp.itemCode} - {inp.itemName}
                          </td>
                          <td className="py-1.5 text-right tabular-nums">
                            {disp} {inp.unit}
                          </td>
                          <td className="py-1.5 text-right tabular-nums text-slate-600">
                            {prevCons} {inp.unit}
                          </td>
                          <td
                            className={`py-1.5 text-right font-semibold tabular-nums ${
                              over ? 'text-red-600' : 'text-blue-700'
                            }`}
                          >
                            {thisCons} {inp.unit} {over && '(Exceeds dispatched!)'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormNumberInput
            label="Accepted Quantity"
            required
            min={0}
            error={errors.acceptedQuantity?.message}
            {...register('acceptedQuantity')}
          />
          <FormNumberInput
            label="Rejected Quantity"
            min={0}
            error={errors.rejectedQuantity?.message}
            {...register('rejectedQuantity')}
          />
          <FormNumberInput
            label="Lost Quantity"
            min={0}
            error={errors.lostQuantity?.message}
            {...register('lostQuantity')}
          />
        </div>

        {rejected > 0 && (
          <FormInput
            label="Rejection Reason"
            required
            placeholder="Specify QC failure or defect reason..."
            error={errors.rejectionReason?.message}
            {...register('rejectionReason')}
          />
        )}

        {lost > 0 && (
          <FormInput
            label="Loss Reason"
            required
            placeholder="Specify reason for material/process loss..."
            error={errors.lossReason?.message}
            {...register('lossReason')}
          />
        )}

        {varianceQty > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="mb-2 text-xs font-medium text-amber-900">
              Quantity Variance Detected: Total receipt ({totalCurrent}) exceeds pending balance (
              {pendingBefore}) by {varianceQty}.
            </p>
            <FormInput
              label="Variance Reason"
              required
              placeholder="Explain the positive quantity variance..."
              error={errors.varianceReason?.message}
              {...register('varianceReason')}
            />
          </div>
        )}

        <FormTextarea
          label="Remarks"
          placeholder="Inspection notes or delivery comments..."
          error={errors.remarks?.message}
          {...register('remarks')}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <Link
            to="/returns"
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={!selectedJobWork || mutation.isPending}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
          >
            Review & Record Return
          </button>
        </div>
      </form>

      <ConfirmationDialog
        open={Boolean(pendingSubmit)}
        onClose={() => setPendingSubmit(null)}
        onConfirm={() => pendingSubmit && mutation.mutate(pendingSubmit)}
        title="Confirm Material Return"
        confirmLabel="Record Return"
        isSubmitting={mutation.isPending}
        message={
          pendingSubmit && selectedJobWork ? (
            <div className="space-y-2 text-sm">
              <p>
                Record return for <strong>{selectedJobWork.jobWorkNumber}</strong>:
              </p>
              <ul className="list-disc pl-5 text-xs text-slate-700">
                <li>Accepted: {pendingSubmit.acceptedQuantity} (increases usable factory stock)</li>
                <li>Rejected: {pendingSubmit.rejectedQuantity} (tracked separately)</li>
                <li>Lost: {pendingSubmit.lostQuantity} (recorded as loss)</li>
              </ul>
              <p className="text-xs text-slate-500">
                Input materials will be consumed from subcontractor holdings based on the BOM
                snapshot.
              </p>
            </div>
          ) : null
        }
      />
    </div>
  );
}
