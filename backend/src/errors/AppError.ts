// What the frontend should do about an authentication error.
export type ErrorAction = "refresh" | "login";

export type ErrorCode =
  | "VALIDATION_FAILED"
  | "BAD_REQUEST"
  | "INVALID_CREDENTIALS"
  | "EMAIL_TAKEN"
  | "ACCESS_TOKEN_MISSING"
  | "ACCESS_TOKEN_EXPIRED"
  | "ACCESS_TOKEN_INVALID"
  | "REFRESH_TOKEN_INVALID"
  | "SESSION_ENDED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "ACCOUNT_DISABLED"
  | "OWN_ACCOUNT"
  | "OWN_EMAIL"
  | "ALREADY_ADDED"
  | "HAS_ACCOUNT"
  | "WRONG_PASSWORD"
  | "LINK_INVALID"
  | "EMAIL_NOT_VERIFIED"
  | "ALREADY_MEMBER"
  | "LAST_OWNER"
  | "RATE_LIMITED"
  | "INTERNAL";

export default class AppError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly action: ErrorAction | undefined;

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    action?: ErrorAction,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.action = action;
  }
}
