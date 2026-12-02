import { Suspense } from "react";
import { FinanceCoordinatorFinancialRecords } from "../../components/finance-coordinator-financial-records";

export const metadata = {
  title: "Financial Records | Administrator | SMECC2E",
  description: "SMECC2E administrator financial records.",
};

export default function AdministratorFinancialRecordsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center p-12 text-sm text-slate-600">
          Loading financial records…
        </div>
      }
    >
      <FinanceCoordinatorFinancialRecords />
    </Suspense>
  );
}
