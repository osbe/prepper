/** The date where the user is, as `YYYY-MM-DD`. `toISOString` would give the day before, late in the evening. */
export function localDate(date = new Date()): string {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}
