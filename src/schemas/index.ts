import { z } from 'zod';
import {
  ITEM_STATUSES,
  ITEM_TYPES,
  MANUFACTURING_PROCESSES,
  SUBCONTRACTOR_STATUSES,
  UNITS_OF_MEASURE,
} from '@/constants';

const itemTypeEnum = z.enum(ITEM_TYPES as [string, ...string[]]);
const unitEnum = z.enum(UNITS_OF_MEASURE as [string, ...string[]]);
const itemStatusEnum = z.enum(ITEM_STATUSES as [string, ...string[]]);
const processEnum = z.enum(MANUFACTURING_PROCESSES as [string, ...string[]]);
const subStatusEnum = z.enum(SUBCONTRACTOR_STATUSES as [string, ...string[]]);

export const itemSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Item code must be at least 2 characters')
    .max(20, 'Item code cannot exceed 20 characters')
    .regex(/^[A-Za-z0-9-_]+$/, 'Item code can only contain letters, numbers, hyphens, and underscores'),
  name: z.string().trim().min(2, 'Item name must be at least 2 characters').max(100),
  type: itemTypeEnum,
  unit: unitEnum,
  description: z.string().trim().max(500).default(''),
  status: itemStatusEnum.default('Active'),
});

export type ItemFormValues = z.infer<typeof itemSchema>;

export const bomInputSchema = z.object({
  itemId: z.string().min(1, 'Please select an input item'),
  quantityPerUnit: z.coerce
    .number({ invalid_type_error: 'Quantity must be a number' })
    .positive('Quantity per unit must be greater than zero'),
});

export const bomSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2, 'BOM code must be at least 2 characters')
      .max(25, 'BOM code cannot exceed 25 characters'),
    outputItemId: z.string().min(1, 'Output item is required'),
    requiredProcess: processEnum,
    notes: z.string().trim().max(500).optional(),
    inputs: z.array(bomInputSchema).min(1, 'At least one input item is required'),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    data.inputs.forEach((inp, idx) => {
      if (inp.itemId && inp.itemId === data.outputItemId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'An item cannot be its own BOM input',
          path: ['inputs', idx, 'itemId'],
        });
      }
      if (inp.itemId && seen.has(inp.itemId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Duplicate input item',
          path: ['inputs', idx, 'itemId'],
        });
      }
      if (inp.itemId) seen.add(inp.itemId);
    });
  });

export type BOMFormValues = z.infer<typeof bomSchema>;

const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const PHONE_REGEX = /^[+]?[0-9\s-]{8,15}$/;

export const subcontractorSchema = z.object({
  name: z.string().trim().min(2, 'Subcontractor name is required').max(120),
  contactPerson: z.string().trim().min(2, 'Contact person is required').max(80),
  phone: z
    .string()
    .trim()
    .regex(PHONE_REGEX, 'Enter a valid phone number (8-15 digits)'),
  email: z.string().trim().email('Enter a valid email address'),
  address: z.string().trim().min(5, 'Address is required').max(300),
  gstNumber: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || GST_REGEX.test(val.toUpperCase()), {
      message: 'Enter a valid 15-character GSTIN (e.g., 33AABCP1234F1Z5)',
    }),
  processes: z.array(processEnum).min(1, 'Select at least one manufacturing process'),
  status: subStatusEnum.default('Active'),
});

export type SubcontractorFormValues = z.infer<typeof subcontractorSchema>;

export const jobWorkSchema = z
  .object({
    jobWorkNumber: z.string().trim().min(3, 'Job work number is required').max(30),
    outputItemId: z.string().min(1, 'Output item is required'),
    outputQuantity: z.coerce
      .number({ invalid_type_error: 'Output quantity must be a number' })
      .positive('Output quantity must be greater than zero'),
    subcontractorId: z.string().min(1, 'Please select a suitable subcontractor'),
    jobDate: z.string().min(1, 'Job date is required'),
    expectedReturnDate: z.string().min(1, 'Expected return date is required'),
    status: z.enum(['Draft', 'Ready for Dispatch']).default('Ready for Dispatch'),
    remarks: z.string().trim().max(500).optional(),
  })
  .refine((data) => data.expectedReturnDate >= data.jobDate, {
    message: 'Expected return date cannot be earlier than job date',
    path: ['expectedReturnDate'],
  });

export type JobWorkFormValues = z.infer<typeof jobWorkSchema>;

export const dispatchSchema = z.object({
  jobWorkId: z.string().min(1, 'Please select a job work'),
  challanNumber: z.string().trim().min(2, 'Challan number is required').max(40),
  dispatchDate: z.string().min(1, 'Dispatch date is required'),
  items: z
    .array(
      z.object({
        itemId: z.string().min(1),
        quantity: z.coerce.number().min(0, 'Quantity cannot be negative'),
      })
    )
    .min(1, 'At least one item is required')
    .refine((items) => items.some((i) => i.quantity > 0), {
      message: 'At least one input material must have a dispatch quantity greater than zero',
    }),
  remarks: z.string().trim().max(500).optional(),
});

export type DispatchFormValues = z.infer<typeof dispatchSchema>;

export const returnSchema = z
  .object({
    jobWorkId: z.string().min(1, 'Please select a job work'),
    challanReference: z.string().trim().min(2, 'Challan reference is required').max(40),
    returnDate: z.string().min(1, 'Return date is required'),
    acceptedQuantity: z.coerce.number().min(0, 'Accepted quantity cannot be negative'),
    rejectedQuantity: z.coerce.number().min(0, 'Rejected quantity cannot be negative'),
    lostQuantity: z.coerce.number().min(0, 'Lost quantity cannot be negative'),
    rejectionReason: z.string().trim().optional(),
    lossReason: z.string().trim().optional(),
    varianceReason: z.string().trim().optional(),
    remarks: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    const total = data.acceptedQuantity + data.rejectedQuantity + data.lostQuantity;
    if (total <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one of Accepted, Rejected, or Lost quantity must be greater than zero',
        path: ['acceptedQuantity'],
      });
    }
    if (data.rejectedQuantity > 0 && !data.rejectionReason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Rejection reason is required when rejected quantity is greater than zero',
        path: ['rejectionReason'],
      });
    }
    if (data.lostQuantity > 0 && !data.lossReason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Loss reason is required when lost quantity is greater than zero',
        path: ['lossReason'],
      });
    }
  });

export type ReturnFormValues = z.infer<typeof returnSchema>;
