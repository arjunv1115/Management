import { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Info } from 'lucide-react';
import { bomApi } from '@/api/bomApi';
import { itemApi } from '@/api/itemApi';
import { MANUFACTURING_PROCESSES } from '@/constants';
import { bomSchema, type BOMFormValues } from '@/schemas';
import { PageHeader } from '@/components/common/PageHeader';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { DynamicInputRows } from '@/components/forms/DynamicInputRows';
import { BOMCalculationTable } from '@/components/tables/BOMCalculationTable';
import { useToast } from '@/hooks/useToast';

export function BOMFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [previewQty, setPreviewQty] = useState(100);

  const itemsQuery = useQuery({
    queryKey: ['items-active'],
    queryFn: () => itemApi.getAllActive(),
  });

  const existingBomQuery = useQuery({
    queryKey: ['bom', id],
    queryFn: () => bomApi.getById(id!),
    enabled: isEdit,
  });

  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<BOMFormValues>({
    resolver: zodResolver(bomSchema),
    defaultValues: {
      code: '',
      outputItemId: '',
      requiredProcess: 'Assembly',
      notes: '',
      inputs: [{ itemId: '', quantityPerUnit: 1 }],
    },
  });

  useEffect(() => {
    if (existingBomQuery.data) {
      const b = existingBomQuery.data;
      reset({
        code: b.code,
        outputItemId: b.outputItemId,
        requiredProcess: b.requiredProcess,
        notes: b.notes ?? '',
        inputs: b.inputs.map((i) => ({ itemId: i.itemId, quantityPerUnit: i.quantityPerUnit })),
      });
    }
  }, [existingBomQuery.data, reset]);

  const mutation = useMutation({
    mutationFn: (values: BOMFormValues) =>
      isEdit ? bomApi.createVersion(id!, values) : bomApi.create(values),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['boms'] });
      void queryClient.invalidateQueries({ queryKey: ['bom'] });
      toast.success(
        isEdit ? `BOM v${saved.versionNumber} created` : 'BOM created successfully',
        `${saved.code} (Version ${saved.versionNumber})`
      );
      navigate(`/boms/${saved.id}`);
    },
    onError: (err) => {
      toast.error(
        isEdit ? 'Failed to create new BOM version' : 'Failed to create BOM',
        err instanceof Error ? err.message : undefined
      );
    },
  });

  if (itemsQuery.isLoading || (isEdit && existingBomQuery.isLoading)) {
    return <LoadingSkeleton variant="detail" />;
  }

  if (itemsQuery.isError || (isEdit && existingBomQuery.isError)) {
    return (
      <ErrorState
        title="Unable to load BOM form data"
        message="Please retry loading active items and BOM details."
        onRetry={() => {
          void itemsQuery.refetch();
          if (isEdit) void existingBomQuery.refetch();
        }}
      />
    );
  }

  const activeItems = itemsQuery.data ?? [];
  const itemsById = new Map(activeItems.map((i) => [i.id, i]));
  const watchedOutputId = watch('outputItemId');
  const watchedInputs = watch('inputs');

  const previewRows = (watchedInputs ?? [])
    .filter((inp) => inp.itemId && inp.quantityPerUnit > 0)
    .map((inp) => {
      const item = itemsById.get(inp.itemId);
      return {
        itemId: inp.itemId,
        itemCode: item?.code ?? '—',
        itemName: item?.name ?? 'Unknown',
        unit: item?.unit ?? 'Nos',
        quantityPerUnit: Number(inp.quantityPerUnit),
      };
    });

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title={
          isEdit
            ? `Edit BOM: ${existingBomQuery.data?.code} (Creates v${(existingBomQuery.data?.versionNumber ?? 1) + 1})`
            : 'Create Bill of Materials'
        }
        description="Define required input materials, quantities per unit, and manufacturing process."
        breadcrumbs={[
          { label: 'Bill of Materials', to: '/boms' },
          { label: isEdit ? 'New Version' : 'Create BOM' },
        ]}
      />

      {isEdit && (
        <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50 p-3.5 text-xs text-blue-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
          <p>
            Editing a BOM creates a <strong>new active version</strong> and archives the previous
            version. Existing job works retain their original BOM snapshot.
          </p>
        </div>
      )}

      <form
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        className="space-y-5 rounded-lg border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormInput
            label="BOM Code"
            required
            placeholder="e.g., BOM-SF001"
            error={errors.code?.message}
            {...register('code')}
          />
          <FormSelect
            label="Output Item"
            required
            disabled={isEdit}
            placeholder="Select output item..."
            options={activeItems.map((i) => ({
              value: i.id,
              label: `${i.code} - ${i.name} (${i.unit})`,
            }))}
            error={errors.outputItemId?.message}
            {...register('outputItemId')}
          />
          <FormSelect
            label="Required Process"
            required
            options={MANUFACTURING_PROCESSES.map((p) => ({ value: p, label: p }))}
            error={errors.requiredProcess?.message}
            {...register('requiredProcess')}
          />
        </div>

        <Controller
          name="inputs"
          control={control}
          render={({ field }) => (
            <DynamicInputRows
              rows={field.value}
              availableItems={activeItems}
              outputItemId={watchedOutputId}
              onChange={field.onChange}
              rowErrors={
                Array.isArray(errors.inputs)
                  ? errors.inputs.map((e) => ({
                      itemId: e?.itemId,
                      quantityPerUnit: e?.quantityPerUnit,
                    }))
                  : undefined
              }
              rootError={errors.inputs?.message || errors.inputs?.root?.message}
            />
          )}
        />

        <FormTextarea
          label="Engineering Notes"
          placeholder="Assembly instructions, tolerances, or process notes..."
          error={errors.notes?.message}
          {...register('notes')}
        />

        {/* Live Calculation Preview */}
        {previewRows.length > 0 && (
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">BOM Calculation Preview</h3>
              <div className="flex items-center gap-2 text-xs">
                <label htmlFor="preview-qty" className="font-medium text-slate-600">
                  Sample Job Qty:
                </label>
                <input
                  id="preview-qty"
                  type="number"
                  min={1}
                  value={previewQty}
                  onChange={(e) => setPreviewQty(Math.max(1, Number(e.target.value)))}
                  className="w-24 rounded border border-slate-300 bg-white px-2 py-1 text-sm"
                />
              </div>
            </div>
            <BOMCalculationTable rows={previewRows} outputQuantity={previewQty} />
          </div>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <Link
            to={isEdit ? `/boms/${id}` : '/boms'}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
          >
            {mutation.isPending
              ? 'Saving...'
              : isEdit
                ? 'Save as New Version'
                : 'Create BOM'}
          </button>
        </div>
      </form>
    </div>
  );
}
