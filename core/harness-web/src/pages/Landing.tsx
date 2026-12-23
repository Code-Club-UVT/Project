import { Gamepad2, Globe, Heart, Lightbulb, type LucideIcon, Rocket, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PublicLayout } from "../layout/PublicLayout";
import { ButtonLink } from "../ui/Button";
import { cx } from "../ui/cx";

function Tile({
  icon: Icon,
  className,
  iconClassName = "size-1/2",
}: {
  icon: LucideIcon;
  className: string;
  iconClassName?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "absolute flex items-center justify-center rounded-xl border-2 border-edge shadow-[0_4px_0_var(--edge)]",
        className,
      )}
    >
      <Icon className={iconClassName} />
    </span>
  );
}

/** The page a visitor lands on: what Code Club is, and the way to log in or register. */
export function Landing() {
  const { t } = useTranslation();
  const features = [
    { icon: Heart, key: "free" },
    { icon: Gamepad2, key: "make" },
    { icon: Globe, key: "everyone" },
  ] as const;

  return (
    <PublicLayout withAuthButtons mainClassName="justify-start gap-6 md:gap-10">
      <div className="grid w-full max-w-6xl items-center gap-8 pt-4 md:grid-cols-[1.15fr_1fr] md:pt-10">
        <div className="flex flex-col items-start gap-4">
          <h1 className="text-display">
            {t("landing.headline")}{" "}
            <span className="mt-1 inline-block -rotate-3 rounded-md bg-highlight px-3 text-highlight-ink">
              {t("landing.headlineAccent")}
            </span>
          </h1>
          <p className="max-w-xl text-body">{t("landing.description")}</p>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <ButtonLink to="/register">{t("landing.join")}</ButtonLink>
            <ButtonLink to="/login" variant="secondary">
              {t("landing.login")}
            </ButtonLink>
          </div>
        </div>
        <div className="relative mx-auto h-44 w-full max-w-sm md:h-72 md:max-w-none">
          <Tile
            icon={Rocket}
            className="left-[5%] top-[8%] size-24 -rotate-6 bg-cc-green text-cc-black md:size-32"
          />
          <Tile
            icon={Lightbulb}
            className="left-[48%] top-0 size-16 rotate-6 bg-cc-yellow-light text-cc-black md:size-24"
          />
          <Tile
            icon={Gamepad2}
            className="left-[62%] top-[44%] size-20 -rotate-3 bg-cc-purple text-cc-offwhite md:size-28"
          />
          <Tile
            icon={Globe}
            className="left-[18%] top-[58%] size-16 rotate-6 bg-cc-blue text-cc-black md:size-24"
          />
          <Tile
            icon={Star}
            className="left-[84%] top-[10%] size-10 rotate-12 bg-cc-pink text-cc-black md:size-14"
          />
        </div>
      </div>
      <ul className="grid w-full max-w-6xl gap-3 sm:grid-cols-3">
        {features.map(({ icon: Icon, key }) => (
          <li
            key={key}
            className="flex items-center gap-3 rounded-lg border-2 border-line bg-card p-4 sm:flex-col sm:items-start"
          >
            <Icon aria-hidden="true" className="size-6 shrink-0 text-accent" />
            <div>
              <p className="text-label">{t(`landing.features.${key}.title`)}</p>
              <p className="text-small text-ink-muted">{t(`landing.features.${key}.text`)}</p>
            </div>
          </li>
        ))}
      </ul>
    </PublicLayout>
  );
}
