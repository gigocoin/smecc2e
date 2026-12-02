import { redirect } from "next/navigation";

export const metadata = {
  title: "Financial Records | Coordinator | SMECC2E",
  description: "SMECC2E coordinator financial records.",
};

export default function CoordinatorFinancePage() {
  redirect("/coordinator/financial-records");
}
