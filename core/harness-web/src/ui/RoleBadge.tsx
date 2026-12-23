import { cx } from "./cx";

function colorFor(role: string): string {
  const name = role.toLowerCase();
  if (name.includes("admin")) return "bg-cc-purple text-cc-offwhite";
  if (name.includes("mentor") || name.includes("teacher"))
    return "bg-cc-yellow-light text-cc-black";
  return "bg-cc-green-light text-cc-black";
}

/** The user's role in a project, as a small coloured pill. */
export function RoleBadge({ roleName, className }: { roleName: string; className?: string }) {
  return (
    <span
      className={cx(
        "inline-block w-fit rounded-full px-2 py-0.5 text-caption",
        colorFor(roleName),
        className,
      )}
    >
      {roleName}
    </span>
  );
}
