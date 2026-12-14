export function getErrorCopy(apiError, t) {
  if (!apiError) return null;

  switch (apiError.kind) {
    case "OFFLINE":
      return {
        title: t("errorOfflineTitle"),
        message: t("errorOfflineBody"),
        actionLabel: t("actionRetry"),
        actionType: "RETRY",
      };
    case "TIMEOUT":
      return {
        title: t("errorTimeoutTitle"),
        message: t("errorTimeoutBody"),
        actionLabel: t("actionRetry"),
        actionType: "RETRY",
      };
    case "INVALID_CREDENTIALS":
      return {
        title: null,
        message: t("errorInvalidCredentialsBody"),
        actionLabel: null,
        actionType: null,
      };
    case "EMAIL_ALREADY_EXISTS":
      return {
        title: t("errorEmailExistsTitle"),
        message: t("errorEmailExistsBody"),
        actionLabel: t("actionSignInInstead"),
        actionType: "SIGN_IN",
      };
    case "NOT_FOUND":
      return {
        title: t("errorNotFoundTitle"),
        message: t("errorNotFoundBody"),
        actionLabel: t("actionSyncAccount"),
        actionType: "SYNC_ACCOUNT",
      };
    case "SESSION_EXPIRED":
      return {
        title: t("errorSessionExpiredTitle"),
        message: t("errorSessionExpiredBody"),
        actionLabel: t("actionSignIn"),
        actionType: "SIGN_IN",
      };
    case "VALIDATION":
      return {
        title: t("errorValidationTitle"),
        message: t("errorValidationBody"),
        actionLabel: null,
        actionType: null,
      };
    default:
      return {
        title: t("errorServerTitle"),
        message: t("errorServerBody"),
        actionLabel: t("actionRetry"),
        actionType: "RETRY",
      };
  }
}
