import { CircleAlert, Eye, EyeOff, type LucideIcon } from "lucide-react";
import { forwardRef, type InputHTMLAttributes, type ReactNode, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "./cx";

export interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "className"> {
  label: string;
  icon?: LucideIcon;
  /** Shown under the field in red. Say what happened, then what to do. */
  error?: string | null;
  hint?: string;
  /** Something at the end of the box, such as the show-password button. */
  trailing?: ReactNode;
  className?: string;
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, icon: Icon, error, hint, trailing, className, id, ...props },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1 block text-small text-ink">
        {label}
      </label>
      <div
        className={cx(
          "flex items-center gap-2 rounded-md border-2 bg-bg px-3 py-2 transition-colors",
          error ? "border-danger" : "border-line focus-within:border-accent",
        )}
      >
        {Icon && <Icon aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />}
        <input
          id={inputId}
          ref={ref}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? messageId : undefined}
          className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-ink-muted"
          {...props}
        />
        {trailing}
      </div>
      {error ? (
        <p
          id={messageId}
          role="alert"
          className="mt-1 flex items-start gap-1.5 text-small text-danger"
        >
          <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="mt-1 text-small text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

/** A password field with a button that shows or hides what was typed. */
export const PasswordField = forwardRef<HTMLInputElement, Omit<FieldProps, "type" | "trailing">>(
  function PasswordField(props, ref) {
    const { t } = useTranslation();
    const [visible, setVisible] = useState(false);
    const label = visible ? t("field.hidePassword") : t("field.showPassword");
    return (
      <Field
        ref={ref}
        type={visible ? "text" : "password"}
        trailing={
          <button
            type="button"
            aria-label={label}
            title={label}
            aria-pressed={visible}
            onClick={() => setVisible((current) => !current)}
            className="-mr-1 rounded-sm p-1 text-ink-muted hover:text-ink"
          >
            {visible ? (
              <EyeOff aria-hidden="true" className="size-4" />
            ) : (
              <Eye aria-hidden="true" className="size-4" />
            )}
          </button>
        }
        {...props}
      />
    );
  },
);
