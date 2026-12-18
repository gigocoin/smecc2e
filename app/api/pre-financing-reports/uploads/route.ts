import { NextResponse } from "next/server";
import { AuthError, requireFinanceOfficerSessionUser } from "@/lib/auth-service";
import { prisma } from "@/lib/prisma";
import { toUserFacingDatabaseError } from "@/lib/prisma-errors";
import {
  createPreFinancingReportId,
  createPreFinancingReportUploadUrl,
  type PreFinancingReportAttachmentKind,
} from "@/lib/pre-financing-report-storage";

const KINDS = new Set<PreFinancingReportAttachmentKind>([
  "financial-report",
  "ledger",
  "supporting-document",
]);

function isExcelFileName(fileName: string): boolean {
  const name = fileName.trim().toLowerCase();
  return (
    name.endsWith(".xls") || name.endsWith(".xlsx") || name.endsWith(".xlsm")
  );
}

function isIssuedReportId(value: string): boolean {
  return /^c[a-f0-9]{24}$/.test(value);
}

export async function POST(request: Request) {
  try {
    const sessionUser = await requireFinanceOfficerSessionUser();
    const body = (await request.json()) as {
      reportId?: string;
      kind?: string;
      fileName?: string;
      contentType?: string;
    };
    const kind = body.kind?.trim() ?? "";
    const fileName = body.fileName?.trim() ?? "";
    if (!KINDS.has(kind as PreFinancingReportAttachmentKind)) {
      return NextResponse.json({ error: "Invalid attachment." }, { status: 400 });
    }
    const attachmentKind = kind as PreFinancingReportAttachmentKind;
    if (attachmentKind === "supporting-document") {
      if (!fileName.toLowerCase().endsWith(".pdf")) {
        return NextResponse.json(
          { error: "Supporting document must be a PDF file." },
          { status: 400 }
        );
      }
    } else if (!isExcelFileName(fileName)) {
      return NextResponse.json(
        { error: "Financial report and ledger must be Excel files." },
        { status: 400 }
      );
    }

    let reportId = body.reportId?.trim() ?? "";
    if (reportId) {
      const existing = await prisma.preFinancingReport.findUnique({
        where: { id: reportId },
        select: { financeOfficer: { select: { publicId: true } } },
      });
      if (existing) {
        if (
          existing.financeOfficer.publicId !== sessionUser.id &&
          sessionUser.role !== "Super Admin"
        ) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
      } else if (!isIssuedReportId(reportId)) {
        return NextResponse.json({ error: "Invalid report." }, { status: 400 });
      }
    } else {
      reportId = createPreFinancingReportId();
    }

    const upload = await createPreFinancingReportUploadUrl({
      reportId,
      kind: attachmentKind,
      fileName,
      contentType: body.contentType,
    });
    return NextResponse.json({ reportId, ...upload });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: err.status === 403 ? "Forbidden" : "Unauthorized" },
        { status: err.status }
      );
    }
    console.error("POST /api/pre-financing-reports/uploads", err);
    const connectionError = toUserFacingDatabaseError(err);
    const message =
      err instanceof Error ? err.message : "Could not start the file upload.";
    return NextResponse.json(
      { error: connectionError ?? message },
      { status: connectionError ? 503 : 400 }
    );
  }
}
