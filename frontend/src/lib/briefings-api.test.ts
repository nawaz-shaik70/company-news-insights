import { afterEach, describe, expect, it, vi } from "vitest"
import { askBriefing, createBriefing } from "@/lib/briefings-api"
import type { BriefingResponse, FollowUpRequest } from "@/lib/types"

const responsePayload: BriefingResponse = {
  company: "Microsoft",
  status: "insufficient_evidence",
  article_count: 0,
  providers_used: [],
  articles: [],
  briefing: null,
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("createBriefing", () => {
  it("posts the company to the briefing endpoint without calling the news endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => responsePayload,
    })
    vi.stubGlobal("fetch", fetchMock)

    const result = await createBriefing("Microsoft")

    expect(result).toEqual(responsePayload)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, options] = fetchMock.mock.calls[0] as [URL, RequestInit]
    expect(url.toString()).toBe("http://localhost:8000/api/briefings")
    expect(url.toString()).not.toContain("/api/news")
    expect(options).toMatchObject({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ company: "Microsoft" }),
    })
  })
})

describe("exportBriefingPdf", () => {
  it("posts the current briefing to the PDF endpoint", async () => {
    const { exportBriefingPdf } = await import("@/lib/briefings-api")
    const pdfBlob = new Blob(["pdf"], { type: "application/pdf" })
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      blob: async () => pdfBlob,
    })
    vi.stubGlobal("fetch", fetchMock)

    const result = await exportBriefingPdf(responsePayload)

    expect(result).toBe(pdfBlob)
    const [url, options] = fetchMock.mock.calls[0] as [URL, RequestInit]
    expect(url.toString()).toBe("http://localhost:8000/api/briefings/export.pdf")
    expect(options).toMatchObject({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(responsePayload),
    })
  })
})

describe("askBriefing", () => {
  it("posts the stateless context to the follow-up endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        answer: { text: "Ask about execution priorities.", sources: [] },
      }),
    })
    vi.stubGlobal("fetch", fetchMock)
    const request: FollowUpRequest = {
      company: "Microsoft",
      question: "What should we ask management?",
      articles: [],
      briefing: null,
      history: [],
    }

    const result = await askBriefing(request)

    expect(result.answer.text).toBe("Ask about execution priorities.")
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, options] = fetchMock.mock.calls[0] as [URL, RequestInit]
    expect(url.toString()).toBe("http://localhost:8000/api/briefings/ask")
    expect(url.toString()).not.toContain("/api/news")
    expect(options).toMatchObject({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    })
  })
})
