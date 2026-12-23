import { DoorOpen, Lock, User } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { problemCode, useProblemMessage } from "../api/useProblemMessage";
import { useLogin, useResendConfirmation } from "../auth/useAuth";
import { PublicLayout } from "../layout/PublicLayout";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { Card, CardHeader } from "../ui/Card";
import { Field, PasswordField } from "../ui/Field";

export function Login() {
  const { t } = useTranslation();
  const message = useProblemMessage();
  const login = useLogin();
  const resend = useResendConfirmation();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const trimmed = identifier.trim();
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!trimmed || !password || login.isPending) return;
    login.mutate({ identifier: trimmed, password });
  };

  const notConfirmed = problemCode(login.error) === "Auth.EmailNotConfirmed";
  const canResend = notConfirmed && trimmed.includes("@");

  return (
    <PublicLayout>
      <Card>
        <CardHeader
          icon={DoorOpen}
          color="green"
          title={t("login.title")}
          subtitle={t("login.subtitle")}
        />
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
          {login.error && (
            <Banner kind="error" className="rounded-md">
              {message(login.error)}
            </Banner>
          )}
          {notConfirmed && (
            <div className="text-small text-ink-muted">
              {resend.isSuccess ? (
                <p role="status">{t("login.resent")}</p>
              ) : canResend ? (
                <Button
                  variant="secondary"
                  loading={resend.isPending}
                  onClick={() => resend.mutate(trimmed)}
                >
                  {t("login.resend")}
                </Button>
              ) : (
                <p>{t("login.resendNeedsEmail")}</p>
              )}
              {resend.error && <p className="mt-1 text-danger">{message(resend.error)}</p>}
            </div>
          )}
          <Field
            label={t("login.identifier")}
            icon={User}
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            error={submitted && !trimmed ? t("login.identifierRequired") : null}
          />
          <PasswordField
            label={t("login.password")}
            icon={Lock}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            error={submitted && !password ? t("login.passwordRequired") : null}
          />
          <Link
            to="/forgot-password"
            className="self-end text-label underline decoration-accent decoration-2 underline-offset-2"
          >
            {t("login.forgot")}
          </Link>
          <Button type="submit" full loading={login.isPending}>
            {login.isPending ? t("login.submitting") : t("login.submit")}
          </Button>
        </form>
        <p className="mt-4 text-center text-small">
          {t("login.newHere")}{" "}
          <Link
            to="/register"
            className="text-label underline decoration-accent decoration-2 underline-offset-2"
          >
            {t("login.create")}
          </Link>
        </p>
      </Card>
    </PublicLayout>
  );
}
