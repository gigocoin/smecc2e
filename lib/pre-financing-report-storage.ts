import {
  GetObjectCommand,
  ListObjectsV2Command,
  PutBucketCorsCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomBytes } from "crypto";
import { access, mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import {
  isProductionWithoutR2Storage,
  r2StorageConfigurationError,
  useR2Storage,
} from "@/lib/application-document-storage";

export type PreFinancingReportAttachmentKind =
  | "financial-report"
  | "ledger"
  | "supporting-document";

type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  endpoint: string;
};

let r2Client: S3Client | null = null;

function r2ConfigFromEnv(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() ?? "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() ?? "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() ?? "";
  const bucket = process.env.R2_BUCKET_NAME?.trim() ?? "";
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    return null;
  }
  const endpoint =
    process.env.R2_ENDPOINT?.trim() ||
    `https://${accountId}.r2.cloudflarestorage.com`;
  return { accountId, accessKeyId, secretAccessKey, bucket, endpoint };
}

function getR2Client(): S3Client {
  const config = r2ConfigFromEnv();
  if (!config) {
    throw new Error(r2StorageConfigurationError());
  }
  if (!r2Client) {
    r2Client = new S3Client({
      region: "auto",
      endpoint: config.endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }
  return r2Client;
}

function bucketName(): string {
  const config = r2ConfigFromEnv();
  if (!config) {
    throw new Error(r2StorageConfigurationError());
  }
  return config.bucket;
}

export function safeFileName(fileName: string): string {
  const base = fileName
    .trim()
    .replace(/[/\\?%*:|"<>]/g, "_")
    .replace(/\s+/g, "_");
  return base || "attachment";
}

export function storedAttachmentName(
  kind: PreFinancingReportAttachmentKind,
  fileName: string
): string {
  return `${kind}-${safeFileName(fileName)}`;
}

export function preFinancingReportObjectKey(
  reportId: string,
  storedName: string
): string {
  return `pre-financing-reports/${reportId}/${storedName}`;
}

function localReportsDir(reportId: string): string {
  return path.join(
    process.cwd(),
    "public",
    "uploads",
    "pre-financing-reports",
    reportId
  );
}

function parseDataUrl(dataUrl: string): { mime: string; buffer: Buffer } {
  const trimmed = dataUrl.trim();
  const commaIndex = trimmed.indexOf(",");
  if (!trimmed.startsWith("data:") || commaIndex < 0) {
    throw new Error("Invalid file data.");
  }
  const header = trimmed.slice(0, commaIndex);
  const data = trimmed.slice(commaIndex + 1);
  const mimeMatch = /^data:([^;,]+)/i.exec(header);
  const mime = mimeMatch?.[1] || "application/octet-stream";
  const isBase64 = /;base64/i.test(header);
  const buffer = isBase64
    ? Buffer.from(data, "base64")
    : Buffer.from(decodeURIComponent(data), "utf8");
  return { mime, buffer };
}

function mimeFromFileName(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".xlsx")) {
    return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  }
  if (lower.endsWith(".xlsm")) {
    return "application/vnd.ms-excel.sheet.macroenabled.12";
  }
  if (lower.endsWith(".xls")) return "application/vnd.ms-excel";
  return "application/octet-stream";
}

export function isStoredAttachmentRef(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.startsWith("/api/pre-financing-reports/") ||
    trimmed.startsWith("/uploads/pre-financing-reports/") ||
    trimmed.startsWith("pre-financing-reports/")
  );
}

export function createPreFinancingReportId(): string {
  return `c${randomBytes(12).toString("hex")}`;
}

export function preFinancingReportFileApiPath(
  reportId: string,
  kind: PreFinancingReportAttachmentKind
): string {
  return `/api/pre-financing-reports/${encodeURIComponent(reportId)}/files/${encodeURIComponent(kind)}`;
}

async function writeAttachmentBuffer(options: {
  reportId: string;
  kind: PreFinancingReportAttachmentKind;
  fileName: string;
  buffer: Buffer;
  contentType: string;
}): Promise<string> {
  if (isProductionWithoutR2Storage()) {
    throw new Error(r2StorageConfigurationError());
  }

  const storedName = storedAttachmentName(options.kind, options.fileName);
  const contentType =
    options.contentType && options.contentType !== "application/octet-stream"
      ? options.contentType
      : mimeFromFileName(options.fileName);

  if (useR2Storage()) {
    const key = preFinancingReportObjectKey(options.reportId, storedName);
    await getR2Client().send(
      new PutObjectCommand({
        Bucket: bucketName(),
        Key: key,
        Body: options.buffer,
        ContentType: contentType,
      })
    );
    return preFinancingReportFileApiPath(options.reportId, options.kind);
  }

  const dir = localReportsDir(options.reportId);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, storedName), options.buffer);
  return preFinancingReportFileApiPath(options.reportId, options.kind);
}

/** Persist attachment to Cloudflare R2 (or local uploads when R2 is unset). */
export async function storePreFinancingReportAttachment(options: {
  reportId: string;
  kind: PreFinancingReportAttachmentKind;
  fileName: string;
  dataUrl: string;
  body?: Buffer;
  contentType?: string;
}): Promise<string> {
  if (options.body) {
    return writeAttachmentBuffer({
      reportId: options.reportId,
      kind: options.kind,
      fileName: options.fileName,
      buffer: options.body,
      contentType: options.contentType || mimeFromFileName(options.fileName),
    });
  }

  const value = options.dataUrl.trim();
  if (!value) throw new Error("Missing attachment data.");
  if (isStoredAttachmentRef(value)) {
    return preFinancingReportFileApiPath(options.reportId, options.kind);
  }
  if (!value.startsWith("data:")) {
    throw new Error("Invalid file data.");
  }

  const { mime, buffer } = parseDataUrl(value);
  return writeAttachmentBuffer({
    reportId: options.reportId,
    kind: options.kind,
    fileName: options.fileName,
    buffer,
    contentType: mime || mimeFromFileName(options.fileName),
  });
}

