import { CircleCheck, ClockAlert, Lock, LockOpen } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { toProblem } from "../api/problem";
import { useProblemMessage } from "../api/useProblemMessage";
import { useResetPassword } from "../auth/useAuth";
import { PublicLayout } from "../layout/PublicLayout";
import { isValidPassword, PASSWORD_MIN_LENGTH } from "../lib/rules";
import { Banner } from "../ui/Banner";
import { Button, ButtonLink } from "../ui/Button";
import { Card, CardHeader } from "../ui/Card";
import { PasswordField } from "../ui/Field";

/** Opened from the reset email (`?token=`): choose a new password. */
export function ResetPassword() {
  const { t } = useTranslation();
  const message = useProblemMessage();
  const [params] = useSearchParams();
  const token = params.get("token");
  const reset = useResetPassword();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [submitted, setSubmitted] = useState(false);

  // The token is single-use and lasts an hour: a 400 means the link cannot be used any more.
  const expired = !token || (reset.error ? toProblem(reset.error).status === 400 : false);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!token || reset.isPending) return;
    if (!isValidPassword(password) || password !== repeat) return;
    reset.mutate({ token, newPassword: password });
  };

  if (reset.isSuccess) {
    return (
      <PublicLayout>
        <Card>
          <CardHeader
            icon={CircleCheck}
            color="green"
            center
            title={t("reset.doneTitle")}
            subtitle={t("reset.doneText")}
          />
          <ButtonLink to="/login" full>
            {t("reset.login")}
          </ButtonLink>
        </Card>
      </PublicLayout>
    );
  }

  if (expired) {
    return (
      <PublicLayout>
        <Card>
          <CardHeader
            icon={ClockAlert}
            color="red"
            center
            title={t("reset.invalidTitle")}
            subtitle={t("reset.invalidText")}
          />
          <ButtonLink to="/forgot-password" variant="secondary" full>
            {t("reset.newLink")}
          </ButtonLink>
        </Card>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <Card>
        <CardHeader
          icon={LockOpen}
          color="yellow"
          title={t("reset.title")}
          subtitle={t("reset.subtitle")}
        />
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
          {reset.error && (
            <Banner kind="error" className="rounded-md">
              {message(reset.error)}
            </Banner>
          )}
          <PasswordField
            label={t("reset.newPassword")}
            icon={Lock}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            hint={t("register.passwordHint", { count: PASSWORD_MIN_LENGTH })}
            error={
              submitted && !isValidPassword(password)
                ? t("register.passwordShort", { count: PASSWORD_MIN_LENGTH })
                : null
            }
          />
          <PasswordField
            label={t("reset.repeat")}
            icon={Lock}
            value={repeat}
            onChange={(event) => setRepeat(event.target.value)}
            autoComplete="new-password"
            error={submitted && repeat !== password ? t("reset.mismatch") : null}
          />
          <Button type="submit" full loading={reset.isPending} className="mt-2">
            {reset.isPending ? t("reset.saving") : t("reset.submit")}
          </Button>
        </form>
      </Card>
    </PublicLayout>
  );
}
