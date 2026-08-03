import type { Article, Briefing, NewsPeriod } from "./types"

const articles: Article[] = [
  {
    id: "a1",
    title:
      "Northwind Materials reports record quarterly revenue driven by strong demand",
    source: "Business Daily",
    publishedAt: "2026-07-31",
    relativeTime: "2 hours ago",
    summary:
      "The company announced better-than-expected results for Q2, with revenue up 18% year over year and operating income increasing 21%. Management pointed to strong demand across its industrial segment.",
    relevance: "High",
    category: "Financials",
    image: "/news/earnings.png",
    url: "https://example.com/northwind-q2-results",
    fullTextAvailable: false,
  },
  {
    id: "a2",
    title: "New product line targets a growing mid-market segment",
    source: "Tech Wire",
    publishedAt: "2026-07-31",
    relativeTime: "5 hours ago",
    summary:
      "Northwind unveiled its latest product aimed at small and mid-sized businesses, expanding its footprint into a segment where it has historically been underrepresented.",
    relevance: "High",
    category: "Products",
    image: "/news/product.png",
    url: "https://example.com/northwind-new-product",
    fullTextAvailable: false,
  },
  {
    id: "a3",
    title:
      "Northwind expands partnership to accelerate digital transformation",
    source: "Industry Today",
    publishedAt: "2026-07-30",
    relativeTime: "Yesterday",
    summary:
      "A newly expanded partnership will focus on integrating data and automation solutions across key operations to improve efficiency and customer experience.",
    relevance: "Medium",
    category: "Partnerships",
    image: "/news/partnership.png",
    url: "https://example.com/northwind-partnership",
    fullTextAvailable: true,
  },
  {
    id: "a4",
    title: "Leadership announcement as company prepares for next phase",
    source: "Business Daily",
    publishedAt: "2026-07-29",
    relativeTime: "2 days ago",
    summary:
      "The company named a new CFO to support its long-term growth strategy and operational excellence agenda, effective the start of next quarter.",
    relevance: "Medium",
    category: "Leadership",
    image: "/news/leadership.png",
    url: "https://example.com/northwind-cfo",
    fullTextAvailable: false,
  },
  {
    id: "a5",
    title: "Analysts note improving margins but flag input-cost pressure",
    source: "Market Ledger",
    publishedAt: "2026-07-28",
    relativeTime: "3 days ago",
    summary:
      "Commentary highlights that while margins improved this quarter, rising input costs and supply variability remain a watch item for the second half of the year.",
    relevance: "Medium",
    category: "Financials",
    url: "https://example.com/northwind-margins",
    fullTextAvailable: false,
  },
  {
    id: "a6",
    title: "Regional expansion plans hint at increased capital spending",
    source: "Industry Today",
    publishedAt: "2026-07-25",
    relativeTime: "6 days ago",
    summary:
      "Reports suggest the company is evaluating additional facilities to support demand, which could raise capital expenditure over the coming year.",
    relevance: "Low",
    category: "General",
    url: "https://example.com/northwind-expansion",
    fullTextAvailable: false,
  },
]

