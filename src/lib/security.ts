const SAFE_REDIRECT_MAX_LEN = 512;

/**
 * Validates that a post-auth redirect target is strictly a relative path
 * on the same origin, preventing Open Redirect / phishing attacks.
 */
export function getSafeRedirectPath(
  rawPath: string | null | undefined,
  origin: string
): string {
  if (!rawPath) return "/";
  const trimmed = rawPath.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > SAFE_REDIRECT_MAX_LEN ||
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\r\n\0]/.test(trimmed)
  ) {
    return "/";
  }

  try {
    const parsed = new URL(trimmed, origin);
    const base = new URL(origin);
    if (parsed.origin !== base.origin) {
      return "/";
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/";
  }
}

export type VerifiedReceiptMediaType =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "image/heic"
  | "image/heif"
  | "application/pdf";

const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis"]);
const HEIF_BRANDS = new Set(["mif1", "msf1", "heif"]);

/**
 * Detects file media type from real binary magic bytes rather than trusting
 * the client-supplied Content-Type header.
 */
export function detectVerifiedReceiptMediaType(
  bytes: Uint8Array
): VerifiedReceiptMediaType | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  // PDF: "%PDF-"
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return "application/pdf";
  }

  // ISO BMFF (HEIC / HEIF): bytes 4..7 === "ftyp"
  if (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (HEIC_BRANDS.has(brand)) return "image/heic";
    if (HEIF_BRANDS.has(brand)) return "image/heif";
  }

  return null;
}

/**
 * Strips control characters, newlines, and caps length for untrusted strings
 * included in LLM prompts or returned from LLM output.
 */
export function sanitizePromptLabel(value: string, maxLen = 64): string {
  return value
    .replace(/[\u0000-\u001f\u007f<>`]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

/**
 * Sanitizes a filename before passing metadata to external services.
 */
export function sanitizeFilename(rawName: string | null | undefined): string {
  if (!rawName) return "comprobante";
  const base = rawName.split(/[\\/]/).pop() ?? "comprobante";
  const cleaned = base
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/\.{2,}/g, ".")
    .slice(0, 64);
  return cleaned || "comprobante";
}

/**
 * Strips URLs, dangerous URI schemes, and control chars from model-generated
 * text fields to prevent phishing link injection into transaction history.
 */
export function sanitizeAiText(
  value: string | null | undefined,
  maxLen: number
): string {
  if (!value) return "";
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/(?:https?:\/\/|javascript:|data:|vbscript:|ftp:\/\/)\S+/gi, "[enlace bloqueado]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

/**
 * Validates that a YYYY-MM-DD date string is a real calendar date within a
 * sensible range (2000-01-01 to 1 year in the future).
 */
export function isReasonableISODate(dateStr: string | null | undefined): boolean {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  if (y < 2000 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const parsed = new Date(Date.UTC(y, m - 1, d));
  if (
    parsed.getUTCFullYear() !== y ||
    parsed.getUTCMonth() !== m - 1 ||
    parsed.getUTCDate() !== d
  ) {
    return false;
  }
  const maxFutureMs = Date.now() + 366 * 24 * 60 * 60 * 1000;
  return parsed.getTime() <= maxFutureMs;
}

/**
 * Verifies same-origin for state-changing API requests (defense-in-depth CSRF).
 */
export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    // Non-browser clients or same-origin requests without Origin header;
    // still enforce Sec-Fetch-Site if present.
    const fetchSite = request.headers.get("sec-fetch-site");
    if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
      return false;
    }
    return true;
  }

  try {
    const reqUrl = new URL(request.url);
    const originUrl = new URL(origin);
    if (originUrl.origin === reqUrl.origin) return true;

    // Handle reverse proxy / Vercel forwarded host
    const forwardedHost = request.headers.get("x-forwarded-host");
    const host = forwardedHost || request.headers.get("host");
    if (host && originUrl.host === host) return true;

    return false;
  } catch {
    return false;
  }
}

/**
 * Fast in-memory sliding-window rate limiter (first line of defense alongside
 * Postgres-backed rate limiting).
 */
interface Bucket {
  timestamps: number[];
}

const memoryBuckets = new Map<string, Bucket>();
const MAX_BUCKETS = 2000;

export function checkMemoryRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;

  if (memoryBuckets.size > MAX_BUCKETS) {
    for (const [k, b] of memoryBuckets) {
      if (b.timestamps.length === 0 || b.timestamps[b.timestamps.length - 1] < cutoff) {
        memoryBuckets.delete(k);
      }
    }
  }

  const bucket = memoryBuckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    memoryBuckets.set(key, bucket);
    return { allowed: false, retryAfterSec };
  }

  bucket.timestamps.push(now);
  memoryBuckets.set(key, bucket);
  return { allowed: true, retryAfterSec: 0 };
}

export interface PasswordValidationResult {
  valid: boolean;
  minLength: boolean;
  hasLower: boolean;
  hasUpper: boolean;
  hasNumber: boolean;
  message: string | null;
}

export const MIN_SIGNUP_PASSWORD_LENGTH = 10;

export function validateSignupPassword(password: string): PasswordValidationResult {
  const minLength = password.length >= MIN_SIGNUP_PASSWORD_LENGTH;
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const maxLengthOk = password.length <= 128;

  if (!maxLengthOk) {
    return {
      valid: false,
      minLength,
      hasLower,
      hasUpper,
      hasNumber,
      message: "La contraseña no puede superar los 128 caracteres.",
    };
  }
  if (!minLength) {
    return {
      valid: false,
      minLength,
      hasLower,
      hasUpper,
      hasNumber,
      message: `La contraseña debe tener al menos ${MIN_SIGNUP_PASSWORD_LENGTH} caracteres.`,
    };
  }
  if (!hasLower || !hasUpper || !hasNumber) {
    return {
      valid: false,
      minLength,
      hasLower,
      hasUpper,
      hasNumber,
      message:
        "Usá al menos una mayúscula, una minúscula y un número para proteger tu cuenta.",
    };
  }

  return {
    valid: true,
    minLength,
    hasLower,
    hasUpper,
    hasNumber,
    message: null,
  };
}
