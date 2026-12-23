import { CircleAlert, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "./cx";

/** A full-width message in the page: yellow for "something is off", red for an error. */
export function Banner({
  kind = "notice",
  children,
  action,
  onAction,
  className,
}: {
  kind?: "notice" | "error" | "offline";
  children: ReactNode;
  /** The label of an action link at the end, such as "Try again". */
  action?: string;
  onAction?: () => void;
  className?: string;
}) {
  const Icon = kind === "offline" ? WifiOff : CircleAlert;
  return (
    <div
      role="alert"
      className={cx(
        "flex items-center gap-2.5 border-2 border-edge px-4 py-2.5 text-small",
        kind === "error" ? "bg-danger text-on-danger" : "bg-notice text-notice-ink",
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-[18px] shrink-0" />
      <span className="min-w-0 flex-1">{children}</span>
      {action && (
        <button type="button" onClick={onAction} className="shrink-0 text-label underline">
          {action}
        </button>
      )}
    </div>
  );
}
