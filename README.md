# Bain News Insights

Initial full-stack scaffold for a FastAPI backend and React TypeScript frontend.

The current version contains only a health-check API and a simple frontend confirmation page. News retrieval and AI-generated analysis will be added in later phases.

## Prerequisites

- Python 3.11 or newer
- Node.js 20 or newer
- npm

## Backend setup

Create a virtual environment and install the backend with its development dependencies:

```bash
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -e 'backend[dev]'
```

Create your local environment file:

```bash
cp backend/.env.example backend/.env
```

Start the API from the repository root:

```bash
backend/.venv/bin/python -m uvicorn app.main:app --reload --app-dir backend
```

The health endpoint will be available at `http://localhost:8000/api/health`.

Run the backend tests:

```bash
backend/.venv/bin/python -m pytest backend/tests
```

## Frontend setup

Install the frontend dependencies:

```bash
npm install --prefix frontend
```

Start the Vite development server:

```bash
npm --prefix frontend run dev
```

The frontend will be available at `http://localhost:5173`.

Create a production build:

```bash
npm --prefix frontend run build
```

## Future setup placeholders

- News provider configuration: not implemented
- LLM provider configuration: not implemented
- Deployment instructions: not defined
