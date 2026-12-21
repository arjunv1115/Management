import type {
  BOMVersion,
  Dispatch,
  Item,
  JobWork,
  MaterialReturn,
  Reversal,
  StockMovement,
  Subcontractor,
} from '@/types';

export interface MockDatabase {
  version: number;
  items: Item[];
  boms: BOMVersion[];
  subcontractors: Subcontractor[];
  jobWorks: JobWork[];
  dispatches: Dispatch[];
  returns: MaterialReturn[];
  reversals: Reversal[];
  stockMovements: StockMovement[];
  counters: {
    dispatch: number;
    return: number;
    jobWork: number;
    movement: number;
  };
}
