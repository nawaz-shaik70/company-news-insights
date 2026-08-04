import type {
  Article,
  BriefingResponse,
  FollowUpRequest,
  FollowUpResponse,
  NewsApiArticle,
} from "@/lib/types"

const DEFAULT_API_BASE_URL = "http://localhost:8000"
// The same client works locally and in deployment through one environment variable.
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
).replace(/\/$/, "")

export class BriefingApiError extends Error {
  readonly status: number | null

  constructor(message: string, status: number | null = null) {
    super(message)
    this.name = "BriefingApiError"
    this.status = status
  }
}

export async function createBriefing(
  company: string,
  signal?: AbortSignal,
): Promise<BriefingResponse> {
  const url = new URL("/api/briefings", API_BASE_URL)

  let response: Response
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ company }),
      signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error
    }
    throw new BriefingApiError("Unable to connect to the briefing service.")
  }

  if (!response.ok) {
    let message = `Briefing request failed with status ${response.status}.`
    try {
      const payload = (await response.json()) as { detail?: unknown }
      if (typeof payload.detail === "string") message = payload.detail
    } catch {
      // Keep the status-based message when the response has no JSON body.
    }
    throw new BriefingApiError(message, response.status)
  }

  try {
    return (await response.json()) as BriefingResponse
  } catch {
    throw new BriefingApiError("The briefing service returned an invalid response.")
  }
}

export async function askBriefing(
  request: FollowUpRequest,
  signal?: AbortSignal,
): Promise<FollowUpResponse> {
  const url = new URL("/api/briefings/ask", API_BASE_URL)

  let response: Response
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error
    }
    throw new BriefingApiError("Unable to connect to the follow-up service.")
  }

  if (!response.ok) {
    let message = `Follow-up request failed with status ${response.status}.`
    try {
      const payload = (await response.json()) as { detail?: unknown }
      if (typeof payload.detail === "string") message = payload.detail
    } catch {
      // Keep the status-based message when the response has no JSON body.
    }
    throw new BriefingApiError(message, response.status)
  }

  try {
    return (await response.json()) as FollowUpResponse
  } catch {
    throw new BriefingApiError("The follow-up service returned an invalid response.")
  }
}

export async function exportBriefingPdf(
  briefing: BriefingResponse,
  signal?: AbortSignal,
): Promise<Blob> {
  const url = new URL("/api/briefings/export.pdf", API_BASE_URL)

  let response: Response
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(briefing),
      signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error
    }
    throw new BriefingApiError("Unable to connect to the PDF export service.")
  }

  if (!response.ok) {
    let message = `PDF export failed with status ${response.status}.`
    try {
      const payload = (await response.json()) as { detail?: unknown }
      if (typeof payload.detail === "string") message = payload.detail
    } catch {
      // Keep the status-based message when the response has no JSON body.
    }
    throw new BriefingApiError(message, response.status)
  }

  try {
    return await response.blob()
  } catch {
    throw new BriefingApiError("The PDF export service returned an invalid file.")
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
