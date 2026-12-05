// Client builds use YYYY.MM.DD_HH.MM_<hash>. Group by age so that an
// arbitrary request header can never create a new Prometheus time series.
export function clientVersionLabel(value: unknown, now = new Date()): string {
  if (value === undefined || value === "unknown") return "unknown";
  if (value === "DEVELOPMENT_CLIENT") return "development";
  if (typeof value !== "string") return "other";

  const match =
    /^(\d{4})\.(0[1-9]|1[0-2])\.(?:0[1-9]|[12]\d|3[01])_(?:[01]\d|2[0-3])\.[0-5]\d_(?:[a-f0-9]{7,40}|unknown-hash)$/.exec(
      value,
    );
  if (!match) return "other";
  const monthsAgo =
    (now.getUTCFullYear() - Number(match[1])) * 12 +
    now.getUTCMonth() +
    1 -
    Number(match[2]);
  if (monthsAgo === 0) return "current-month";
  if (monthsAgo === 1) return "previous-month";
  return monthsAgo > 1 ? "older" : "other";
}
