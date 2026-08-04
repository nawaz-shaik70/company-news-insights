# Company News Insights

Company News Insights turns recent public company news into a concise,
source-grounded briefing for client preparation and decision support.

The application collects and ranks news, uses Google Gemini to generate cited
briefings and follow-up answers, stores recent results locally in the browser,
and exports the current briefing as a downloadable PDF.

## Features

- Google News RSS collection, with optional NewsAPI coverage
- Relevance filtering, deduplication, scoring, and source diversification
- Gemini-generated summaries, developments, risks, insights, recommendations,
  and follow-up answers
- Source citations linking generated claims to retained articles
- Visible AI-generated labels for generated business implications
- Browser-local history for up to 12 recent companies
- Cached history loading without another news or Gemini request
- In-memory PDF generation through `POST /api/briefings/export.pdf`
- Responsive React interface and mobile history drawer
- FastAPI health endpoint and interactive OpenAPI documentation

## Architecture

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, and Nginx
- **Backend:** Python, FastAPI, Pydantic, HTTPX, Google Gen AI, and ReportLab
- **External services:** Google News RSS, Google Gemini, and optionally NewsAPI
- **Persistence:** no server-side database; recent history is stored in browser
  `localStorage`
- **PDFs:** generated entirely in memory; no PDF files or external PDF
  executables are required

## Prerequisites

- Python 3.11 or newer
- Node.js 20.19+ or 22.12+
- npm
- Docker Engine with Docker Compose v2 for containerized operation
- A Gemini API key
- An optional NewsAPI key

## Environment configuration

Copy the backend example file for local development:

```bash
cp backend/.env.example backend/.env
```

Set `GEMINI_API_KEY` in `backend/.env`. `NEWS_API_KEY` is optional because
Google News RSS can operate without it. The example file contains placeholders
only and documents all supported backend settings.

Important backend variables:

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Required for briefing generation and follow-up answers |
| `GEMINI_MODEL` | Gemini model identifier |
| `NEWS_API_KEY` | Enables the optional NewsAPI provider |
| `CORS_ORIGINS` | JSON array of frontend origins permitted by CORS |
| `GOOGLE_NEWS_ENABLED` | Enables or disables Google News RSS |
| `*_TIMEOUT_SECONDS` | Outbound provider request timeouts |

The frontend reads `VITE_API_BASE_URL` at build time. For local development it
defaults to `http://localhost:8000`. Production builds must set it to the
public HTTPS URL of the deployed backend.

## Local development

### Backend

Create a virtual environment and install the backend with test dependencies:

```bash
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -e 'backend[dev]'
```

Start FastAPI from the repository root:

```bash
backend/.venv/bin/python -m uvicorn app.main:app --reload --app-dir backend
```

Backend URLs:

- Health: <http://localhost:8000/api/health>
- OpenAPI/Swagger UI: <http://localhost:8000/docs>

Example news request:

```text
GET http://localhost:8000/api/news?company=Microsoft&days=30&limit=10
```

Example briefing request:

```http
POST http://localhost:8000/api/briefings
Content-Type: application/json

{"company": "Microsoft"}
```

### Frontend

Install exact locked dependencies and start Vite:

```bash
npm ci --prefix frontend
npm --prefix frontend run dev
```

Open <http://localhost:5173>.

To override the backend URL locally:

```bash
cp frontend/.env.example frontend/.env
```

## Tests and builds

Run backend tests and bytecode compilation:

```bash
backend/.venv/bin/python -m pytest backend/tests
backend/.venv/bin/python -m compileall -q backend/app backend/tests
```

Run frontend tests and the type-checked production build:

```bash
npm --prefix frontend test
npm --prefix frontend run build
```

The repository currently has no separate lint or formatting scripts. TypeScript
checking is part of the frontend build.

## Docker

Create a root `.env` file:

```dotenv
GEMINI_API_KEY=replace-with-your-gemini-key
NEWS_API_KEY=
CORS_ORIGINS=["http://localhost:5173","http://127.0.0.1:5173"]
VITE_API_BASE_URL=http://localhost:8000
```

`NEWS_API_KEY` is optional. Start the application:

```bash
docker compose up --build
```

Containerized URLs:

- Frontend: <http://localhost:5173>
- Backend health: <http://localhost:8000/api/health>
- API documentation: <http://localhost:8000/docs>

Stop and remove the containers and network:

```bash
docker compose down
```

Compose uses the repository-root `docker-compose.yml`. The backend must become
healthy before the frontend starts. Neither image copies local environment
files, virtual environments, dependencies, test caches, or build output.

## Recent history and privacy

Completed briefing responses are stored in browser `localStorage`, newest
first. History is limited to 12 entries and retains only the newest result for a
company using case-insensitive matching. Selecting an entry restores its cached
response, and deleting it removes that cached response.

Corrupt or incompatible storage entries are ignored. If browser storage is
disabled, full, or unavailable in private browsing, searches still work; the
history may be reduced or unavailable. Clearing browser site data removes all
saved history. Do not use shared-browser history for information that should
not remain on that device.

## Deployment

Deploy the frontend and backend behind HTTPS. Before building the frontend, set
`VITE_API_BASE_URL` to the externally reachable backend URL. Configure
`CORS_ORIGINS` with the exact deployed frontend origins as a JSON array.

Provide `GEMINI_API_KEY` and, if used, `NEWS_API_KEY` through the deployment
platform's secret manager rather than files committed to Git. The application
needs outbound HTTPS access to the configured news and Gemini providers.

The backend listens on port 8000 and exposes `/api/health`. The Nginx frontend
listens on port 80 inside its container. No persistent volume, writable source
directory, database, or PDF executable is required. Recent history remains tied
to each browser and is not shared between users or devices.

If the frontend and API share a reverse proxy, preserve `/api` paths and set
the public API base URL accordingly. TLS termination may occur at the platform
load balancer or reverse proxy.

## Troubleshooting

- **Briefing service is not configured:** verify `GEMINI_API_KEY`.
- **Only Google News results appear:** set a valid `NEWS_API_KEY` to enable
  NewsAPI.
- **Browser reports a CORS error:** ensure `CORS_ORIGINS` contains the exact
  frontend scheme, hostname, and port, then restart the backend.
- **Frontend calls localhost after deployment:** rebuild it with the production
  `VITE_API_BASE_URL`; this is a build-time variable.
- **Compose rejects its configuration:** create the root `.env` and provide a
  non-empty `GEMINI_API_KEY`.
- **Old history is missing:** browser storage may have been cleared, blocked, or
  discarded because it no longer matches the validated history format.

## Known limitations

- Results depend on public-news availability and provider quality.
- Generated analysis can be incomplete or incorrect; verify important claims
  with primary sources.
- History is device- and browser-local and has no synchronization or accounts.
- PDF layout uses built-in fonts and a fixed letter page size.
- There is no server-side persistence, authentication, or per-user access
  control.
