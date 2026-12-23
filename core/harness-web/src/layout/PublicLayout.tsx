import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ButtonLink } from "../ui/Button";
import { cx } from "../ui/cx";
import { Logo } from "../ui/Logo";
import { LanguageButton, ThemeButton } from "./HeaderControls";

/**
 * The frame of every page a visitor can see before logging in: the logo, the language and theme buttons (and, on the
 * landing page, the login and register buttons), and the content.
 */
export function PublicLayout({
  children,
  withAuthButtons = false,
  mainClassName,
}: {
  children: ReactNode;
  withAuthButtons?: boolean;
  mainClassName?: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center gap-2 px-4 py-3">
        <Link to="/" aria-label={t("app.title")} className="rounded-sm">
          <Logo />
        </Link>
        <span className="flex-1" />
        <LanguageButton />
        <ThemeButton />
        {withAuthButtons && (
          <>
            <ButtonLink to="/login" variant="secondary" className="hidden sm:inline-flex">
              {t("landing.login")}
            </ButtonLink>
            <ButtonLink to="/register" className="hidden sm:inline-flex">
              {t("landing.register")}
            </ButtonLink>
          </>
        )}
      </header>
      <main
        className={cx("flex flex-1 flex-col items-center justify-center px-4 pb-12", mainClassName)}
      >
        {children}
      </main>
    </div>
  );
}
