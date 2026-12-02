import { FinanceCoordinatorPlaceholderPage } from "../../components/finance-coordinator-placeholder-page";

export const metadata = {
  title: "Audit | Administrator | SMECC2E",
  description: "SMECC2E administrator audit workspace.",
};

export default function AdministratorAuditPage() {
  return (
    <FinanceCoordinatorPlaceholderPage
      title="Audit"
      description="Track audit activity, findings, and follow-up actions across finance records and reports."
      workspaceLabel="Financial · SMECC2E administration"
    />
  );
}