export function buildMockBriefing(
  company: string,
  period: NewsPeriod,
): Briefing {
  const name = company.trim() || "Northwind Materials"
  return {
    company: name,
    period,
    generatedAt: "2026-08-02",
    articleCount: articles.length,

    overview: {
      executiveSummary: `${name} is showing strong financial performance with revenue growth and a positive market response. Recent activity points to investment in product innovation and strategic partnerships intended to support long-term growth and operational efficiency. Reported results are encouraging, though input-cost pressure and potential capital spending are worth monitoring.`,
      topDevelopments: [
        {
          id: "d1",
          title: "Record quarterly revenue, up 18% year over year",
          detail:
            "Q2 results beat expectations, with operating income up 21%, attributed to strong industrial-segment demand.",
          sources: [{ articleId: "a1", label: "Business Daily" }],
        },
        {
          id: "d2",
          title: "New product line entering the mid-market segment",
          detail:
            "A product aimed at small and mid-sized businesses signals expansion into an underpenetrated segment.",
          sources: [{ articleId: "a2", label: "Tech Wire" }],
        },
        {
          id: "d3",
          title: "Expanded partnership for digital transformation",
          detail:
            "Focus on data and automation across operations to improve efficiency and customer experience.",
          sources: [{ articleId: "a3", label: "Industry Today" }],
        },
      ],
      whyItMatters: [
        "Momentum in the core business may create appetite for adjacent investments or advisory support.",
        "Mid-market entry suggests a shift in go-to-market focus the client may want to discuss.",
        "A digital-transformation push could open collaboration opportunities around operating model and data.",
      ],
      risks: [
        "Input-cost pressure and supply variability were flagged for the second half of the year.",
        "Potential increase in capital spending tied to regional expansion is reported but unconfirmed.",
        "New CFO transition introduces short-term uncertainty around financial priorities.",
      ],
      prepActions: [
        "Confirm the latest reported figures against original filings before the meeting.",
        "Prepare a short view on the mid-market opportunity and competitive dynamics.",
        "Map how a digital-transformation agenda could intersect with your services.",
      ],
      discussionQuestions: [
        "What are the key growth drivers you expect over the next 12–18 months?",
        "How do recent investments align with your long-term strategic priorities?",
        "What are the main risks to achieving full-year guidance?",
      ],
    },

    articles,

    insights: {
      executiveSummary: `${name} is showing strong financial performance with revenue growth and a positive market response. The company is investing in product innovation and strategic partnerships to drive long-term growth and operational efficiency.`,
      keyDevelopments: [
        {
          id: "i1",
          title: "Financial performance",
          body: "Q2 results exceeded expectations with 18% year-over-year revenue growth and improved operating income.",
          kind: "Reported fact",
          sources: [
            { articleId: "a1", label: "Business Daily" },
            { articleId: "a5", label: "Market Ledger" },
          ],
        },
        {
          id: "i2",
          title: "Growth initiatives",
          body: "A new product line and an expanded partnership indicate a focus on expanding market share and capabilities.",
          kind: "Reported fact",
          sources: [
            { articleId: "a2", label: "Tech Wire" },
            { articleId: "a3", label: "Industry Today" },
          ],
        },
        {
          id: "i3",
          title: "Leadership & strategy",
          body: "A recent leadership change appears aligned with a focus on execution and long-term value creation.",
          kind: "AI inference",
          sources: [{ articleId: "a4", label: "Business Daily" }],
        },
      ],
      implications: [
        {
          id: "im1",
          title: "Appetite for adjacent investment",
          body: "Strong results and expansion signals suggest the company may be open to initiatives that build on current momentum.",
          kind: "AI inference",
          sources: [
            { articleId: "a1", label: "Business Daily" },
            { articleId: "a6", label: "Industry Today" },
          ],
        },
        {
          id: "im2",
          title: "Operating-model focus",
          body: "The digital-transformation partnership points to interest in efficiency and data capabilities across operations.",
          kind: "AI inference",
          sources: [{ articleId: "a3", label: "Industry Today" }],
        },
      ],
      risks: [
        {
          id: "r1",
          title: "Margin sustainability",
          body: "Analysts note improving margins but flag rising input costs and supply variability for the second half.",
          kind: "Reported fact",
          sources: [{ articleId: "a5", label: "Market Ledger" }],
        },
        {
          id: "r2",
          title: "Capital-spending uncertainty",
          body: "Reported expansion plans could raise capital expenditure, though scope and timing are unconfirmed.",
          kind: "AI inference",
          sources: [{ articleId: "a6", label: "Industry Today" }],
        },
      ],
    },

    recommendations: {
      dueDiligence: [
        {
          id: "dd1",
          text: "Verify reported Q2 figures against original financial disclosures.",
          sources: [{ articleId: "a1", label: "Business Daily" }],
        },
        {
          id: "dd2",
          text: "Assess the competitive landscape for the new mid-market product line.",
          sources: [{ articleId: "a2", label: "Tech Wire" }],
        },
        {
          id: "dd3",
          text: "Review the scope and expected outcomes of the digital-transformation partnership.",
          sources: [{ articleId: "a3", label: "Industry Today" }],
        },
      ],
      discussionAreas: [
        { id: "da1", text: "Growth strategy and market-expansion plans." },
        {
          id: "da2",
          text: "Impact of new partnerships on competitive positioning.",
        },
        { id: "da3", text: "Margin outlook and cost-management strategies." },
        {
          id: "da4",
          text: "Integration plan for new initiatives and expected ROI.",
        },
      ],
      clientQuestions: [
        "What are the key growth drivers for the next 12–18 months?",
        "How do new investments align with long-term strategic priorities?",
        "What are the main risks to achieving full-year guidance?",
        "Can you elaborate on the main growth driver behind this quarter?",
      ],
      signalsToMonitor: [
        {
          id: "s1",
          text: "Input-cost trends and their effect on margins.",
          sources: [{ articleId: "a5", label: "Market Ledger" }],
        },
        {
          id: "s2",
          text: "Confirmation of capital-spending and expansion plans.",
          sources: [{ articleId: "a6", label: "Industry Today" }],
        },
        {
          id: "s3",
          text: "Early traction of the new mid-market product line.",
          sources: [{ articleId: "a2", label: "Tech Wire" }],
        },
      ],
    },
  }
}

/** Suggested questions for the "Ask about this briefing" panel. */
export const suggestedAskQuestions = [
  "What drove the revenue increase this quarter?",
  "Which partnership was announced and what is its focus?",
  "What risks did analysts flag for the second half?",
]

/**
 * Very small mock "answerer" that only responds from the article set.
 * Returns null when the evidence is insufficient.
 */
export function mockAnswer(
  question: string,
  briefing: Briefing,
): { answer: string; sources: { articleId: string; label: string }[] } | null {
  const q = question.toLowerCase()

  if (q.includes("revenue") || q.includes("grow") || q.includes("driver")) {
    return {
      answer:
        "Reported Q2 revenue rose 18% year over year with operating income up 21%, which management attributed to strong demand in the industrial segment.",
      sources: [{ articleId: "a1", label: "Business Daily" }],
    }
  }
  if (q.includes("partner")) {
    return {
      answer:
        "An expanded partnership was announced focused on integrating data and automation across key operations to improve efficiency and customer experience.",
      sources: [{ articleId: "a3", label: "Industry Today" }],
    }
  }
  if (q.includes("risk") || q.includes("margin") || q.includes("cost")) {
    return {
      answer:
        "Analysts flagged rising input costs and supply variability as watch items for the second half, even as margins improved this quarter.",
      sources: [{ articleId: "a5", label: "Market Ledger" }],
    }
  }
  if (q.includes("product")) {
    return {
      answer:
        "A new product line was introduced targeting small and mid-sized businesses, expanding the company's footprint in the mid-market segment.",
      sources: [{ articleId: "a2", label: "Tech Wire" }],
    }
  }
  if (q.includes("ceo") || q.includes("cfo") || q.includes("leader")) {
    return {
      answer:
        "The company named a new CFO to support its long-term growth strategy, effective the start of next quarter.",
      sources: [{ articleId: "a4", label: "Business Daily" }],
    }
  }

  return null
}
