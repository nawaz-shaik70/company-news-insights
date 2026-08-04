import { StrictMode } from "react"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import BriefingPage from "@/pages/BriefingPage"
import { createBriefing } from "@/lib/briefings-api"
import { saveRecentBriefing } from "@/lib/history"
import type { BriefingResponse } from "@/lib/types"

vi.mock("@/lib/briefings-api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/briefings-api")>(
    "@/lib/briefings-api",
  )
  return { ...actual, createBriefing: vi.fn() }
})

const createBriefingMock = vi.mocked(createBriefing)

function responseFor(
  company: string,
  overrides: Partial<BriefingResponse> = {},
): BriefingResponse {
  const articleUrl = `https://example.com/${company.toLowerCase()}`
  return {
    company,
    status: "complete",
    article_count: 1,
    providers_used: ["Google News RSS", "NewsAPI"],
    articles: [
      {
        title: `${company} source article`,
        description: `${company} publisher summary`,
        source: "Business Daily",
        url: articleUrl,
        published_at: "2026-08-03T10:00:00Z",
        provider: "NewsAPI",
      },
    ],
    briefing: {
      executive_summary: {
        text: `${company} executive summary`,
        sources: [
          {
            title: `${company} source article`,
            source: "Business Daily",
            url: articleUrl,
          },
        ],
      },
      key_developments: [
        {
          title: `${company} development`,
          detail: "A source-grounded development.",
          sources: [
            {
              title: `${company} source article`,
              source: "Business Daily",
              url: articleUrl,
            },
          ],
        },
      ],
      risks_and_uncertainties: [
        {
          title: `${company} risk`,
          detail: "A source-grounded risk.",
          sources: [
            {
              title: `${company} source article`,
              source: "Business Daily",
              url: articleUrl,
            },
          ],
        },
      ],
      insights: [
        {
          title: `${company} insight`,
          detail: "A source-grounded implication.",
          sources: [
            {
              title: `${company} source article`,
              source: "Business Daily",
              url: articleUrl,
            },
          ],
        },
      ],
      recommendations: [
        {
          action: `${company} recommendation`,
          rationale: "A source-grounded rationale.",
          sources: [
            {
              title: `${company} source article`,
              source: "Business Daily",
              url: articleUrl,
            },
          ],
        },
      ],
    },
    ...overrides,
  }
}

