import type {
  BOMStatus,
  ItemStatus,
  ItemType,
  JobWorkStatus,
  ManufacturingProcess,
  StockMovementType,
  SubcontractorStatus,
  UnitOfMeasure,
} from '@/types';

export const ITEM_TYPES: ItemType[] = [
  'Raw Material',
  'Component',
  'Semi-Finished Product',
  'Finished Product',
];

export const UNITS_OF_MEASURE: UnitOfMeasure[] = [
  'Nos',
  'Pieces',
  'Kg',
  'Grams',
  'Meters',
  'Liters',
  'Sets',
  'Boxes',
];

export const ITEM_STATUSES: ItemStatus[] = ['Active', 'Inactive'];
export const BOM_STATUSES: BOMStatus[] = ['Active', 'Archived'];
export const SUBCONTRACTOR_STATUSES: SubcontractorStatus[] = ['Active', 'Inactive'];

export const MANUFACTURING_PROCESSES: ManufacturingProcess[] = [
  'Welding',
  'CNC Machining',
  'Painting',
  'Powder Coating',
  'Assembly',
  'Heat Treatment',
  'Electroplating',
  'Grinding',
  'Polishing',
];

export const JOB_WORK_STATUSES: JobWorkStatus[] = [
  'Draft',
  'Ready for Dispatch',
  'Dispatched',
  'Partially Returned',
  'Completed',
  'Completed with Variance',
  'Cancelled',
];

export const STOCK_MOVEMENT_TYPES: StockMovementType[] = [
  'Opening Balance',
  'Dispatch',
  'Return',
  'Material Consumption',
  'Rejected Return',
  'Material Loss',
  'Dispatch Reversal',
  'Return Reversal',
];

export const DEFAULT_PAGE_SIZE = 10;

export const STORAGE_KEY = 'mim_database_v1';
export const STORAGE_VERSION = 1;
export const SIMULATE_FAILURE_KEY = 'mim_simulate_api_failure';
