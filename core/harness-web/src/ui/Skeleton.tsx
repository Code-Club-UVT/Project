import { cx } from "./cx";

/** A grey placeholder shape that shimmers while real content loads. Give it a size with classes. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cx(
        "rounded-sm bg-linear-to-r from-skeleton via-skeleton-hi to-skeleton bg-[length:200%_100%] motion-safe:animate-shimmer",
        className,
      )}
    />
  );
}
