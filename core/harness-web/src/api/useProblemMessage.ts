import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { toProblem } from "./problem";

/**
 * Turns an API error into a sentence for the user: the text for the backend's error code, else the one for the HTTP
 * status, else a generic one. The server's own wording is never shown.
 */
export function useProblemMessage() {
  const { t, i18n } = useTranslation();
  return useCallback(
    (error: unknown): string | null => {
      if (!error) return null;
      const problem = toProblem(error);
      const key = [`errors.${problem.code}`, `errors.Http.${problem.status}`].find((k) =>
        i18n.exists(k),
      );
      return key ? t(key) : t("errors.Unknown");
    },
    [t, i18n],
  );
}

/** The backend's error code of a failed call ("Auth.EmailTaken", ...), or null. */
export const problemCode = (error: unknown): string | null =>
  error ? toProblem(error).code : null;
