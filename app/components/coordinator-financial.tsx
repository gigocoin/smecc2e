"use client";

import Link from "next/link";
import { useDashboardPortal } from "./dashboard-portal-provider";

export function CoordinatorFinancial() {
  const { basePath } = useDashboardPortal();
  const recordsHref = `${basePath.replace(/\/$/, "")}/financial-records`;

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 shadow-sm sm:px-6 lg:pl-6">
        <div className="pl-12 lg:pl-0">
          <h1 className="text-base font-bold text-[#062763] sm:text-lg">
            Financial
          </h1>
          <p className="text-xs font-medium text-slate-600 sm:text-sm">
            Financial · SMECC2E coordination
          </p>
        </div>
      </header>

      <main className="flex-1 overflow-auto bg-slate-50 p-4 sm:p-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-sm font-semibold text-slate-800">
            Open{" "}
            <Link
              href={recordsHref}
              className="font-bold text-[#062763] underline-offset-2 hover:underline"
            >
              Financial Records
            </Link>{" "}
            for pre-financing tranches, reports, and audit.
          </p>
        </div>
      </main>
    </div>
  );
}
