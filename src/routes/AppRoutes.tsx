import { Route, Routes, Navigate } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { ItemListPage } from '@/features/items/ItemListPage';
import { ItemFormPage } from '@/features/items/ItemFormPage';
import { ItemDetailsPage } from '@/features/items/ItemDetailsPage';
import { BOMListPage } from '@/features/bom/BOMListPage';
import { BOMFormPage } from '@/features/bom/BOMFormPage';
import { BOMDetailsPage } from '@/features/bom/BOMDetailsPage';
import { WhereUsedPage } from '@/features/bom/WhereUsedPage';
import { SubcontractorListPage } from '@/features/subcontractors/SubcontractorListPage';
import { SubcontractorFormPage } from '@/features/subcontractors/SubcontractorFormPage';
import { SubcontractorDetailsPage } from '@/features/subcontractors/SubcontractorDetailsPage';
import { JobWorkListPage } from '@/features/job-work/JobWorkListPage';
import { JobWorkCreatePage } from '@/features/job-work/JobWorkCreatePage';
import { JobWorkEditPage } from '@/features/job-work/JobWorkEditPage';
import { JobWorkDetailsPage } from '@/features/job-work/JobWorkDetailsPage';
import { DispatchListPage } from '@/features/dispatch/DispatchListPage';
import { CreateDispatchPage } from '@/features/dispatch/CreateDispatchPage';
import { DispatchDetailsPage } from '@/features/dispatch/DispatchDetailsPage';
import { ReturnListPage } from '@/features/returns/ReturnListPage';
import { ReceiveMaterialPage } from '@/features/returns/ReceiveMaterialPage';
import { ReturnDetailsPage } from '@/features/returns/ReturnDetailsPage';
import { StockOverviewPage } from '@/features/stock/StockOverviewPage';
import { StockItemDetailsPage } from '@/features/stock/StockItemDetailsPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<DashboardPage />} />

        {/* Item Master */}
        <Route path="/items" element={<ItemListPage />} />
        <Route path="/items/new" element={<ItemFormPage />} />
        <Route path="/items/:id" element={<ItemDetailsPage />} />
        <Route path="/items/:id/edit" element={<ItemFormPage />} />

        {/* Bill of Materials */}
        <Route path="/boms" element={<BOMListPage />} />
        <Route path="/boms/new" element={<BOMFormPage />} />
        <Route path="/boms/where-used" element={<WhereUsedPage />} />
        <Route path="/boms/:id" element={<BOMDetailsPage />} />
        <Route path="/boms/:id/edit" element={<BOMFormPage />} />

        {/* Subcontractors */}
        <Route path="/subcontractors" element={<SubcontractorListPage />} />
        <Route path="/subcontractors/new" element={<SubcontractorFormPage />} />
        <Route path="/subcontractors/:id" element={<SubcontractorDetailsPage />} />
        <Route path="/subcontractors/:id/edit" element={<SubcontractorFormPage />} />

        {/* Job Work */}
        <Route path="/job-work" element={<JobWorkListPage />} />
        <Route path="/job-work/new" element={<JobWorkCreatePage />} />
        <Route path="/job-work/:id" element={<JobWorkDetailsPage />} />
        <Route path="/job-work/:id/edit" element={<JobWorkEditPage />} />

        {/* Dispatch */}
        <Route path="/dispatch" element={<DispatchListPage />} />
        <Route path="/dispatch/new" element={<CreateDispatchPage />} />
        <Route path="/dispatch/:id" element={<DispatchDetailsPage />} />

        {/* Returns */}
        <Route path="/returns" element={<ReturnListPage />} />
        <Route path="/returns/new" element={<ReceiveMaterialPage />} />
        <Route path="/returns/:id" element={<ReturnDetailsPage />} />

        {/* Stock Register */}
        <Route path="/stock" element={<StockOverviewPage />} />
        <Route path="/stock/:itemId" element={<StockItemDetailsPage />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
