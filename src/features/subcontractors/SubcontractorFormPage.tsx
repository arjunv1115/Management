import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { subcontractorApi } from '@/api/subcontractorApi';
import { MANUFACTURING_PROCESSES, SUBCONTRACTOR_STATUSES } from '@/constants';
import { subcontractorSchema, type SubcontractorFormValues } from '@/schemas';
import { PageHeader } from '@/components/common/PageHeader';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { MultiSelect } from '@/components/forms/MultiSelect';
import { useToast } from '@/hooks/useToast';

export function SubcontractorFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const existingQuery = useQuery({
    queryKey: ['subcontractor', id],
    queryFn: () => subcontractorApi.getById(id!),
    enabled: isEdit,
  });

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SubcontractorFormValues>({
    resolver: zodResolver(subcontractorSchema),
    defaultValues: {
      name: '',
      contactPerson: '',
      phone: '',
      email: '',
      address: '',
      gstNumber: '',
      processes: [],
      status: 'Active',
    },
  });

  useEffect(() => {
    if (existingQuery.data) {
      const s = existingQuery.data.subcontractor;
      reset({
        name: s.name,
        contactPerson: s.contactPerson,
        phone: s.phone,
        email: s.email,
        address: s.address,
        gstNumber: s.gstNumber ?? '',
        processes: s.processes,
        status: s.status,
      });
    }
  }, [existingQuery.data, reset]);

  const mutation = useMutation({
    mutationFn: (values: SubcontractorFormValues) =>
      isEdit ? subcontractorApi.update(id!, values) : subcontractorApi.create(values),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['subcontractors'] });
      void queryClient.invalidateQueries({ queryKey: ['subcontractor', saved.id] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(
        isEdit ? 'Subcontractor updated successfully.' : 'Subcontractor added successfully.',
        saved.name
      );
      navigate(`/subcontractors/${saved.id}`);
    },
    onError: (err) => {
      toast.error(
        isEdit ? 'Failed to update subcontractor' : 'Failed to add subcontractor',
        err instanceof Error ? err.message : undefined
      );
    },
  });

  if (isEdit && existingQuery.isLoading) return <LoadingSkeleton variant="detail" />;
  if (isEdit && (existingQuery.isError || !existingQuery.data)) {
    return (
      <ErrorState
        title="Unable to load subcontractor"
        message={existingQuery.error instanceof Error ? existingQuery.error.message : 'Not found.'}
        onRetry={() => void existingQuery.refetch()}
      />
    );
  }

  return (
    <div className="max-w-3xl">
      <PageHeader
        title={isEdit ? `Edit Subcontractor: ${existingQuery.data?.subcontractor.name}` : 'Add Subcontractor'}
        description="Register vendor contact details, GSTIN, and manufacturing processes offered."
        breadcrumbs={[
          { label: 'Subcontractors', to: '/subcontractors' },
          { label: isEdit ? 'Edit' : 'Add Subcontractor' },
        ]}
      />

      <form
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormInput
            label="Subcontractor Name"
            required
            placeholder="e.g., Precision Engineering Works"
            error={errors.name?.message}
            {...register('name')}
          />
          <FormInput
            label="Contact Person"
            required
            placeholder="e.g., Rajesh Kumar"
            error={errors.contactPerson?.message}
            {...register('contactPerson')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormInput
            label="Phone Number"
            required
            placeholder="+91 98422 11223"
            error={errors.phone?.message}
            {...register('phone')}
          />
          <FormInput
            label="Email Address"
            type="email"
            required
            placeholder="contact@vendor.in"
            error={errors.email?.message}
            {...register('email')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormInput
            label="GST Number (Optional)"
            placeholder="33AABCP1234F1Z5"
            error={errors.gstNumber?.message}
            {...register('gstNumber')}
          />
          <FormSelect
            label="Status"
            required
            options={SUBCONTRACTOR_STATUSES.map((s) => ({ value: s, label: s }))}
            error={errors.status?.message}
            {...register('status')}
          />
        </div>

        <FormTextarea
          label="Address"
          required
          placeholder="Industrial estate, street, city, state, PIN..."
          error={errors.address?.message}
          {...register('address')}
        />

        <Controller
          name="processes"
          control={control}
          render={({ field }) => (
            <MultiSelect
              label="Processes Offered"
              required
              options={MANUFACTURING_PROCESSES}
              value={field.value}
              onChange={field.onChange}
              error={errors.processes?.message}
            />
          )}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <Link
            to={isEdit ? `/subcontractors/${id}` : '/subcontractors'}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
          >
            {mutation.isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Subcontractor'}
          </button>
        </div>
      </form>
    </div>
  );
}
