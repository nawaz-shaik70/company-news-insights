import type { Article, CompanyNewsResponse, NewsApiArticle } from "@/lib/types"

const DEFAULT_API_BASE_URL = "http://localhost:8000"
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
).replace(/\/$/, "")

export class NewsApiError extends Error {
  readonly status: number | null

  constructor(message: string, status: number | null = null) {
    super(message)
    this.name = "NewsApiError"
    this.status = status
  }
}

export async function fetchCompanyNews(
  company: string,
  signal?: AbortSignal,
): Promise<CompanyNewsResponse> {
  const url = new URL("/api/news", API_BASE_URL)
  url.search = new URLSearchParams({
    company,
    days: "30",
    limit: "10",
  }).toString()

  let response: Response
  try {
    response = await fetch(url, { signal })
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error
    }
    throw new NewsApiError("Unable to connect to the news service.")
  }

  if (!response.ok) {
    let message = `News request failed with status ${response.status}.`
    try {
      const payload = (await response.json()) as { detail?: unknown }
      if (typeof payload.detail === "string") message = payload.detail
    } catch {
      // Keep the status-based message when the response has no JSON body.
    }
    throw new NewsApiError(message, response.status)
  }

  try {
    return (await response.json()) as CompanyNewsResponse
  } catch {
    throw new NewsApiError("The news service returned an invalid response.")
  }
}

export function toDisplayArticle(article: NewsApiArticle): Article {
  return {
    id: article.url,
    title: article.title,
    source: article.source,
    publishedAt: article.published_at,
    relativeTime: formatRelativeTime(article.published_at),
    summary: article.description || "No summary was provided by the publisher.",
    url: article.url,
    fullTextAvailable: false,
  }
}

function formatRelativeTime(value: string): string {
  const publishedAt = new Date(value)
  if (Number.isNaN(publishedAt.getTime())) return "Date unavailable"

  const elapsedSeconds = Math.max(
    0,
    Math.floor((Date.now() - publishedAt.getTime()) / 1000),
  )
  if (elapsedSeconds < 60) return "Just now"

  const elapsedMinutes = Math.floor(elapsedSeconds / 60)
  if (elapsedMinutes < 60) {
    return `${elapsedMinutes} minute${elapsedMinutes === 1 ? "" : "s"} ago`
  }

  const elapsedHours = Math.floor(elapsedMinutes / 60)
  if (elapsedHours < 24) {
    return `${elapsedHours} hour${elapsedHours === 1 ? "" : "s"} ago`
  }

  const elapsedDays = Math.floor(elapsedHours / 24)
  return `${elapsedDays} day${elapsedDays === 1 ? "" : "s"} ago`
}
