import { LoaderCircle } from "lucide-react";
import { cx } from "./cx";

/** A spinning ring. It stands still for people who asked their system for less motion. */
export function Spinner({ className = "size-6" }: { className?: string }) {
  return (
    <LoaderCircle
      aria-hidden="true"
      className={cx("text-accent motion-safe:animate-spin", className)}
    />
  );
}
