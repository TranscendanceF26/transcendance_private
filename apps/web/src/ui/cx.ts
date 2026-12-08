// Owned by plan (ui/ = the design system). Joins class names, skipping the falsy ones.
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
