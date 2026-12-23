import { Mail, Rocket, User } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { problemCode, useProblemMessage } from "../api/useProblemMessage";
import { useRegister } from "../auth/useAuth";
import { PublicLayout } from "../layout/PublicLayout";
import {
  isPlausibleEmail,
  isValidPassword,
  isValidUsername,
  PASSWORD_MIN_LENGTH,
} from "../lib/rules";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { Card, CardHeader } from "../ui/Card";
import { Field, PasswordField } from "../ui/Field";

export function Register() {
  const { t } = useTranslation();
  const message = useProblemMessage();
  const navigate = useNavigate();
  const register = useRegister();
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    firstName: "",
    lastName: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const set = (name: keyof typeof form) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [name]: event.target.value }));

  const username = form.username.trim();
  const email = form.email.trim();
  const code = problemCode(register.error);
  const errors = {
    username:
      code === "Auth.UsernameTaken"
        ? t("errors.Auth.UsernameTaken")
        : submitted && !isValidUsername(username)
          ? t("register.usernameInvalid")
          : null,
    email:
      code === "Auth.EmailTaken"
        ? t("errors.Auth.EmailTaken")
        : submitted && !isPlausibleEmail(email)
          ? t("register.emailInvalid")
          : null,
    password:
      submitted && !isValidPassword(form.password)
        ? t("register.passwordShort", { count: PASSWORD_MIN_LENGTH })
        : null,
  };
  const fieldCode = code === "Auth.UsernameTaken" || code === "Auth.EmailTaken";

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (register.isPending) return;
    if (!isValidUsername(username) || !isPlausibleEmail(email) || !isValidPassword(form.password))
      return;
    register.mutate(
      {
        username,
        email,
        password: form.password,
        firstName: form.firstName.trim() || undefined,
        lastName: form.lastName.trim() || undefined,
      },
      { onSuccess: () => navigate("/register/check-email", { state: { email } }) },
    );
  };

  return (
    <PublicLayout>
      <Card>
        <CardHeader
          icon={Rocket}
          color="yellow"
          title={t("register.title")}
          subtitle={t("register.subtitle")}
        />
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
          {register.error && !fieldCode && (
            <Banner kind="error" className="rounded-md">
              {message(register.error)}
            </Banner>
          )}
          <Field
            label={t("register.username")}
            icon={User}
            value={form.username}
            onChange={set("username")}
            autoComplete="username"
            autoCapitalize="none"
            maxLength={50}
            hint={t("register.usernameHint")}
            error={errors.username}
          />
          <Field
            label={t("register.email")}
            icon={Mail}
            type="email"
            value={form.email}
            onChange={set("email")}
            autoComplete="email"
            error={errors.email}
          />
          <PasswordField
            label={t("register.password")}
            value={form.password}
            onChange={set("password")}
            autoComplete="new-password"
            hint={t("register.passwordHint", { count: PASSWORD_MIN_LENGTH })}
            error={errors.password}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={t("register.firstName")}
              value={form.firstName}
              onChange={set("firstName")}
              autoComplete="given-name"
            />
            <Field
              label={t("register.lastName")}
              value={form.lastName}
              onChange={set("lastName")}
              autoComplete="family-name"
            />
          </div>
          <Button type="submit" full loading={register.isPending} className="mt-2">
            {register.isPending ? t("register.submitting") : t("register.submit")}
          </Button>
        </form>
        <p className="mt-4 text-center text-small">
          {t("register.haveAccount")}{" "}
          <Link
            to="/login"
            className="text-label underline decoration-accent decoration-2 underline-offset-2"
          >
            {t("register.login")}
          </Link>
        </p>
      </Card>
    </PublicLayout>
  );
}
