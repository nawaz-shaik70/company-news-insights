import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { AskPanel } from "@/components/briefing/AskPanel"
import { askBriefing } from "@/lib/briefings-api"
import type { BriefingContent, FollowUpResponse, NewsApiArticle } from "@/lib/types"

vi.mock("@/lib/briefings-api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/briefings-api")>(
    "@/lib/briefings-api",
  )
  return { ...actual, askBriefing: vi.fn() }
})

const askBriefingMock = vi.mocked(askBriefing)

const articles: NewsApiArticle[] = [
  {
    title: "Microsoft expands its AI program",
    description: "The company announced an expanded AI program.",
    source: "Business Daily",
    url: "https://example.com/microsoft-ai",
    published_at: "2026-08-03T10:00:00Z",
    provider: "NewsAPI",
  },
]

const briefing: BriefingContent = {
  executive_summary: null,
  key_developments: [],
  risks_and_uncertainties: [],
  insights: [],
  recommendations: [],
}

function response(text: string): FollowUpResponse {
  return {
    answer: {
      text,
      sources: [
        {
          title: articles[0].title,
          source: articles[0].source,
          url: articles[0].url,
        },
      ],
    },
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

function renderPanel() {
  return render(
    <AskPanel
      company="Microsoft"
      articles={articles}
      briefing={briefing}
    />,
  )
}

beforeEach(() => {
  askBriefingMock.mockReset()
})

describe("AskPanel", () => {
  it("labels the free-form follow-up panel as AI without suggestions", () => {
    renderPanel()

    expect(
      screen.getByRole("region", { name: "Ask AI about this briefing" }),
    ).toBeInTheDocument()
    expect(screen.queryByText("What should management prioritize?")).not.toBeInTheDocument()
  })

  it("disables duplicate submissions while loading and sends only allowed article fields", async () => {
    const pending = deferred<FollowUpResponse>()
    askBriefingMock.mockReturnValue(pending.promise)
    const user = userEvent.setup()
    renderPanel()

    const input = screen.getByPlaceholderText("Ask a question about this briefing")
    await user.type(input, "What should we ask management?")
    const button = screen.getByRole("button", { name: "Ask" })
    await user.dblClick(button)

    expect(askBriefingMock).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("button", { name: "Asking…" })).toBeDisabled()
    expect(screen.getByRole("status")).toHaveTextContent(
      "What should we ask management?",
    )
    const sentArticle = askBriefingMock.mock.calls[0][0].articles[0]
    expect(sentArticle).toEqual({
      title: articles[0].title,
      description: articles[0].description,
      source: articles[0].source,
      url: articles[0].url,
    })

    await act(async () => pending.resolve(response("A supported answer.")))
    expect(await screen.findByText("A supported answer.")).toBeInTheDocument()
  })

  it("preserves successful turns, sends recent history, and renders citations", async () => {
    askBriefingMock
      .mockResolvedValueOnce(response("First supported answer."))
      .mockResolvedValueOnce(response("Second supported answer."))
    const user = userEvent.setup()
    renderPanel()
    const input = screen.getByPlaceholderText("Ask a question about this briefing")

    await user.type(input, "First question")
    await user.click(screen.getByRole("button", { name: "Ask" }))
    expect(await screen.findByText("First supported answer.")).toBeInTheDocument()

    await user.type(input, "Second question")
    await user.click(screen.getByRole("button", { name: "Ask" }))
    expect(await screen.findByText("Second supported answer.")).toBeInTheDocument()

    expect(askBriefingMock.mock.calls[1][0].history).toEqual([
      {
        question: "First question",
        answer: response("First supported answer.").answer,
      },
    ])
    const links = screen.getAllByRole("link", {
      name: /Open source: Microsoft expands its AI program/,
    })
    expect(links[0]).toHaveAttribute("href", articles[0].url)
    expect(links[0]).toHaveAttribute("target", "_blank")
    expect(links[0]).toHaveAttribute("rel", "noopener noreferrer")

    const conversation = screen.getByLabelText("Follow-up conversation")
    const composer = screen.getByTestId("follow-up-composer")
    expect(
      conversation.compareDocumentPosition(composer) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(composer).toHaveClass("sticky", "bottom-0", "bg-surface")
  })

  it("aborts an active request when the panel unmounts", async () => {
    const pending = deferred<FollowUpResponse>()
    askBriefingMock.mockReturnValue(pending.promise)
    const user = userEvent.setup()
    const view = renderPanel()

    await user.type(
      screen.getByPlaceholderText("Ask a question about this briefing"),
      "Pending question",
    )
    await user.click(screen.getByRole("button", { name: "Ask" }))
    await waitFor(() => expect(askBriefingMock).toHaveBeenCalledTimes(1))
    const signal = askBriefingMock.mock.calls[0][1]

    view.unmount()

    expect(signal?.aborted).toBe(true)
  })
})
