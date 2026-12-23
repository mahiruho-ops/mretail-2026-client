import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ToastViewport } from "./components/ui/Toast";
import { OperationsShell, PosShell } from "./components/layout/shell";
import { AuthGate } from "./features/auth/AuthGate";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { OpeningStockEditPage, OpeningStocksListPage } from "./features/opening-stock/OpeningStockPages";
import { CustomerDetailPage, CustomersPage, SupplierDetailPage, SuppliersPage } from "./features/parties/PartiesPages";
import { PrintPage } from "./features/print/PrintPage";
import { ProductEditPage, ProductsListPage } from "./features/products/ProductsPages";
import { ReportsPage } from "./features/reports/ReportsPage";
import { DebitNoteEditPage, DebitNotesPage, PaymentsPage, PurchaseBillEditPage, PurchaseBillsListPage } from "./features/purchases/PurchasePages";
import { CreditNoteEditPage, CreditNotesPage, ReceiptsPage, SaleInvoiceDetailPage, SaleInvoicesListPage } from "./features/sales/SalesPages";
import { SalesPosPage } from "./features/sales/PosPage";
import { BillingPage } from "./features/billing/BillingPage";
import { CompanySettingsPage } from "./features/settings/CompanySettingsPage";
import { StaffPage } from "./features/staff/StaffPage";
import { StockExplorerPage } from "./features/stock/StockExplorerPage";
import { UnitsPage } from "./features/units/UnitsPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<AuthGate />}>
            <Route element={<OperationsShell />}>
              <Route index element={<DashboardPage />} />
              <Route path="products" element={<ProductsListPage />} />
              <Route path="products/new" element={<ProductEditPage />} />
              <Route path="products/:id" element={<ProductEditPage />} />
              <Route path="stock" element={<StockExplorerPage />} />
              <Route path="units" element={<UnitsPage />} />
              <Route path="customers" element={<CustomersPage />} />
              <Route path="customers/:id" element={<CustomerDetailPage />} />
              <Route path="suppliers" element={<SuppliersPage />} />
              <Route path="suppliers/:id" element={<SupplierDetailPage />} />
              <Route path="staff" element={<StaffPage />} />
              <Route path="opening-stocks" element={<OpeningStocksListPage />} />
              <Route path="opening-stocks/new" element={<OpeningStockEditPage />} />
              <Route path="opening-stocks/:id" element={<OpeningStockEditPage />} />
              <Route path="purchases" element={<PurchaseBillsListPage />} />
              <Route path="purchases/new" element={<PurchaseBillEditPage />} />
              <Route path="purchases/:id" element={<PurchaseBillEditPage />} />
              <Route path="payments" element={<PaymentsPage />} />
              <Route path="debit-notes" element={<DebitNotesPage />} />
              <Route path="debit-notes/new" element={<DebitNoteEditPage />} />
              <Route path="debit-notes/:id" element={<DebitNoteEditPage />} />
              <Route path="sales" element={<SaleInvoicesListPage />} />
              <Route path="sales/:id" element={<SaleInvoiceDetailPage />} />
              <Route path="receipts" element={<ReceiptsPage />} />
              <Route path="credit-notes" element={<CreditNotesPage />} />
              <Route path="credit-notes/new" element={<CreditNoteEditPage />} />
              <Route path="credit-notes/:id" element={<CreditNoteEditPage />} />
              <Route path="billing" element={<BillingPage />} />
              <Route path="settings" element={<CompanySettingsPage />} />
              <Route path="reports" element={<ReportsPage />} />
            </Route>
            <Route element={<PosShell />}>
              <Route path="pos" element={<SalesPosPage />} />
              <Route path="sales/:id/edit" element={<SalesPosPage />} />
            </Route>
            <Route path="print/:kind/:id" element={<PrintPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <ToastViewport />
    </QueryClientProvider>
  );
}
