import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { cx } from "./cx";
import { Spinner } from "./Spinner";

export type ButtonVariant = "primary" | "secondary" | "danger";

const base =
  "inline-flex select-none items-center justify-center gap-1.5 rounded-md border-2 border-edge px-4 py-2.5 text-label shadow-hard transition-[transform,box-shadow] duration-100 hover:-translate-y-0.5 hover:shadow-hard-lg active:translate-y-0.5 active:shadow-hard-sm motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:translate-y-0";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-accent text-on-accent",
  secondary: "bg-card text-ink",
  danger: "bg-danger text-on-danger",
};

/** The class names of a button, so links can look like buttons too. */
export function buttonClasses(variant: ButtonVariant = "primary", full = false, loading = false) {
  return cx(
    base,
    variants[variant],
    full && "w-full",
    loading
      ? "disabled:cursor-progress"
      : "disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none",
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  full?: boolean;
  /** Shows a spinner and ignores clicks. Keep the label short: "Logging in". */
  loading?: boolean;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  full = false,
  loading = false,
  disabled,
  type = "button",
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(buttonClasses(variant, full, loading), className)}
      {...props}
    >
      {loading && <Spinner className="size-4 text-current" />}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  full = false,
  className,
  ...props
}: LinkProps & { variant?: ButtonVariant; full?: boolean }) {
  return <Link className={cx(buttonClasses(variant, full), className)} {...props} />;
}

/** A square button with just an icon. `label` is read out by screen readers. */
export function IconButton({
  label,
  children,
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; ref?: Ref<HTMLButtonElement> }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        "inline-flex size-10 shrink-0 items-center justify-center rounded-md border-2 border-edge bg-card text-ink shadow-hard transition-[transform,box-shadow] duration-100 hover:-translate-y-0.5 hover:shadow-hard-lg active:translate-y-0.5 active:shadow-hard-sm motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:translate-y-0",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
