# Manufacturing Inventory Manager

**Manufacturing Job Work & Inventory Management System** — an enterprise-grade React + TypeScript application for managing multi-stage manufacturing, Bills of Materials (BOM), subcontractor outsourcing, material dispatches, partial/rejected/lost returns, and an immutable stock movement ledger.

---

## 1. Project Overview

Manufacturing Inventory Manager tracks the complete lifecycle of materials across internal factory warehouses and external subcontractors. Multiple input materials (raw materials, components, or sub-assemblies) can be dispatched together to a qualified subcontractor and converted into a single output product according to a versioned Bill of Materials.

## 2. Business Problem

Discrete manufacturers that outsource machining, surface treatment, or sub-assembly operations often lose visibility into:
- How much raw material or component stock is currently held by each subcontractor.
- Whether dispatched materials were consumed into finished assemblies, rejected in QC, or lost in transit/processing.
- How BOM recipe changes affect historical or in-flight job work orders.
- Auditability of stock balances when direct manual stock overrides are permitted.

## 3. Project Objectives

- Provide complete CRUD and transactional workflows across **Item Master**, **Bill of Materials**, **Subcontractors**, **Job Work**, **Dispatch**, **Returns**, and **Stock Register**.
- Enforce strict business rules in both the UI (React Hook Form + Zod) and the asynchronous Mock API layer.
- Derive every stock balance exclusively from an immutable **Stock Movement Ledger** (no direct stock editing).
- Preserve full audit history via **BOM versioning**, **Job Work BOM snapshots**, and **insert-only Dispatch/Return reversals**.

## 4. Technology Stack

- **Frontend:** React 18, TypeScript (strict mode), Vite, Tailwind CSS, React Router DOM, Lucide React Icons
- **Forms & Validation:** React Hook Form, Zod, `@hookform/resolvers`
- **State Management:** TanStack Query (async API caching & invalidation) + Zustand (UI state, toasts, dev failure toggle)
- **Mock API:** Asynchronous TypeScript service layer with simulated latency (300–800 ms), LocalStorage persistence, atomic transactions, and simulated failure testing
- **Testing:** Vitest, React Testing Library, `@testing-library/jest-dom`
- **Tooling:** ESLint, Prettier, npm

## 5. Installation Instructions

```bash
npm install
```

## 6. Running the Application

```bash
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

## 7. Running Automated Tests

```bash
npm test
```

For watch mode:

```bash
npm run test:watch
```

Other verification scripts:

```bash
npm run build   # TypeScript check (tsc -b) + production Vite build
npm run lint    # ESLint static analysis
```

## 8. Folder Structure

```text
src/
  api/
    mock/
      database.ts       # MockDatabase schema interface
      delay.ts          # 300-800ms simulated latency
      errors.ts         # MockApiError & failure simulation toggle
      seed.ts           # Realistic initial manufacturing dataset
      storage.ts        # Versioned LocalStorage persistence & atomic transactions
    itemApi.ts
    bomApi.ts
    subcontractorApi.ts
    jobWorkApi.ts
    dispatchApi.ts
    returnApi.ts
    stockApi.ts
    dashboardApi.ts
  components/
    common/             # Breadcrumbs, PageHeader, StatusBadge, SummaryCard, EmptyState, ErrorState, etc.
    dialogs/            # Modal, ConfirmationDialog
    forms/              # FormInput, FormSelect, FormTextarea, FormDatePicker, FormNumberInput, MultiSelect, DynamicInputRows
    layout/             # AppLayout, Sidebar, Header
    tables/             # DataTable, StockMovementTable, BOMCalculationTable
  constants/            # Domain enums & storage keys
  features/
    dashboard/          # DashboardPage
    items/              # ItemListPage, ItemFormPage, ItemDetailsPage
    bom/                # BOMListPage, BOMFormPage, BOMDetailsPage, WhereUsedPage
    subcontractors/     # SubcontractorListPage, SubcontractorFormPage, SubcontractorDetailsPage
    job-work/           # JobWorkListPage, JobWorkCreatePage, JobWorkEditPage, JobWorkDetailsPage
    dispatch/           # DispatchListPage, CreateDispatchPage, DispatchDetailsPage
    returns/            # ReturnListPage, ReceiveMaterialPage, ReturnDetailsPage
    stock/              # StockOverviewPage, StockItemDetailsPage
  hooks/                # useToast
  routes/               # AppRoutes
  schemas/              # Zod validation schemas
  store/                # Zustand UI store
  tests/                # Vitest setup, business logic tests, and E2E workflow tests
  types/                # Strict TypeScript interfaces & union types
  utils/                # Pure calculation & formatting utilities
