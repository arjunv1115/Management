import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { jobWorkApi } from '@/api/jobWorkApi';
import { itemApi } from '@/api/itemApi';
import { subcontractorApi } from '@/api/subcontractorApi';
import { jobWorkSchema, type JobWorkFormValues } from '@/schemas';
import { PageHeader } from '@/components/common/PageHeader';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormNumberInput } from '@/components/forms/FormNumberInput';
import { FormDatePicker } from '@/components/forms/FormDatePicker';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useToast } from '@/hooks/useToast';

export function JobWorkEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const detailQuery = useQuery({
    queryKey: ['jobWork', id],
    queryFn: () => jobWorkApi.getById(id!),
    enabled: Boolean(id),
  });

  const itemsQuery = useQuery({
    queryKey: ['items-active'],
    queryFn: () => itemApi.getAllActive(),
  });

  const requiredProcess = detailQuery.data?.jobWork.requiredProcess;

  const subsQuery = useQuery({
    queryKey: ['suitable-subcontractors', requiredProcess],
    queryFn: () => subcontractorApi.getSuitableForProcess(requiredProcess!),
    enabled: Boolean(requiredProcess),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<JobWorkFormValues>({
    resolver: zodResolver(jobWorkSchema),
  });

  useEffect(() => {
    if (detailQuery.data) {
      const jw = detailQuery.data.jobWork;
      reset({
        jobWorkNumber: jw.jobWorkNumber,
        outputItemId: jw.outputItemId,
        outputQuantity: jw.outputQuantity,
        subcontractorId: jw.subcontractorId,
        jobDate: jw.jobDate,
        expectedReturnDate: jw.expectedReturnDate,
        status: jw.status === 'Draft' ? 'Draft' : 'Ready for Dispatch',
        remarks: jw.remarks ?? '',
      });
    }
  }, [detailQuery.data, reset]);

  const mutation = useMutation({
    mutationFn: (values: JobWorkFormValues) => jobWorkApi.update(id!, values),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['jobWorks'] });
      void queryClient.invalidateQueries({ queryKey: ['jobWork', id] });
      toast.success('Job Work updated successfully.', updated.jobWorkNumber);
      navigate(`/job-work/${updated.id}`);
    },
    onError: (err) => {
      toast.error('Failed to update Job Work', err instanceof Error ? err.message : undefined);
    },
  });

  if (detailQuery.isLoading || itemsQuery.isLoading) return <LoadingSkeleton variant="detail" />;
  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Unable to load job work"
        message={detailQuery.error instanceof Error ? detailQuery.error.message : 'Not found.'}
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const { jobWork, progress } = detailQuery.data;
  const isLocked =
    progress.hasActiveDispatches ||
    !['Draft', 'Ready for Dispatch'].includes(jobWork.status);

  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader
        title={`Edit Job Work: ${jobWork.jobWorkNumber}`}
        breadcrumbs={[
          { label: 'Job Work', to: '/job-work' },
          { label: jobWork.jobWorkNumber, to: `/job-work/${jobWork.id}` },
          { label: 'Edit' },
        ]}
      />

      {isLocked && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            This job work cannot be edited because material has already been dispatched or its
            status is <strong>{jobWork.status}</strong>.
          </p>
        </div>
      )}

      <form
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormInput
            label="Job Work Number"
            required
            disabled={isLocked}
            error={errors.jobWorkNumber?.message}
            {...register('jobWorkNumber')}
          />
          <FormSelect
            label="Output Item"
            required
            disabled={isLocked}
            options={(itemsQuery.data ?? []).map((i) => ({
              value: i.id,
              label: `${i.code} - ${i.name}`,
            }))}
            error={errors.outputItemId?.message}
            {...register('outputItemId')}
          />
          <FormNumberInput
            label="Planned Output Quantity"
            required
            disabled={isLocked}
            error={errors.outputQuantity?.message}
            {...register('outputQuantity')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormSelect
            label="Subcontractor"
            required
            disabled={isLocked}
            options={(subsQuery.data ?? []).map((s) => ({
              value: s.id,
              label: s.name,
            }))}
            error={errors.subcontractorId?.message}
            {...register('subcontractorId')}
          />
          <FormSelect
            label="Status"
            required
            disabled={isLocked}
            options={[
              { value: 'Ready for Dispatch', label: 'Ready for Dispatch' },
              { value: 'Draft', label: 'Draft' },
            ]}
            error={errors.status?.message}
            {...register('status')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormDatePicker
            label="Job Date"
            required
            disabled={isLocked}
            error={errors.jobDate?.message}
            {...register('jobDate')}
          />
          <FormDatePicker
            label="Expected Return Date"
            required
            disabled={isLocked}
            error={errors.expectedReturnDate?.message}
            {...register('expectedReturnDate')}
          />
        </div>

        <FormTextarea
          label="Remarks"
          disabled={isLocked}
          error={errors.remarks?.message}
          {...register('remarks')}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <Link
            to={`/job-work/${jobWork.id}`}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Back
          </Link>
          {!isLocked && (
            <button
              type="submit"
              disabled={mutation.isPending}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
            >
              {mutation.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
