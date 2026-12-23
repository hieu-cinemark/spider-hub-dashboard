import { ApiError } from "./api";
import type { TranslationKey } from "@/i18n/translations";

// cinemark-api's error.code -> a translated key. Closed set matching the
// AppError subclasses in app/core/errors.py; unmapped/missing codes (e.g. a
// network failure that never reached the server) fall through to the
// generic requestFailed/requestFailedStatus in translateApiError below.
const ERROR_CODE_KEYS: Record<string, TranslationKey> = {
  not_found: "errorNotFound",
  unauthorized: "errorUnauthorized",
  forbidden: "errorForbidden",
  no_saved_session: "errorNoSavedSession",
  conflict: "errorConflict",
  upstream_error: "couldNotReachApi",
  internal_error: "errorInternal",
};


// Lỗi cụ thể (error_code) mà người vận hành cần đọc chi tiết để sửa; {detail} là câu tiếng Anh của API (chỉ có id proxy / tên khoá).
const SPECIFIC_ERROR_KEYS: Record<string, TranslationKey> = {
  proxy_in_use_by_settings: "errorProxyInUseBySettings",
  proxy_settings_public_proxy_invalid: "errorProxySettingsPublicInvalid",
};

const COOKIE_PROBLEM_KEYS: Record<string, TranslationKey> = {
  missing_c_user: "cookieProblemMissingCUser",
  missing_xs: "cookieProblemMissingXs",
  missing_datr: "cookieProblemMissingDatr",
  c_user_not_numeric: "cookieProblemCUserNotNumeric",
  c_user_mismatch: "cookieProblemCUserMismatch",
  xs_too_old: "cookieProblemXsTooOld",
  missing_user_agent: "cookieProblemMissingUa",
  user_agent_impossible_chrome_build: "cookieProblemImpossibleChrome",
  cookie_unreadable: "cookieProblemUnreadable",
};

export function translateApiError(err: unknown, t: (key: TranslationKey, vars?: Record<string, string | number>) => string): string {
  if (err instanceof ApiError) {
    // These carry a reason the operator must read to fix it, not just "request failed".
    if (err.code === "cookie_refused") {
      const problems = err.message.split(",").map((code) => {
        const problem = COOKIE_PROBLEM_KEYS[code];
        return problem ? t(problem) : code;
      });
      return t("errorCookieRefused", { problems: problems.join("; ") });
    }
    const specific = err.errorCode ? SPECIFIC_ERROR_KEYS[err.errorCode] : undefined;
    if (specific) return t(specific, { detail: err.message });
    const key = err.code ? ERROR_CODE_KEYS[err.code] : undefined;
    if (key) return t(key);
    return t("requestFailedStatus", { status: err.status });
  }
  return t("requestFailed");
}