```

## 9. Application Modules

1. **Dashboard:** Dynamic KPIs, quick actions, job work status distribution, stock by category, pending returns, subcontractor holdings, and recent movements.
2. **Item Master:** Raw materials, components, semi-finished, and finished products with unique codes, deactivation, and transaction-based field locking.
3. **Bill of Materials (BOM):** Multi-input recipes, batch quantity calculation preview, circular dependency detection, versioned edits, and Where-Used analysis.
4. **Subcontractors:** Vendor profiles, GSTIN/contact validation, multi-process capabilities, holdings, and historical transactions.
5. **Job Work:** 9-step guided creation workflow, BOM snapshotting, pre-dispatch editing/cancellation, and post-dispatch locking.
6. **Dispatch:** Insert-only material issuance against job works, challan uniqueness per subcontractor, stock sufficiency checks, and reversal support.
7. **Returns:** Insert-only receipt of accepted, rejected, and lost output quantities with BOM input consumption reconciliation and reversal support.
8. **Stock Register:** Completely read-only overview, item-level movement ledger with running balances, and subcontractor holdings breakdown.

## 10. Business Workflow

1. Create input items (e.g., Shaft, Rotor, Bearing) and output assembly (e.g., Shaft with Rotor Assembly) in **Item Master**.
2. Define an active **BOM** linking inputs to the output item and specifying the required manufacturing process (e.g., `Assembly`).
3. Register or verify an active **Subcontractor** offering that process.
4. Create a **Job Work** for the planned output quantity; the system snapshots the active BOM and calculates required inputs.
5. **Dispatch** input materials from factory stock to the subcontractor (full or partial).
6. **Receive** output materials (full or partial), recording accepted, rejected, and lost quantities with mandatory reasons for rejections/losses.
7. Inspect the **Stock Register** to audit every movement and verify reconciled balances.

## 11. Mock API Architecture

All API modules (`itemApi`, `bomApi`, `subcontractorApi`, `jobWorkApi`, `dispatchApi`, `returnApi`, `stockApi`, `dashboardApi`) return Promises with simulated 300–800 ms latency. Mutations execute inside `withTransaction(mutator)`, which deep-clones the LocalStorage database (`mim_database_v1`) before applying changes and only persists if all validations succeed—rolling back automatically on any error. A development-only **Simulate API Failure** toggle in the top header tests error states and retry flows.

## 12. Data Model

Core entities are strongly typed in `src/types/index.ts`: `Item`, `BOMVersion`, `Subcontractor`, `JobWork`, `JobWorkBOMSnapshot`, `Dispatch`, `MaterialReturn`, `Reversal`, and `StockMovement`.

## 13. Stock Movement Ledger

Every stock-affecting event appends immutable `StockMovement` rows with explicit directional columns:
- `factoryIn` / `factoryOut`
- `subcontractorIn` / `subcontractorOut`
- `rejectedQty`
- `lossQty`

Movement types: `Opening Balance`, `Dispatch`, `Return`, `Material Consumption`, `Rejected Return`, `Material Loss`, `Dispatch Reversal`, and `Return Reversal`.

## 14. Stock Calculation Logic

- **Why stock is calculated from movements:** Computing balances directly from the ledger guarantees that every number in the Stock Register is 100% explainable by its audit trail and prevents drift between summary tables and transaction history.
- **Why stock cannot be directly edited:** Direct quantity overrides break traceability and hide shrinkage or unrecorded dispatches. All adjustments must occur through valid transactions or reversals.
- **Formulas:**
  - `Factory Stock = Σ(factoryIn - factoryOut)`
  - `Subcontractor Stock = Σ(subcontractorIn - subcontractorOut)`
  - `Rejected Stock = Σ(rejectedQty)`
  - `Total Accounted Stock = Factory Stock + Subcontractor Stock + Rejected Stock`

## 15. Material with Subcontractors

When materials are dispatched, `factoryOut` deducts from factory stock and `subcontractorIn` credits the subcontractor's holding for that item. When output is returned, `Material Consumption` entries (`subcontractorOut`) deduct the BOM-calculated input quantities from the subcontractor's holding.

## 16. Subcontractor Selection Logic

Why process matching is required: Assigning a powder-coating job to a vendor that only performs heat treatment causes operational failures. Job Work creation filters `Subcontractor` records to those where `status === 'Active'` and `processes.includes(bom.requiredProcess)`.

## 17. Partial Return Handling

Job works remain in `Partially Returned` status while `accepted + rejected + lost < plannedOutput`. Each partial return reconciles input consumption proportionally (`quantityPerUnit * (accepted + rejected + lost)`).

## 18. Rejected and Lost Material Handling

- **Accepted** output increases usable `Factory Stock` (`factoryIn`).
- **Rejected** output does **not** increase usable `Factory Stock`; it is tracked separately in `Rejected Stock` and requires a mandatory `rejectionReason`.
- **Lost** material is recorded in `lossQty` with a mandatory `lossReason`.
- Both rejected and lost output units still consume their proportional input materials from the subcontractor's holding because those inputs were physically used/spoiled.

## 19. Quantity Variance Handling

If a return causes total accounted output to exceed `plannedOutput`, the excess is recorded as `varianceQuantity` and requires a `varianceReason`. Even with a variance, the API prevents consuming more input material than was actually dispatched to that job work—ensuring variance cannot create unexplained inventory.

## 20. BOM Versioning

Editing an active BOM archives the previous version and creates `versionNumber + 1` as `Active`. Existing job works store an immutable `bomSnapshot` at creation time, protecting in-flight and historical orders from mid-flight recipe changes.

## 21. Job Work Locking Rules

Once the first non-reversed dispatch is recorded for a job work:
- Editing core fields (output item, quantity, subcontractor, dates) is locked.
- Cancellation is blocked.
This prevents orphan dispatches or mismatched BOM input requirements.

## 22. Transaction Reversal Strategy

Dispatches and Returns are **insert-only**—they cannot be edited or deleted. Corrections use a reversal entry (`reversesDispatchId` / `reversesReturnId`) with a mandatory reason:
- Duplicate reversals are blocked.
- Dispatch reversals are blocked if dependent returns have already consumed the dispatched inputs.
- Return reversals are blocked if factory stock of the output item has already fallen below the accepted quantity.
- Reversals automatically recompute the parent Job Work status.

## 23. Validation Rules

- Unique `Item.code` and `JobWork.jobWorkNumber`.
- Unique `challanNumber` per subcontractor on non-reversed dispatches.
- No self-referencing, duplicate, or circular BOM dependencies.
- Positive quantities for BOM inputs, Job Work output, and Dispatches.
- Valid email, phone (8–15 digits), and 15-character GSTIN format.
- Mandatory reasons for rejections, losses, variances, and reversals.

## 24. CRUD Matrix

| Module | Create | Read | Update | Delete / Deactivate / Reverse |
| :--- | :--- | :--- | :--- | :--- |
| **Item Master** | Yes | Yes (List, Details, Ledger) | Yes (Type & Unit locked after tx) | Soft Deactivate / Activate (No hard delete) |
| **Bill of Materials** | Yes | Yes (List, Details, Where Used) | Creates new BOM version | Archive (No hard delete) |
| **Subcontractors** | Yes | Yes (List, Details, Holdings) | Yes | Soft Deactivate / Activate (No hard delete) |
| **Job Work** | Yes | Yes (List, Details, Progress) | Yes (Locked after 1st dispatch) | Cancel (Blocked after 1st dispatch) |
| **Dispatch** | Yes (Insert-only) | Yes (List, Details) | **No** (Immutable) | Reverse with reason (No delete) |
| **Returns** | Yes (Insert-only) | Yes (List, Details) | **No** (Immutable) | Reverse with reason (No delete) |
| **Stock Register** | **No** (Ledger-derived) | Yes (Read-only Overview & Ledger) | **No** | **No** |

## 25. Accessibility

- Semantic landmarks (`<aside>`, `<header>`, `<main>`, `<nav>`), ARIA labels on icon buttons and filters, `aria-invalid` and `role="alert"` on form validation errors, keyboard-accessible dialogs (`Escape` to close), and visible `:focus-visible` outlines.

## 26. Testing Strategy

Automated tests in `src/tests/` use Vitest and React Testing Library with `localStorage` reset before each test and zero-delay mock API execution for deterministic, fast verification of all 16 business rules and the full end-to-end manufacturing workflow.

## 27. Design Decisions

- **Immutable Ledger over Mutable Stock Fields:** Eliminates synchronization bugs between transactions and stock balances.
- **BOM Snapshots on Job Work:** Guarantees historical accuracy even when BOMs evolve.
- **API-Level Rule Enforcement:** Business validations are enforced inside `src/api/*Api.ts` inside atomic `withTransaction` blocks, not only in UI forms.

## 28. Assumptions and Limitations

- Persistence uses browser `localStorage` (`mim_database_v1`), so data is local to the browser profile.
- Opening stock balances are seeded via `Opening Balance` movements; there is no separate Purchase Order / GRN module for procuring new raw materials.

## 29. Features Cut Due to Time

- CSV/PDF export for Challans and Stock Register reports.
- Multi-warehouse / bin-location tracking within the factory.
- Role-based authentication (since no backend is used).

## 30. Future Improvements

- Printable Delivery Challan & Job Work Order PDF generation.
- Raw material Purchase Order & Goods Receipt Note (GRN) module.
- Reorder-level alerts and scrap disposal workflow for `Rejected Stock`.
