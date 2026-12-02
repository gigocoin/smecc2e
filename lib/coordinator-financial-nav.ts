import {
  buildFinanceRecordsNav,
  FINANCE_RECORDS_VIEW_LABELS,
  isFinanceRecordsGroupActive,
  isFinanceRecordsSubActive,
  parseFinanceRecordsView,
  type FinanceRecordsNavItem,
  type FinanceRecordsView,
} from "@/lib/finance-coordinator-nav";

export type FinancialManagementSection =
  | "financial_records"
  | "financial_reports"
  | "audit";

export type FinancialManagementNavId = FinancialManagementSection;

export type FinancialManagementNavItem = {
  id: FinancialManagementNavId;
  label: string;
  href?: string;
  nestedMenu?: "financial_records";
  section: FinancialManagementSection;
};

export const FINANCIAL_MANAGEMENT_SECTION_LABELS: Record<
  FinancialManagementSection,
  string
> = {
  financial_records: "Financial Records",
  financial_reports: "Financial Reports",
  audit: "Audit",
};

export {
  FINANCE_RECORDS_VIEW_LABELS,
  parseFinanceRecordsView,
  type FinanceRecordsNavItem,
  type FinanceRecordsView,
};

export function buildFinancialManagementNav(
  basePath: string
): FinancialManagementNavItem[] {
  const root = basePath.replace(/\/$/, "");
  return [
    {
      id: "financial_records",
      label: "Financial Records",
      section: "financial_records",
      nestedMenu: "financial_records",
    },
    {
      id: "financial_reports",
      label: "Financial Reports",
      section: "financial_reports",
      href: `${root}/financial-reports`,
    },
    {
      id: "audit",
      label: "Audit",
      section: "audit",
      href: `${root}/audit`,
    },
  ];
}

export function buildCoordinatorFinanceRecordsNav(
  basePath: string
): FinanceRecordsNavItem[] {
  return buildFinanceRecordsNav(basePath);
}

export function isFinancialManagementSubActive(
  item: FinancialManagementNavItem,
  pathname: string,
  recordParam: string | null,
  basePath: string
): boolean {
  const root = basePath.replace(/\/$/, "");
  if (item.section === "financial_records") {
    return isFinanceRecordsGroupActive(pathname, root);
  }
  if (item.section === "financial_reports") {
    return (
      pathname === `${root}/financial-reports` ||
      pathname.startsWith(`${root}/financial-reports/`)
    );
  }
  if (item.section === "audit") {
    return pathname === `${root}/audit` || pathname.startsWith(`${root}/audit/`);
  }
  void recordParam;
  return false;
}

export function isFinancialManagementGroupActive(
  items: FinancialManagementNavItem[],
  pathname: string,
  recordParam: string | null,
  basePath: string
): boolean {
  return items.some((item) =>
    isFinancialManagementSubActive(item, pathname, recordParam, basePath)
  );
}

export function isCoordinatorFinanceRecordsSubActive(
  item: FinanceRecordsNavItem,
  pathname: string,
  recordParam: string | null,
  basePath: string
): boolean {
  return isFinanceRecordsSubActive(item, pathname, recordParam, basePath);
}

export function isCoordinatorFinanceRecordsGroupActive(
  pathname: string,
  basePath: string
): boolean {
  return isFinanceRecordsGroupActive(pathname, basePath);
}
