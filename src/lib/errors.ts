// Ein Fehler mit Code und HTTP-Status, wie in docs/architecture.md (API-Design) festgelegt.
export type ErrorCode =
  | "VALIDATION_ERROR"
  | "INVALID_TOKEN"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INSUFFICIENT_BALANCE"
  | "EMAIL_TAKEN"
  | "INVALID_STATUS"
  | "NOT_APPROVED"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "RATE_LIMITED";

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  INVALID_TOKEN: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INSUFFICIENT_BALANCE: 409,
  EMAIL_TAKEN: 409,
  INVALID_STATUS: 409,
  NOT_APPROVED: 409,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
};

export class AppError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.status = STATUS[code];
  }
}
