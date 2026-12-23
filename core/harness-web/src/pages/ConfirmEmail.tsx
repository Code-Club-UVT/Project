import { CircleCheck, ClockAlert, WifiOff } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { toProblem } from "../api/problem";
import { useConfirmEmail } from "../auth/useAuth";
import { PublicLayout } from "../layout/PublicLayout";
import { Button, ButtonLink } from "../ui/Button";
import { Card, CardHeader } from "../ui/Card";
import { IconBubble } from "../ui/IconBubble";
import { Skeleton } from "../ui/Skeleton";
import { Spinner } from "../ui/Spinner";

/** Opened from the activation email (`?token=`): confirms the address as soon as the page opens. */
export function ConfirmEmail() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get("token");
  const confirm = useConfirmEmail();
  // The token works once: React's double start in development must not send it twice.
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    confirm.mutate(token);
  }, [token, confirm.mutate]);

  if (confirm.isSuccess) {
    return (
      <PublicLayout>
        <Card>
          <CardHeader
            icon={CircleCheck}
            color="green"
            center
            title={t("confirm.doneTitle")}
            subtitle={t("confirm.doneText")}
          />
          <ButtonLink to="/login" full>
            {t("confirm.login")}
          </ButtonLink>
        </Card>
      </PublicLayout>
    );
  }

  if (confirm.isError && toProblem(confirm.error).code === "Network") {
    return (
      <PublicLayout>
        <Card>
          <CardHeader
            icon={WifiOff}
            color="orange"
            center
            title={t("confirm.networkTitle")}
            subtitle={t("errors.Network")}
          />
          <Button full variant="secondary" onClick={() => token && confirm.mutate(token)}>
            {t("common.retry")}
          </Button>
        </Card>
      </PublicLayout>
    );
  }

  if (!token || confirm.isError) {
    return (
      <PublicLayout>
        <Card>
          <CardHeader
            icon={ClockAlert}
            color="red"
            center
            title={t("confirm.badTitle")}
            subtitle={t("confirm.badText")}
          />
          <ButtonLink to="/login" variant="secondary" full>
            {t("confirm.toLogin")}
          </ButtonLink>
        </Card>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <Card>
        <div role="status" className="flex flex-col items-center gap-1 text-center">
          <IconBubble color="yellow" size="l">
            <Spinner className="size-6 text-cc-black" />
          </IconBubble>
          <h1 className="mt-2 text-h1">{t("confirm.loadingTitle")}</h1>
          <p className="mb-4 text-body text-ink-muted">{t("confirm.loadingText")}</p>
          <Skeleton className="h-5 w-32 rounded-full" />
        </div>
      </Card>
    </PublicLayout>
  );
}
