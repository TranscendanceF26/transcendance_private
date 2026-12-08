// Owned by plan. Calendar days as 'YYYY-MM-DD' strings (UTC), and their Date for Prisma @db.Date columns.
export const toDate = (d: string) => new Date(`${d}T00:00:00Z`);
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => iso(new Date(toDate(d).getTime() + n * 86_400_000));
/** 0 = Monday … 6 = Sunday. */
export const weekday = (d: string) => (toDate(d).getUTCDay() + 6) % 7;
export const mondayOf = (d: string) => addDays(d, -weekday(d));
export const weekDays = (monday: string) => Array.from({ length: 7 }, (_, i) => addDays(monday, i));
export const today = () => iso(new Date());
