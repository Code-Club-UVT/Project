import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "./cx";
import { type BubbleColor, IconBubble } from "./IconBubble";

/** The raised white card that holds a form or a message on the public pages. */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={cx(
        "w-full max-w-sm rounded-xl border-2 border-edge bg-card p-5 shadow-hard-lg sm:p-6",
        className,
      )}
    >
      {children}
    </section>
  );
}

/** The top of a card: a coloured icon, a headline and one line under it. */
export function CardHeader({
  icon,
  color,
  title,
  subtitle,
  center = false,
}: {
  icon: LucideIcon;
  color: BubbleColor;
  title: string;
  subtitle?: string;
  center?: boolean;
}) {
  return (
    <header className={cx("mb-4 flex flex-col gap-1", center && "items-center text-center")}>
      <IconBubble icon={icon} color={color} size="l" />
      <h1 className="mt-2 text-h1">{title}</h1>
      {subtitle && <p className="text-body text-ink-muted">{subtitle}</p>}
    </header>
  );
}
