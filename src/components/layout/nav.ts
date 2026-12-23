import {
  BookOpen,
  Boxes,
  Building2,
  ClipboardList,
  CreditCard,
  FileText,
  BarChart3,
  LayoutDashboard,
  ReceiptText,
  Package,
  Scale,
  Settings,
  ShoppingCart,
  Truck,
  Undo2,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  hint?: string;
  end?: boolean;
};

export type NavGroup = { label: string | null; items: NavItem[] };

export const NAV: NavGroup[] = [
  {
    label: null,
    items: [
      { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
      { to: "/pos", label: "Sales POS", icon: ShoppingCart, hint: "F2" },
    ],
  },
  {
    label: "Sales & Billing",
    items: [
      { to: "/sales", label: "Sale Invoices", icon: FileText },
      { to: "/receipts", label: "Receipts", icon: Wallet },
      { to: "/credit-notes", label: "Credit Notes", icon: Undo2 },
      { to: "/customers", label: "Customers & Balances", icon: Users },
    ],
  },
  {
    label: "Inventory & Purchases",
    items: [
      { to: "/products", label: "Products", icon: Package },
      { to: "/stock", label: "Stock & Lots", icon: Boxes },
      { to: "/opening-stocks", label: "Opening Stock", icon: ClipboardList },
      { to: "/purchases", label: "Purchase Bills", icon: Truck },
      { to: "/payments", label: "Payments", icon: CreditCard },
      { to: "/debit-notes", label: "Debit Notes", icon: Scale },
      { to: "/suppliers", label: "Suppliers & Balances", icon: Building2 },
    ],
  },
  {
    label: "Reports",
    items: [{ to: "/reports", label: "Reports", icon: BarChart3 }],
  },
  {
    label: "Shop & Team",
    items: [
      { to: "/staff", label: "Staff", icon: Users },
      { to: "/units", label: "Units", icon: BookOpen },
      { to: "/billing", label: "Billing", icon: ReceiptText },
      { to: "/settings", label: "Company Settings", icon: Settings },
    ],
  },
];

export const COMMANDS = NAV.flatMap((group) => group.items);

export const DOC_LABEL: Record<string, string> = {
  sale_invoice: "Sale",
  purchase_bill: "Purchase",
  receipt: "Receipt",
  payment: "Payment",
  credit_note: "Credit note",
  debit_note: "Debit note",
  opening_stock: "Opening stock",
};

export function docHref(docType: string, id: string): string {
  switch (docType) {
    case "sale_invoice":
      return `/sales/${id}`;
    case "purchase_bill":
      return `/purchases/${id}`;
    case "receipt":
      return `/receipts`;
    case "payment":
      return `/payments`;
    case "credit_note":
      return `/credit-notes/${id}`;
    case "debit_note":
      return `/debit-notes/${id}`;
    case "opening_stock":
      return `/opening-stocks/${id}`;
    default:
      return "/";
  }
}

export function printHref(kind: string, id: string): string {
  return `/print/${kind}/${id}`;
}
