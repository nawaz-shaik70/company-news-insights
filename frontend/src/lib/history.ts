import type { BriefingResponse, BriefingStatus, NewsApiArticle } from "@/lib/types"

const HISTORY_KEY = "company-news-insights:recent-briefings"
const MAX_HISTORY_ITEMS = 12

export type RecentBriefing = {
  id: string
  company: string
  searchedAt: string
  articleCount: number
  status: BriefingStatus
  providersUsed: NewsApiArticle["provider"][]
  response: BriefingResponse
}

function isBriefingStatus(value: unknown): value is BriefingStatus {
  return (
    value === "complete" ||
    value === "limited_evidence" ||
    value === "insufficient_evidence"
  )
}

function isBriefingResponse(value: unknown): value is BriefingResponse {
  if (!value || typeof value !== "object") return false
  const response = value as Partial<BriefingResponse>

  // We only check the fields this page needs. localStorage can still be edited
  // or corrupted, even though these values normally come from our own API.
  return (
    typeof response.company === "string" &&
    isBriefingStatus(response.status) &&
    typeof response.article_count === "number" &&
    Array.isArray(response.providers_used) &&
    Array.isArray(response.articles) &&
    (response.briefing === null || typeof response.briefing === "object")
  )
}

function isRecentBriefing(value: unknown): value is RecentBriefing {
  if (!value || typeof value !== "object") return false
  const item = value as Partial<RecentBriefing>
  return (
    typeof item.id === "string" &&
    typeof item.company === "string" &&
    typeof item.searchedAt === "string" &&
    typeof item.articleCount === "number" &&
    isBriefingStatus(item.status) &&
    Array.isArray(item.providersUsed) &&
    isBriefingResponse(item.response)
  )
}

export function loadLastCompanySearch(): string {
  if (typeof window === "undefined") return ""
  try {
    return window.localStorage.getItem("lastCompanySearch") || ""
  } catch {
    return ""
  }
}

export function saveLastCompanySearch(company: string): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem("lastCompanySearch", company)
  } catch {
    // Search still works when private browsing or browser policy blocks storage.
  }
}

export function loadRecentBriefings(): RecentBriefing[] {
  if (typeof window === "undefined") return []

  try {
    const stored = window.localStorage.getItem(HISTORY_KEY)
    if (!stored) return []
    const parsed = JSON.parse(stored) as unknown
    if (!Array.isArray(parsed)) return []

    // Older project versions stored metadata only, so those entries are skipped.
    return parsed.filter(isRecentBriefing).slice(0, MAX_HISTORY_ITEMS)
  } catch {
    return []
  }
}

export function loadRecentBriefing(id: string): RecentBriefing | null {
  return loadRecentBriefings().find((item) => item.id === id) ?? null
}

function storeRecentBriefings(items: RecentBriefing[]): RecentBriefing[] {
  const limited = items.slice(0, MAX_HISTORY_ITEMS)
  if (typeof window === "undefined") return limited

  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(limited))
    return limited
  } catch {
    // Full briefings are larger than metadata. Drop the oldest entries if the
    // browser quota is tight, while keeping the newest saved results usable.
    for (let size = limited.length - 1; size >= 0; size -= 1) {
      const trimmed = limited.slice(0, size)
      try {
        window.localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed))
        return trimmed
      } catch {
        // Try a smaller history. Storage may also be blocked completely.
      }
    }
  }

  return loadRecentBriefings()
}

export function saveRecentBriefing(response: BriefingResponse): RecentBriefing[] {
  const existing = loadRecentBriefings()
  const normalizedCompany = response.company.trim()
  const companyKey = normalizedCompany.toLocaleLowerCase()
  const now = new Date().toISOString()
  const next: RecentBriefing = {
    id: `${Date.now()}-${companyKey.replace(/[^a-z0-9]+/g, "-")}`,
    company: normalizedCompany,
    searchedAt: now,
    articleCount: response.article_count,
    status: response.status,
    providersUsed: response.providers_used,
    response,
  }

  // Keep only the newest saved result for a company.
  return storeRecentBriefings([
    next,
    ...existing.filter(
      (item) => item.company.trim().toLocaleLowerCase() !== companyKey,
    ),
  ])
}

export function deleteRecentBriefing(id: string): RecentBriefing[] {
  return storeRecentBriefings(
    loadRecentBriefings().filter((item) => item.id !== id),
  )
}

export function clearRecentBriefings(): RecentBriefing[] {
  return storeRecentBriefings([])
}

