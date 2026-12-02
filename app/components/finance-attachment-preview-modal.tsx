"use client";

import { useEffect, useState } from "react";
import {
  createPdfObjectUrl,
  downloadPdfAttachment,
  isExcelFileName,
  isPdfFileName,
  loadExcelPreviewFromDataUrl,
  type ExcelPreviewSheet,
} from "@/lib/pre-financing-reports";

export type FinancePreviewAttachment = {
  label: string;
  fileName: string;
  dataUrl: string;
};

type Props = {
  attachment: FinancePreviewAttachment;
  onClose: () => void;
};

export function FinanceAttachmentPreviewModal({
  attachment,
  onClose,
}: Props) {
  const isPdf = isPdfFileName(attachment.fileName);
  const isExcel = isExcelFileName(attachment.fileName);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [excelSheets, setExcelSheets] = useState<ExcelPreviewSheet[]>([]);
  const [activeSheet, setActiveSheet] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let createdUrl: string | null = null;

    void (async () => {
      setLoading(true);
      setError(null);
      setObjectUrl(null);
      setExcelSheets([]);
      setActiveSheet(0);

      try {
        if (isPdf) {
          const url = await createPdfObjectUrl(attachment.dataUrl);
          if (!url) {
            throw new Error("Could not load this PDF for preview.");
          }
          createdUrl = url;
          if (!cancelled) setObjectUrl(url);
          return;
        }

        if (isExcel) {
          const sheets = await loadExcelPreviewFromDataUrl(attachment.dataUrl);
          if (!cancelled) {
            setExcelSheets(sheets);
            setActiveSheet(0);
          }
          return;
        }

        throw new Error("Preview is not available for this file type.");
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load this file for preview."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [attachment.dataUrl, isExcel, isPdf]);

  const sheet = excelSheets[activeSheet] ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="attachment-preview-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h2
              id="attachment-preview-title"
              className="text-base font-bold text-[#062763]"
            >
              {attachment.label}
            </h2>
            <p
              className="mt-1 truncate text-xs font-semibold text-slate-600"
              title={attachment.fileName}
            >
              {attachment.fileName || "document"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void (async () => {
                  const ok = await downloadPdfAttachment(
                    attachment.dataUrl,
                    attachment.fileName || "document"
                  );
                  if (!ok) {
                    window.alert("Could not download this file.");
                  }
                })();
              }}
              className="rounded-lg bg-[#062763] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#062763]/90"
            >
              Download
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border-2 border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
            >
              Close
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 bg-slate-100 p-3 sm:p-4">
          {loading ? (
            <div className="flex h-[70vh] items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-600">
              Loading preview…
            </div>
          ) : error ? (
            <div className="flex h-[70vh] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-4 text-center">
              <p className="text-sm font-semibold text-slate-800">{error}</p>
              <p className="text-xs font-medium text-slate-600">
                You can still download the file using the Download button.
              </p>
            </div>
          ) : isPdf && objectUrl ? (
            <iframe
              title={attachment.fileName || attachment.label}
              src={objectUrl}
              className="h-[70vh] w-full rounded-lg border border-slate-200 bg-white"
            />
          ) : isExcel && sheet ? (
            <div className="flex h-[70vh] flex-col overflow-hidden rounded-lg border border-slate-200 bg-white">
              {excelSheets.length > 1 ? (
                <div className="flex shrink-0 gap-2 overflow-x-auto border-b border-slate-200 px-3 py-2">
                  {excelSheets.map((item, index) => {
                    const active = index === activeSheet;
                    return (
                      <button
                        key={`${item.name}-${index}`}
                        type="button"
                        onClick={() => setActiveSheet(index)}
                        className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? "bg-[#062763] text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        {item.name}
                      </button>
                    );
                  })}
                </div>
              ) : null}
              <div className="min-h-0 flex-1 overflow-auto p-3">
                {sheet.rows.length === 0 ? (
                  <p className="text-sm font-medium text-slate-600">
                    This sheet is empty.
                  </p>
                ) : (
                  <table className="min-w-full border-collapse text-left text-xs">
                    <tbody>
                      {sheet.rows.map((row, rowIndex) => (
                        <tr
                          key={`row-${rowIndex}`}
                          className={
                            rowIndex === 0
                              ? "bg-[#e8f0ff] font-bold text-[#062763]"
                              : "text-slate-800"
                          }
                        >
                          {row.map((cell, cellIndex) => (
                            <td
                              key={`cell-${rowIndex}-${cellIndex}`}
                              className="whitespace-nowrap border border-slate-200 px-2 py-1.5"
                            >
                              {cell || "\u00A0"}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          ) : (
            <div className="flex h-[70vh] items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white px-4 text-center text-sm font-semibold text-slate-700">
              Could not load this file for preview.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
