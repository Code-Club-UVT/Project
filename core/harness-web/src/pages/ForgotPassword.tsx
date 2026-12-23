import { KeyRound, Mail, MailCheck } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useProblemMessage } from "../api/useProblemMessage";
import { useForgotPassword } from "../auth/useAuth";
import { PublicLayout } from "../layout/PublicLayout";
import { isPlausibleEmail } from "../lib/rules";
import { Banner } from "../ui/Banner";
import { Button, ButtonLink } from "../ui/Button";
import { Card, CardHeader } from "../ui/Card";
import { Field } from "../ui/Field";

/** Where the reset email starts. The answer is the same whether or not the address has an account. */
export function ForgotPassword() {
  const { t } = useTranslation();
  const message = useProblemMessage();
  const forgot = useForgotPassword();
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const trimmed = email.trim();
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!isPlausibleEmail(trimmed) || forgot.isPending) return;
    forgot.mutate(trimmed);
  };

  if (forgot.isSuccess) {
    return (
      <PublicLayout>
        <Card>
          <CardHeader
            icon={MailCheck}
            color="blue"
            center
            title={t("forgot.doneTitle")}
            subtitle={t("forgot.doneText")}
          />
          <ButtonLink to="/login" variant="secondary" full>
            {t("forgot.back")}
          </ButtonLink>
        </Card>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <Card>
        <CardHeader
          icon={KeyRound}
          color="pink"
          title={t("forgot.title")}
          subtitle={t("forgot.subtitle")}
        />
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
          {forgot.error && (
            <Banner kind="error" className="rounded-md">
              {message(forgot.error)}
            </Banner>
          )}
          <Field
            label={t("forgot.email")}
            icon={Mail}
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            error={submitted && !isPlausibleEmail(trimmed) ? t("register.emailInvalid") : null}
          />
          <Button type="submit" full loading={forgot.isPending}>
            {forgot.isPending ? t("forgot.submitting") : t("forgot.submit")}
          </Button>
        </form>
        <p className="mt-4 text-center text-small">
          <Link
            to="/login"
            className="text-label underline decoration-accent decoration-2 underline-offset-2"
          >
            {t("forgot.back")}
          </Link>
        </p>
      </Card>
    </PublicLayout>
  );
}
