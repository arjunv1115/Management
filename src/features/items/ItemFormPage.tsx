import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { itemApi } from '@/api/itemApi';
import { MockApiError } from '@/api/mock/errors';
import { ITEM_STATUSES, ITEM_TYPES, UNITS_OF_MEASURE } from '@/constants';
import { itemSchema, type ItemFormValues } from '@/schemas';
import { PageHeader } from '@/components/common/PageHeader';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useToast } from '@/hooks/useToast';

export function ItemFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const {
    data: existingItem,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['item', id],
    queryFn: () => itemApi.getById(id!),
    enabled: isEdit,
  });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ItemFormValues>({
    resolver: zodResolver(itemSchema),
    defaultValues: {
      code: '',
      name: '',
      type: 'Component',
      unit: 'Nos',
      description: '',
      status: 'Active',
    },
  });

  useEffect(() => {
    if (existingItem) {
      reset({
        code: existingItem.code,
        name: existingItem.name,
        type: existingItem.type,
        unit: existingItem.unit,
        description: existingItem.description,
        status: existingItem.status,
      });
    }
  }, [existingItem, reset]);

  const mutation = useMutation({
    mutationFn: (values: ItemFormValues) =>
      isEdit ? itemApi.update(id!, values) : itemApi.create(values),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['items'] });
      void queryClient.invalidateQueries({ queryKey: ['item', saved.id] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(
        isEdit ? 'Item updated successfully.' : 'Item created successfully.',
        `${saved.code} - ${saved.name}`
      );
      navigate(`/items/${saved.id}`);
    },
    onError: (err) => {
      if (err instanceof MockApiError && err.details) {
        Object.entries(err.details).forEach(([field, msg]) => {
          setError(field as keyof ItemFormValues, { message: msg });
        });
      }
      toast.error(
        isEdit ? 'Failed to update item' : 'Failed to create item',
        err instanceof Error ? err.message : undefined
      );
    },
  });

  if (isEdit && isLoading) {
    return <LoadingSkeleton variant="detail" />;
  }

  if (isEdit && (isError || !existingItem)) {
    return (
      <ErrorState
        title="Unable to load item"
        message={error instanceof Error ? error.message : 'Item not found.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const isLocked = Boolean(existingItem?.hasTransactions);

  return (
    <div className="max-w-2xl">
      <PageHeader
        title={isEdit ? `Edit Item: ${existingItem?.code}` : 'Create Item'}
        description={
          isEdit
            ? 'Update item master details. Stock quantities are managed exclusively via transactions.'
            : 'Add a new raw material, component, semi-finished, or finished product.'
        }
        breadcrumbs={[
          { label: 'Item Master', to: '/items' },
          { label: isEdit ? existingItem?.code ?? 'Edit' : 'Create Item' },
        ]}
      />

      {isEdit && isLocked && (
        <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            <strong>Locked fields:</strong> Item Type and Unit of Measure cannot be changed because
            transactions, BOMs, or job works already exist for this item.
          </p>
        </div>
      )}

      <form
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormInput
            label="Item Code"
            required
            placeholder="e.g., CP007"
            error={errors.code?.message}
            {...register('code')}
          />
          <FormInput
            label="Item Name"
            required
            placeholder="e.g., Precision Shaft"
            error={errors.name?.message}
            {...register('name')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormSelect
            label="Item Type"
            required
            disabled={isLocked}
            options={ITEM_TYPES.map((t) => ({ value: t, label: t }))}
            error={errors.type?.message}
            {...register('type')}
          />
          <FormSelect
            label="Unit of Measure"
            required
            disabled={isLocked}
            options={UNITS_OF_MEASURE.map((u) => ({ value: u, label: u }))}
            error={errors.unit?.message}
            {...register('unit')}
          />
          <FormSelect
            label="Status"
            required
            options={ITEM_STATUSES.map((s) => ({ value: s, label: s }))}
            error={errors.status?.message}
            {...register('status')}
          />
        </div>

        <FormTextarea
          label="Description"
          placeholder="Technical specifications, grade, or notes..."
          error={errors.description?.message}
          {...register('description')}
        />

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <Link
            to={isEdit ? `/items/${id}` : '/items'}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
          >
            {mutation.isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Item'}
          </button>
        </div>
      </form>
    </div>
  );
}
