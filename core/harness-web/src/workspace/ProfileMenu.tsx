import { ChevronDown, CircleUser, Globe, LogOut, Moon, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useLogout } from "../auth/useAuth";
import { useSession } from "../auth/useSession";
import type { Language } from "../i18n";
import { useTheme } from "../theme/ThemeProvider";
import { Avatar } from "../ui/Avatar";
import { cx } from "../ui/cx";

const item =
  "flex w-full items-center gap-2.5 rounded-md px-2 py-2.5 text-left text-body text-ink hover:bg-bg";

/** The avatar button in the header and its menu: profile, language and theme (on small screens), log out. */
export function ProfileMenu() {
  const { t, i18n } = useTranslation();
  const { session } = useSession();
  const { resolved, toggle } = useTheme();
  const logout = useLogout();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const user = session?.user;
  if (!user) return null;
  const current = (i18n.resolvedLanguage ?? "en") as Language;
  const next: Language = current === "en" ? "ro" : "en";

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("profile.menu")}
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-full border-2 border-line bg-card p-0.5 text-label hover:border-ink-muted sm:pr-2.5"
      >
        <Avatar name={user.username} size="s" />
        <span className="hidden max-w-28 truncate sm:inline">{user.username}</span>
        <ChevronDown aria-hidden="true" className="hidden size-3.5 text-ink-muted sm:block" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-2 w-[min(17.5rem,calc(100vw-1.5rem))] rounded-lg border-2 border-edge bg-card p-3 shadow-hard-lg"
        >
          <div className="flex items-center gap-2.5 border-b-2 border-line px-1 pb-3">
            <Avatar name={user.username} size="l" />
            <div className="min-w-0">
              <p className="truncate text-label">{user.username}</p>
              <p className="truncate text-small text-ink-muted">{user.email}</p>
            </div>
          </div>
          <div className="pt-1.5">
            {/* The profile will be its own frontend, opened as a tab. Until then the button has no action. */}
            <button type="button" role="menuitem" className={item} onClick={() => setOpen(false)}>
              <CircleUser aria-hidden="true" className="size-[18px]" />
              {t("profile.myProfile")}
            </button>
            <div className="sm:hidden">
              <button
                type="button"
                role="menuitem"
                className={cx(item, "justify-between")}
                onClick={() => void i18n.changeLanguage(next)}
              >
                <span className="flex items-center gap-2.5">
                  <Globe aria-hidden="true" className="size-[18px]" />
                  {t("language.label")}
                </span>
                <span className="text-small text-ink-muted">{t(`language.${current}`)}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className={cx(item, "justify-between")}
                onClick={toggle}
              >
                <span className="flex items-center gap-2.5">
                  {resolved === "dark" ? (
                    <Moon aria-hidden="true" className="size-[18px]" />
                  ) : (
                    <Sun aria-hidden="true" className="size-[18px]" />
                  )}
                  {t("theme.label")}
                </span>
                <span className="text-small text-ink-muted">{t(`theme.${resolved}`)}</span>
              </button>
            </div>
            <div className="my-1.5 h-0.5 bg-line" />
            <button
              type="button"
              role="menuitem"
              disabled={logout.isPending}
              className={cx(item, "text-label text-danger")}
              onClick={() => {
                setOpen(false);
                // Go home first: once the session is gone, a deep link would send the user to the login page.
                navigate("/");
                logout.mutate();
              }}
            >
              <LogOut aria-hidden="true" className="size-[18px]" />
              {t("profile.logout")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