const UPLOAD_ORIGINS = [
  "https://smecc2e.online",
  "https://www.smecc2e.online",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
];

let uploadCorsReady: Promise<void> | null = null;

function ensureUploadCors(): Promise<void> {
  if (!useR2Storage()) return Promise.resolve();
  if (!uploadCorsReady) {
    const appOrigin = process.env.NEXT_PUBLIC_APP_URL?.trim();
    let configuredOrigin = "";
    if (appOrigin) {
      try {
        configuredOrigin = new URL(appOrigin).origin;
      } catch {
        configuredOrigin = "";
      }
    }
    const origins = [...new Set([...UPLOAD_ORIGINS, configuredOrigin].filter(Boolean))];
    uploadCorsReady = getR2Client()
      .send(
        new PutBucketCorsCommand({
          Bucket: bucketName(),
          CORSConfiguration: {
            CORSRules: [
              {
                AllowedOrigins: origins,
                AllowedMethods: ["PUT", "GET", "HEAD"],
                AllowedHeaders: ["*"],
                ExposeHeaders: ["ETag"],
                MaxAgeSeconds: 3600,
              },
            ],
          },
        })
      )
      .then(() => undefined)
      .catch((err: unknown) => {
        uploadCorsReady = null;
        throw err;
      });
  }
  return uploadCorsReady;
}

/** Browser uploads the file straight to R2, so the app server never receives it. */
export async function createPreFinancingReportUploadUrl(options: {
  reportId: string;
  kind: PreFinancingReportAttachmentKind;
  fileName: string;
  contentType?: string;
}): Promise<{ uploadUrl: string; fileUrl: string; contentType: string }> {
  if (!useR2Storage()) {
    throw new Error(r2StorageConfigurationError());
  }
  try {
    await ensureUploadCors();
  } catch (err) {
    console.error("Could not update R2 upload CORS", err);
  }
  const contentType =
    options.contentType && options.contentType !== "application/octet-stream"
      ? options.contentType
      : mimeFromFileName(options.fileName);
  const key = preFinancingReportObjectKey(
    options.reportId,
    storedAttachmentName(options.kind, options.fileName)
  );
  const uploadUrl = await getSignedUrl(
    getR2Client(),
    new PutObjectCommand({
      Bucket: bucketName(),
      Key: key,
      ContentType: contentType,
    }),
    { expiresIn: 60 * 15 }
  );
  return {
    uploadUrl,
    fileUrl: preFinancingReportFileApiPath(options.reportId, options.kind),
    contentType,
  };
}

async function getR2ObjectBuffer(
  key: string
): Promise<{ buffer: Buffer; contentType?: string } | null> {
  try {
    const result = await getR2Client().send(
      new GetObjectCommand({ Bucket: bucketName(), Key: key })
    );
    if (!result.Body) return null;
    const bytes = await result.Body.transformToByteArray();
    return {
      buffer: Buffer.from(bytes),
      contentType: result.ContentType,
    };
  } catch {
    return null;
  }
}

async function readAttachmentFromR2(options: {
  reportId: string;
  kind: PreFinancingReportAttachmentKind;
  fileName: string;
  contentType: string;
}): Promise<{ buffer: Buffer; contentType: string; fileName: string } | null> {
  const storedName = storedAttachmentName(options.kind, options.fileName);
  const exactKey = preFinancingReportObjectKey(options.reportId, storedName);
  const exact = await getR2ObjectBuffer(exactKey);
  if (exact) {
    return {
      buffer: exact.buffer,
      contentType: exact.contentType || options.contentType,
      fileName: options.fileName,
    };
  }

  try {
    const page = await getR2Client().send(
      new ListObjectsV2Command({
        Bucket: bucketName(),
        Prefix: `pre-financing-reports/${options.reportId}/${options.kind}-`,
        MaxKeys: 5,
      })
    );
    const key = page.Contents?.find(
      (item) => item.Key && !item.Key.endsWith("/")
    )?.Key;
    if (!key) return null;
    const listed = await getR2ObjectBuffer(key);
    if (!listed) return null;
    return {
      buffer: listed.buffer,
      contentType: listed.contentType || options.contentType,
      fileName: options.fileName,
    };
  } catch {
    return null;
  }
}

export async function readPreFinancingReportAttachment(options: {
  reportId: string;
  kind: PreFinancingReportAttachmentKind;
  fileName: string;
  storedRef: string;
}): Promise<{ buffer: Buffer; contentType: string; fileName: string } | null> {
  const storedName = storedAttachmentName(options.kind, options.fileName);
  const contentType = mimeFromFileName(options.fileName);
  const ref = options.storedRef.trim();

  if (useR2Storage()) {
    const fromR2 = await readAttachmentFromR2({
      reportId: options.reportId,
      kind: options.kind,
      fileName: options.fileName,
      contentType,
    });
    if (fromR2) return fromR2;
  }

  if (ref.startsWith("data:")) {
    const parsed = parseDataUrl(ref);
    return {
      buffer: parsed.buffer,
      contentType: parsed.mime || contentType,
      fileName: options.fileName,
    };
  }

  const localPath = path.join(localReportsDir(options.reportId), storedName);
  try {
    await access(localPath);
    const buffer = await readFile(localPath);
    return { buffer, contentType, fileName: options.fileName };
  } catch {
    return null;
  }
}