function renderBriefing(
  company = "Microsoft",
  cachedBriefingId?: string,
) {
  return render(
    <StrictMode>
      <MemoryRouter
        initialEntries={[
          {
            pathname: "/briefing",
            search: `?company=${company}`,
            state: cachedBriefingId ? { cachedBriefingId } : null,
          },
        ]}
      >
        <Routes>
          <Route path="/briefing" element={<BriefingPage />} />
          <Route path="/" element={<div>Landing</div>} />
        </Routes>
      </MemoryRouter>
    </StrictMode>,
  )
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

beforeEach(() => {
  createBriefingMock.mockReset()
  window.localStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
})

describe("BriefingPage", () => {
  it("displays a title-cased company name", async () => {
    createBriefingMock.mockResolvedValue(responseFor("apple"))

    renderBriefing("apple")

    expect(await screen.findByRole("heading", { name: "Apple" })).toBeInTheDocument()
  })

  it("opens a saved history response without creating a new briefing", async () => {
    const cached = responseFor("Microsoft")
    const [saved] = saveRecentBriefing(cached)

    renderBriefing("Microsoft", saved.id)

    expect(
      await screen.findByText("Microsoft executive summary"),
    ).toBeInTheDocument()
    expect(createBriefingMock).not.toHaveBeenCalled()
  })

  it("uses local storage when a recent company is selected", async () => {
    saveRecentBriefing(responseFor("Contoso"))
    createBriefingMock.mockResolvedValue(responseFor("Microsoft"))
    const user = userEvent.setup()

    renderBriefing()

    expect(
      await screen.findByText("Microsoft executive summary"),
    ).toBeInTheDocument()
    expect(createBriefingMock).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole("button", { name: /^Contoso/ }))

    expect(
      await screen.findByText("Contoso executive summary"),
    ).toBeInTheDocument()
    expect(createBriefingMock).toHaveBeenCalledTimes(1)
  })

  it("sends one request under StrictMode and renders real briefing sections and citations", async () => {
    const request = deferred<BriefingResponse>()
    createBriefingMock.mockReturnValue(request.promise)
    const user = userEvent.setup()

    renderBriefing()

    expect(screen.getByText("Preparing the company briefing")).toBeInTheDocument()
    await waitFor(() => expect(createBriefingMock).toHaveBeenCalledTimes(1))

    await act(async () => request.resolve(responseFor("Microsoft")))

    expect(
      await screen.findByText("Microsoft executive summary"),
    ).toBeInTheDocument()
    const citationLinks = screen.getAllByRole("link", {
      name: /Open source: Microsoft source article \(Business Daily\)/,
    })
    expect(citationLinks[0]).toHaveAttribute(
      "href",
      "https://example.com/microsoft",
    )
    expect(screen.getByText("Ask AI about this briefing")).toBeInTheDocument()
    const providerBadges = screen.getByLabelText("News providers")
    expect(providerBadges).toHaveTextContent("Google News RSS")
    expect(providerBadges).toHaveTextContent("NewsAPI")

    await user.click(screen.getByRole("button", { name: "Insights" }))
    expect(screen.getByText("Microsoft development")).toBeInTheDocument()
    expect(screen.getByText("Microsoft insight")).toBeInTheDocument()
    expect(screen.getByText("Microsoft risk")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Recommendations" }))
    expect(screen.getByText("Microsoft recommendation")).toBeInTheDocument()
  })

  it("rotates loading text without issuing another briefing request", async () => {
    vi.useFakeTimers()
    const request = deferred<BriefingResponse>()
    createBriefingMock.mockReturnValue(request.promise)

    renderBriefing()

    expect(screen.getByText("Finding recent company news…")).toBeInTheDocument()
    await act(async () => vi.advanceTimersByTimeAsync(0))
    expect(createBriefingMock).toHaveBeenCalledTimes(1)

    await act(async () => vi.advanceTimersByTimeAsync(1800))
    expect(
      screen.getByText("Evaluating the most relevant developments…"),
    ).toBeInTheDocument()
    expect(createBriefingMock).toHaveBeenCalledTimes(1)

    await act(async () => request.resolve(responseFor("Microsoft")))
    expect(screen.getByText("Microsoft executive summary")).toBeInTheDocument()
    expect(createBriefingMock).toHaveBeenCalledTimes(1)
  })

  it("displays the limited-evidence status badge", async () => {
    createBriefingMock.mockResolvedValue(
      responseFor("Microsoft", {
        status: "limited_evidence",
      }),
    )

    renderBriefing()

    expect((await screen.findAllByText("Limited evidence")).length).toBeGreaterThan(0)
    expect(
      screen.queryByRole("complementary", { name: "Briefing evidence notes" }),
    ).not.toBeInTheDocument()
  })

  it("does not render empty briefing cards or tab sections", async () => {
    createBriefingMock.mockResolvedValue(
      responseFor("Microsoft", {
        article_count: 0,
        articles: [],
        briefing: {
          executive_summary: { text: "   ", sources: [] },
          key_developments: [
            { title: "   ", detail: "", sources: [] },
          ],
          risks_and_uncertainties: [],
          insights: [],
          recommendations: [],
        },
      }),
    )
    const user = userEvent.setup()

    renderBriefing()

    expect(await screen.findByText("Ask AI about this briefing")).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Executive briefing" })).not.toBeInTheDocument()
    expect(screen.queryByText("Summary")).not.toBeInTheDocument()
    expect(screen.queryByText("Top developments")).not.toBeInTheDocument()
    expect(screen.queryByText("Top supporting news")).not.toBeInTheDocument()
    expect(screen.queryByText("Why this may matter")).not.toBeInTheDocument()
    expect(screen.queryByText("Risks & uncertainties")).not.toBeInTheDocument()
    expect(screen.queryByText("Recommended preparation")).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "News" }))
    expect(screen.queryByRole("heading", { name: "News" })).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Insights" }))
    expect(screen.queryByRole("heading", { name: "Insights" })).not.toBeInTheDocument()
    expect(screen.queryByText("No source-supported items were available for this section.")).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Recommendations" }))
    expect(screen.queryByRole("heading", { name: "Recommendations" })).not.toBeInTheDocument()
  })

  it("renders the insufficient-evidence empty state", async () => {
    createBriefingMock.mockResolvedValue(
      responseFor("Microsoft", {
        status: "insufficient_evidence",
        article_count: 0,
        articles: [],
        briefing: null,
      }),
    )

    renderBriefing()

    expect(
      await screen.findByText("Insufficient evidence for a briefing"),
    ).toBeInTheDocument()
  })

  it("retries after an error", async () => {
    createBriefingMock
      .mockRejectedValueOnce(new Error("Temporary provider failure"))
      .mockResolvedValueOnce(responseFor("Microsoft"))
    const user = userEvent.setup()

    renderBriefing()

    expect(await screen.findByText("Temporary provider failure")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Retry" }))

    expect(
      await screen.findByText("Microsoft executive summary"),
    ).toBeInTheDocument()
    expect(createBriefingMock).toHaveBeenCalledTimes(2)
  })

  it("aborts an obsolete request and ignores its late response", async () => {
    const microsoftRequest = deferred<BriefingResponse>()
    const contosoRequest = deferred<BriefingResponse>()
    createBriefingMock
      .mockReturnValueOnce(microsoftRequest.promise)
      .mockReturnValueOnce(contosoRequest.promise)
    const user = userEvent.setup()

    renderBriefing()
    await waitFor(() => expect(createBriefingMock).toHaveBeenCalledTimes(1))

    await user.click(screen.getByRole("button", { name: "New company" }))
    await user.type(screen.getByPlaceholderText("Enter another company"), "Contoso")
    await user.click(screen.getByRole("button", { name: "Search" }))

    await waitFor(() => expect(createBriefingMock).toHaveBeenCalledTimes(2))
    const firstSignal = createBriefingMock.mock.calls[0][1]
    expect(firstSignal?.aborted).toBe(true)

    await act(async () => contosoRequest.resolve(responseFor("Contoso")))
    expect(await screen.findByText("Contoso executive summary")).toBeInTheDocument()

    await act(async () => microsoftRequest.resolve(responseFor("Microsoft")))
    expect(screen.queryByText("Microsoft executive summary")).not.toBeInTheDocument()
    expect(screen.getByText("Contoso executive summary")).toBeInTheDocument()
  })
})
