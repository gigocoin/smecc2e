import { FinanceCoordinatorPlaceholderPage } from "../../components/finance-coordinator-placeholder-page";

export const metadata = {
  title: "Audit | Coordinator | SMECC2E",
  description: "SMECC2E coordinator audit workspace.",
};

export default function CoordinatorAuditPage() {
  return (
    <FinanceCoordinatorPlaceholderPage
      title="Audit"
      description="Track audit activity, findings, and follow-up actions across finance records and reports."
      workspaceLabel="Financial · SMECC2E coordination"
    />
  );
}
