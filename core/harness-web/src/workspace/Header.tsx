import { LayoutGrid } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { LanguageButton, ThemeButton } from "../layout/HeaderControls";
import { IconButton } from "../ui/Button";
import { Logo } from "../ui/Logo";
import { ProfileMenu } from "./ProfileMenu";

/** The top row: the apps menu button, the logo, language and theme, and the profile button. */
export function Header({ onOpenApps }: { onOpenApps: () => void }) {
  const { t } = useTranslation();
  return (
    <header className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b-2 border-line bg-card px-3 py-2">
      <div className="flex items-center gap-2">
        <IconButton label={t("nav.apps")} onClick={onOpenApps}>
          <LayoutGrid aria-hidden="true" className="size-[18px]" />
        </IconButton>
        <span className="hidden text-label sm:inline">{t("nav.apps")}</span>
      </div>
      <Link to="/" aria-label={t("app.title")} className="rounded-sm">
        <Logo />
      </Link>
      <div className="flex items-center justify-end gap-2">
        <div className="hidden items-center gap-2 sm:flex">
          <LanguageButton />
          <ThemeButton />
        </div>
        <ProfileMenu />
      </div>
    </header>
  );
}
