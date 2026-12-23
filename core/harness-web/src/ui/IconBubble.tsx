import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "./cx";

export type BubbleColor = "green" | "yellow" | "blue" | "pink" | "orange" | "purple" | "red";
export type BubbleSize = "s" | "m" | "l";

const colors: Record<BubbleColor, string> = {
  green: "bg-cc-green text-cc-black",
  yellow: "bg-cc-yellow-light text-cc-black",
  blue: "bg-cc-blue text-cc-black",
  pink: "bg-cc-pink text-cc-black",
  orange: "bg-cc-orange text-cc-black",
  purple: "bg-cc-purple text-cc-offwhite",
  red: "bg-cc-red text-cc-offwhite",
};

const sizes: Record<BubbleSize, { box: string; icon: string }> = {
  s: { box: "size-[22px] rounded-sm border-[1.5px]", icon: "size-3" },
  m: { box: "size-9 rounded-md border-2", icon: "size-5" },
  l: { box: "size-[46px] rounded-lg border-2", icon: "size-6" },
};

/** The rounded coloured tile that holds an icon (or, for apps, the app's own image). */
export function IconBubble({
  color = "green",
  size = "l",
  icon: Icon,
  children,
  className,
}: {
  color?: BubbleColor;
  size?: BubbleSize;
  icon?: LucideIcon;
  children?: ReactNode;
  className?: string;
}) {
  const { box, icon } = sizes[size];
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center justify-center border-edge",
        box,
        colors[color],
        className,
      )}
    >
      {Icon && <Icon aria-hidden="true" className={icon} />}
      {children}
    </span>
  );
}

const order: BubbleColor[] = ["yellow", "blue", "pink", "orange", "green", "purple", "red"];

/** A stable colour for a slug, so every app keeps the same tile everywhere. */
export function colorForSlug(slug: string): BubbleColor {
  let hash = 0;
  for (const char of slug) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return order[hash % order.length] ?? "green";
}
