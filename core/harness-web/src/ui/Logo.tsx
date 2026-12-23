import { useTranslation } from "react-i18next";
import { cx } from "./cx";

/**
 * PLACEHOLDER. The brand does not allow redrawing the Code Club logo: replace this with the official logo files (green on
 * light backgrounds, white on dark ones) when they are added to the project. Only this file needs to change.
 */
export function Logo({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <span
      role="img"
      aria-label={t("app.title")}
      className={cx("inline-flex items-end gap-1.5 whitespace-nowrap", className)}
    >
      <span aria-hidden="true" className="text-h2 text-accent">
        {"{code club}"}
      </span>
      <span aria-hidden="true" className="pb-px text-small text-ink">
        UVT
      </span>
    </span>
  );
}
