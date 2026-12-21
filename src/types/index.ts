export type ItemType =
  | 'Raw Material'
  | 'Component'
  | 'Semi-Finished Product'
  | 'Finished Product';

export type UnitOfMeasure =
  | 'Nos'
  | 'Pieces'
  | 'Kg'
  | 'Grams'
  | 'Meters'
  | 'Liters'
  | 'Sets'
  | 'Boxes';

export type ItemStatus = 'Active' | 'Inactive';

export interface Item {
  id: string;
  code: string;
  name: string;
  type: ItemType;
  unit: UnitOfMeasure;
  description: string;
  status: ItemStatus;
  createdAt: string;
  updatedAt: string;
}

export type ManufacturingProcess =
  | 'Welding'
  | 'CNC Machining'
  | 'Painting'
  | 'Powder Coating'
  | 'Assembly'
  | 'Heat Treatment'
  | 'Electroplating'
  | 'Grinding'
  | 'Polishing';

export type BOMStatus = 'Active' | 'Archived';

export interface BOMInput {
  itemId: string;
  quantityPerUnit: number;
}

export interface BOMVersion {
  id: string;
  code: string;
  outputItemId: string;
  inputs: BOMInput[];
  requiredProcess: ManufacturingProcess;
  versionNumber: number;
  status: BOMStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type BOM = BOMVersion;

export type SubcontractorStatus = 'Active' | 'Inactive';

export interface Subcontractor {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  gstNumber?: string;
  processes: ManufacturingProcess[];
  status: SubcontractorStatus;
  createdAt: string;
  updatedAt: string;
}

export type JobWorkStatus =
  | 'Draft'
  | 'Ready for Dispatch'
  | 'Dispatched'
  | 'Partially Returned'
  | 'Completed'
  | 'Completed with Variance'
  | 'Cancelled';

export interface JobWorkBOMSnapshotInput {
  itemId: string;
  itemCode: string;
  itemName: string;
  unit: UnitOfMeasure;
  quantityPerUnit: number;
  requiredQuantity: number;
}

export interface JobWorkBOMSnapshot {
  bomId: string;
  bomCode: string;
  versionNumber: number;
  outputItemId: string;
  outputItemCode: string;
  outputItemName: string;
  outputUnit: UnitOfMeasure;
  requiredProcess: ManufacturingProcess;
  inputs: JobWorkBOMSnapshotInput[];
}

export interface JobWork {
  id: string;
  jobWorkNumber: string;
  outputItemId: string;
  outputQuantity: number;
  bomId: string;
  bomVersion: number;
  bomSnapshot: JobWorkBOMSnapshot;
  requiredProcess: ManufacturingProcess;
  subcontractorId: string;
  jobDate: string;
  expectedReturnDate: string;
  status: JobWorkStatus;
  remarks?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DispatchItem {
  itemId: string;
  quantity: number;
}

export interface Dispatch {
  id: string;
  dispatchNumber: string;
  jobWorkId: string;
  subcontractorId: string;
  challanNumber: string;
  dispatchDate: string;
  items: DispatchItem[];
  remarks?: string;
  isReversed: boolean;
  reversedByDispatchId?: string;
  reversesDispatchId?: string;
  createdAt: string;
}

export interface MaterialReturn {
  id: string;
  returnNumber: string;
  jobWorkId: string;
  subcontractorId: string;
  outputItemId: string;
  challanReference: string;
  returnDate: string;
  acceptedQuantity: number;
  rejectedQuantity: number;
  lostQuantity: number;
  varianceQuantity: number;
  rejectionReason?: string;
  lossReason?: string;
  varianceReason?: string;
  remarks?: string;
  isReversed: boolean;
  reversedByReturnId?: string;
  reversesReturnId?: string;
  createdAt: string;
}

export interface Reversal {
  id: string;
  entityType: 'Dispatch' | 'Return';
  originalId: string;
  reversalId: string;
  reason: string;
  createdAt: string;
}

export type StockMovementType =
  | 'Opening Balance'
  | 'Dispatch'
  | 'Return'
  | 'Material Consumption'
  | 'Rejected Return'
  | 'Material Loss'
  | 'Dispatch Reversal'
  | 'Return Reversal';

export interface StockMovement {
  id: string;
  date: string;
  itemId: string;
  movementType: StockMovementType;
  referenceNumber: string;
  referenceId?: string;
  jobWorkId?: string;
  subcontractorId?: string;
  factoryIn: number;
  factoryOut: number;
  subcontractorIn: number;
  subcontractorOut: number;
  rejectedQty: number;
  lossQty: number;
  remarks?: string;
  createdAt: string;
}

export interface StockMovementWithBalance extends StockMovement {
  runningFactoryBalance: number;
  runningSubcontractorBalance: number;
  runningRejectedBalance: number;
}

export interface StockSummary {
  itemId: string;
  itemCode: string;
  itemName: string;
  itemType: ItemType;
  unit: UnitOfMeasure;
  status: ItemStatus;
  factoryStock: number;
  subcontractorStock: number;
  rejectedStock: number;
  lossStock: number;
  totalAccountedStock: number;
  lastMovementDate?: string;
}

export interface SubcontractorHolding {
  subcontractorId: string;
  subcontractorName: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  unit: UnitOfMeasure;
  quantity: number;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, string>;
}

export interface ApiResponse<T> {
  data: T;
  message?: string;
}

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface FilterParameters {
  search?: string;
  status?: string;
  type?: string;
  process?: string;
  subcontractorId?: string;
  dateFrom?: string;
  dateTo?: string;
  stockAvailability?: 'all' | 'in_stock' | 'out_of_stock' | 'with_subcontractor';
}

export interface DashboardSummary {
  totalItems: number;
  activeItems: number;
  totalSubcontractors: number;
  activeSubcontractors: number;
  activeJobWorks: number;
  pendingReturnsCount: number;
  totalFactoryStockUnits: number;
  totalSubcontractorStockUnits: number;
  completedJobWorks: number;
  statusDistribution: Array<{ status: JobWorkStatus; count: number }>;
  stockByCategory: Array<{ category: ItemType; factoryStock: number; subcontractorStock: number }>;
  recentJobWorks: JobWork[];
  recentMovements: StockMovement[];
  pendingReturnJobWorks: Array<{
    jobWork: JobWork;
    plannedQty: number;
    acceptedQty: number;
    rejectedQty: number;
    lostQty: number;
    pendingQty: number;
  }>;
  subcontractorHoldingsSummary: Array<{
    subcontractorId: string;
    subcontractorName: string;
    itemCount: number;
    totalQuantity: number;
  }>;
  overdueJobWorks: Array<{
    jobWork: JobWork;
    pendingQty: number;
    daysOverdue: number;
  }>;
  lowStockItems: StockSummary[];
  qualityMetrics: {
    totalProcessed: number;
    accepted: number;
    rejected: number;
    lost: number;
    acceptanceRate: number;
    rejectionRate: number;
    lossRate: number;
  };
  processWorkload: Array<{
    process: ManufacturingProcess;
    activeCount: number;
    completedCount: number;
  }>;
}
