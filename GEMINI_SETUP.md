# FaultLens — Gemini AI Integration Guide

FaultLens now supports **Google Gemini** for AI-enhanced Root Cause Analysis
and AI-generated remediation patches. The integration is **optional and
fail-safe**: without an API key the platform runs exactly as before on its
deterministic engine, and any Gemini error automatically falls back to the
deterministic output.

## What Gemini enhances

| Area | Without key (deterministic) | With `GEMINI_API_KEY` |
| :--- | :--- | :--- |
| Root Cause Analysis | Template narrative from the dependency graph | "AI Incident Narrative" card: incident summary, why-analysis, residual risk, confidence interpretation |
| Remediation patch | Fixed resilience code template (timeout / circuit breaker / pool sizing) | Gemini-hardened code for the exact caller + language, plus configuration notes, rationale, and MTTR estimate |
| Settings modal | "AI Remediation Engine — Not Configured" | Shows the live model (e.g. `gemini-3.5-flash-lite`) and Active status |

All other platform behavior (compose parsing, experiments, docker fault
injection, review sign-off) is untouched. Gemini output is always subject to
the mandatory developer review sign-off; no autonomous deployment exists.

## Enabling

1. Get a key at https://aistudio.google.com/apikey
2. Create `backend/.env` (or export the variable in your shell):
   ```
   GEMINI_API_KEY=AIza...
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
3. Restart the FastAPI backend (`uvicorn app.main:app --reload`).
4. Open **Settings** in the FaultLens sidebar — the AI Remediation Engine
   card should show the model name and an **Active** badge.
5. Open any experiment's **Root Cause** or **Remediation** page — a
   "Gemini Enhanced" badge appears on AI-augmented responses.

## How it works

- `backend/app/services/gemini_client.py` — stdlib-only REST client
  (`POST /v1beta/models/{model}:generateContent`). The key is read from the
  `GEMINI_API_KEY` env var or `backend/.env`, never logged, and stripped
  from any error text.
- `backend/app/services/ai_enrichment.py` — builds grounded prompts from
  the deterministic RCA/patch data, asks for strict JSON, and safely merges
  results.
- `GET /api/v1/ai/status` — reports `{enabled, keyConfigured, model,
  provider}` (never the key) so the UI can show live status.
- The analysis/remediation endpoints run in FastAPI's worker threadpool so
  the blocking Gemini call never stalls the event loop.

## Security notes

- The key lives only in `backend/.env` or the environment — never in code,
  the JSON store, or API responses.
- `backend/.env` should be added to `.gitignore` (it is, via `.env`).
- Gemini receives only topology/experiment context — no compose secrets or
  credentials are included in prompts.
