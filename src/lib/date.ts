/** Today's date in Ottawa as YYYY-MM-DD. UTC would roll over to tomorrow every evening. */
export function todayInOttawa(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Toronto" }).format(new Date());
}
