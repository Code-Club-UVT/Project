import { User } from "lucide-react";
import { cx } from "./cx";

const sizes = {
  s: "size-7 text-caption",
  m: "size-[34px] text-small",
  l: "size-[46px] text-label",
};

/** The first two letters of a name, in capitals. */
export function initials(name: string): string {
  const letters = name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2);
  return letters.toUpperCase();
}

/**
 * The user's picture, or their initials while there is none. Pictures are not part of the profile yet: `src` is the
 * place where they will go (the CSP only allows same-origin images, so it will need to be extended then).
 */
export function Avatar({
  name,
  src,
  size = "m",
  className,
}: {
  name: string;
  src?: string | null;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const text = initials(name);
  return (
    <span
      role="img"
      aria-label={name}
      className={cx(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-edge bg-cc-purple font-extrabold text-cc-offwhite",
        sizes[size],
        className,
      )}
    >
      {src ? (
        <img src={src} alt="" className="size-full object-cover" />
      ) : text ? (
        text
      ) : (
        <User aria-hidden="true" className="size-1/2" />
      )}
    </span>
  );
}
