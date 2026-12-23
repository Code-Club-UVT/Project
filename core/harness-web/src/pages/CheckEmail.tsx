import { MailCheck, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { useProblemMessage } from "../api/useProblemMessage";
import { useResendConfirmation } from "../auth/useAuth";
import { PublicLayout } from "../layout/PublicLayout";
import { formatCountdown } from "../lib/countdown";
import { useCountdown } from "../lib/useCountdown";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { Card, CardHeader } from "../ui/Card";
import { useToast } from "../ui/Toast";

/** The identity API sends one email per address every two minutes, so resending waits that long. */
const RESEND_WAIT_SECONDS = 120;

/** Shown right after registering: "we sent you an email". */
export function CheckEmail() {
  const { t } = useTranslation();
  const message = useProblemMessage();
  const toast = useToast();
  const location = useLocation();
  const email = (location.state as { email?: string } | null)?.email;
  const resend = useResendConfirmation();
  const { remaining, restart } = useCountdown(RESEND_WAIT_SECONDS);

  const onResend = () => {
    if (!email) return;
    resend.mutate(email, {
      onSuccess: () => {
        toast.show("success", t("checkEmail.resent"));
        restart();
      },
    });
  };

  return (
    <PublicLayout>
      <Card>
        <CardHeader
          icon={MailCheck}
          color="blue"
          center
          title={t("checkEmail.title")}
          subtitle={email ? t("checkEmail.text", { email }) : t("checkEmail.textNoEmail")}
        />
        <div className="flex flex-col gap-3">
          {resend.error && (
            <Banner kind="error" className="rounded-md">
              {message(resend.error)}
            </Banner>
          )}
          {email && (
            <Button
              variant="secondary"
              full
              loading={resend.isPending}
              disabled={remaining > 0}
              onClick={onResend}
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              {remaining > 0
                ? t("checkEmail.resendIn", { time: formatCountdown(remaining) })
                : t("checkEmail.resend")}
            </Button>
          )}
        </div>
        <p className="mt-4 text-center text-small">
          {t("checkEmail.wrong")}{" "}
          <Link
            to="/register"
            className="text-label underline decoration-accent decoration-2 underline-offset-2"
          >
            {t("checkEmail.back")}
          </Link>
        </p>
        <p className="mt-2 text-center text-small text-ink-muted">{t("checkEmail.spam")}</p>
      </Card>
    </PublicLayout>
  );
}
