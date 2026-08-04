import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

// clsx handles conditions, while tailwind-merge resolves conflicting utility classes.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCompanyName(value: string) {
  return value
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toLocaleUpperCase() + word.slice(1))
    .join(" ")
}

export function formatDate(
  value: string | null | undefined,
  includeTime = false,
): string {
  if (!value) return "Date unavailable"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Date unavailable"
  const options: Intl.DateTimeFormatOptions = includeTime
    ? {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }
    : { month: "short", day: "numeric", year: "numeric" }
  return new Intl.DateTimeFormat("en-US", options).format(date)
}
