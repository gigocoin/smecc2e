import { redirect } from "next/navigation";

export const metadata = {
  title: "Financial Records | Administrator | SMECC2E",
  description: "SMECC2E administrator financial records.",
};

export default function AdministratorFinancePage() {
  redirect("/administrator/financial-records");
}
