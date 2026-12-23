import { useTranslation } from "react-i18next";
import { Logo } from "../ui/Logo";
import { Spinner } from "../ui/Spinner";

/** Shown while the app finds out whether the visitor is logged in (a moment on every page load). */
export function SplashScreen() {
  const { t } = useTranslation();
  return (
    <div role="status" className="flex min-h-dvh flex-col items-center justify-center gap-4">
      <Logo className="scale-125" />
      <Spinner className="size-7" />
      <span className="sr-only">{t("common.loading")}</span>
    </div>
  );
}
