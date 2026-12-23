/** Joins class names, skipping the ones that are false or empty. */
export const cx = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(" ");
