import dayjs from "dayjs";

export function formatEventDate(iso: string): string {
  // e.g. "Fri, 21 Aug · 8:00 PM"
  return dayjs(iso).format("ddd, D MMM · h:mm A");
}

export function formatShortDate(iso: string): string {
  // e.g. "Fri, 21 Aug"
  return dayjs(iso).format("ddd, D MMM");
}

export function formatDayMonth(iso: string): string {
  // e.g. "17 Oct"
  return dayjs(iso).format("D MMM");
}

export function formatDateTime(iso: string): string {
  // e.g. "17 Oct 2026 • 7:00 PM"
  return dayjs(iso).format("D MMM YYYY • h:mm A");
}

export function formatDay(iso: string): string {
  return dayjs(iso).format("D");
}

export function formatMonth(iso: string): string {
  return dayjs(iso).format("MMM").toUpperCase();
}

export function formatPrice(price: number, currency = "INR"): string {
  if (price === 0) return "Free";
  const symbol = currency === "INR" ? "₹" : currency === "USD" ? "$" : currency + " ";
  return `${symbol}${price.toLocaleString("en-IN")}`;
}

export function formatPriceOnwards(price: number, currency = "INR"): string {
  if (price === 0) return "Free entry";
  return `${formatPrice(price, currency)} onwards`;
}
