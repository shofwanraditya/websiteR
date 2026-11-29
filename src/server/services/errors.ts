import "server-only";

export type ServiceErrorCode = "VALIDATION" | "CONFLICT" | "NOT_FOUND" | "FORBIDDEN" | "RATE_LIMITED";

export type FieldErrors = Partial<Record<string, string[]>>;

/** Kesalahan yang aman ditampilkan ke pengguna. */
export class ServiceError extends Error {
  constructor(
    public readonly code: ServiceErrorCode,
    message: string,
    public readonly fieldErrors: FieldErrors = {},
  ) {
    super(message);
    this.name = "ServiceError";
  }
}

/** Prisma unique violation (P2002) → daftar kolom target. */
export function uniqueViolationTargets(err: unknown): string[] | null {
  if (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code: unknown }).code === "P2002"
  ) {
    const meta = (err as { meta?: Record<string, unknown> }).meta ?? {};
    const target = meta.target;
    if (Array.isArray(target)) return target.map(String);
    if (typeof target === "string") return [target];
    // Driver adapter: info constraint berada di meta.driverAdapterError
    const json = JSON.stringify(meta);
    const found: string[] = [];
    for (const f of ["slug", "order_no", "orderNo", "academic_period"]) {
      if (json.includes(f)) found.push(f);
    }
    return found;
  }
  return null;
}
