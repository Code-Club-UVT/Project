import { Globe, Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Language } from "../i18n";
import { useTheme } from "../theme/ThemeProvider";
import { IconButton } from "../ui/Button";

/** Switches between English and Romanian. It shows the language in use. */
export function LanguageButton() {
  const { t, i18n } = useTranslation();
  const current = (i18n.resolvedLanguage ?? "en") as Language;
  const next: Language = current === "en" ? "ro" : "en";
  const label = t("language.switchTo", { language: t(`language.${next}`) });
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => void i18n.changeLanguage(next)}
      className="inline-flex items-center gap-1.5 rounded-full border-2 border-line bg-card px-3 py-2 text-small text-ink hover:border-ink-muted"
    >
      <Globe aria-hidden="true" className="size-4" />
      {current.toUpperCase()}
    </button>
  );
}

/** Switches between the light and the dark theme. */
export function ThemeButton() {
  const { t } = useTranslation();
  const { resolved, toggle } = useTheme();
  const Icon = resolved === "dark" ? Sun : Moon;
  return (
    <IconButton
      label={resolved === "dark" ? t("theme.toLight") : t("theme.toDark")}
      onClick={toggle}
    >
      <Icon aria-hidden="true" className="size-[18px]" />
    </IconButton>
  );
}
