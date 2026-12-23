import { Rocket } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSession } from "../auth/useSession";
import { IconBubble } from "../ui/IconBubble";

/** The Home tab, for now just a welcome. */
export function HomeTab() {
  const { t } = useTranslation();
  const { session } = useSession();
  return (
    <div className="p-4 sm:p-8">
      <section className="flex max-w-xl items-center gap-4 rounded-xl border-2 border-line bg-card p-4 sm:p-6">
        <IconBubble icon={Rocket} color="green" size="l" />
        <div className="min-w-0">
          <h1 className="text-h1">
            {t("workspace.welcome", { name: session?.user.username ?? "" })}
          </h1>
          <p className="text-body text-ink-muted">{t("workspace.welcomeText")}</p>
        </div>
      </section>
    </div>
  );
}
