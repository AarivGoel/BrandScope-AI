# BrandScope AI — CatBoost CTR v5 integration

This project preserves the existing Next.js UI, Express authentication/API,
MongoDB data/history, brand consistency analyzer, insights, and PDF features.
Only the CTR execution path was replaced.

## CTR 404 checkpoint fix (2026-10-10)

The request path is now fixed and verified as:

`POST http://localhost:5001/api/ctr/recommend` (browser to Express) ->
`POST http://127.0.0.1:8000/recommend` (Express to FastAPI).

FastAPI correctly returns `404 {"detail":"Not Found"}` for
`POST /api/ctr/recommend`; that is the Express route, not the model route. The
Express model client now resolves the model endpoint to the root `/recommend`
route even if `CTR_MODEL_URL` was accidentally configured with `/api/ctr` or
`/recommend` appended. Error messages also include the method, route, and HTTP
status. `ctr-service/api.py` can now be started directly, and `npm run ctr:start`
was added as the root startup command. No UI, database schema, model code, or
model artifacts were changed.

Focused verification used `technology`, `product_launch`, and a daily budget of
INR 20,000. The supplied CatBoost v5 artifacts loaded successfully; FastAPI
returned six platform rows and Express returned HTTP 200 with `success: true`,
`model_version: "CatBoost v5"`, `platforms`, and `best_overall`. A browser test
then submitted the existing CTR form and displayed the top recommendation,
KPIs, comparison, rankings, budget allocation, and recommendation text. This is
a real model result, not a fallback or fabricated fixture.

## Integration status

- The old JavaScript CTR heuristic was removed. There is no old-model fallback.
- `POST /api/ctr/recommend` remains authenticated and keeps the existing request,
  response, and MongoDB history workflow.
- The Express route now calls the internal FastAPI service in `ctr-service/`.
- The supplied CatBoost v5 code and bundle are included.
- The frontend now identifies the active CTR engine as CatBoost v5.
- Docker configuration is included for the frontend, API, CTR service, and MongoDB.

### Model artifact status

The original `CTR_v5.zip` omitted the CatBoost file referenced by its bundle. The
separately supplied `ctr_v5_serving.cbm` is now included at
`ctr-service/models/ctr_v5_serving.cbm` and was verified with real inference.

The supplied files were internally inconsistent in two additional ways that were
corrected during integration: the API imported a nonexistent `ctr_module_v5`
filename, and the bundle expects a `day_of_week` feature that was not populated by
the supplied serving code. There is no old CTR fallback.

## Architecture

- Frontend: Next.js 14 on port 3000
- Main API: Express on port 5001
- CTR model API: FastAPI on port 8000
- Database: MongoDB

Browser -> Express `/api/ctr/recommend` -> FastAPI `/recommend` -> CatBoost v5.
Express retains authentication and saves successful CTR analyses to MongoDB.

## Local setup

Requirements: Node.js 18+, Python 3.11, and MongoDB.

1. Copy `.env.example` to `server/.env` and set `MONGODB_URI`, `JWT_SECRET`,
   `FRONTEND_URL`, `CTR_MODEL_URL`, and optionally `CTR_MODEL_API_KEY`.
2. Create `.env.local` in the project root with
   `NEXT_PUBLIC_API_URL=http://localhost:5001/api`.
3. Install frontend dependencies with `npm ci` in the project root.
4. Install API dependencies with `npm ci` in `server/`.
5. Create a Python virtual environment in `ctr-service/` and install
   `requirements.txt`.
6. Start MongoDB, then run:
   - CTR service (from the project root, with the Python environment active):
     `npm run ctr:start`
     (equivalent to `python3 ctr-service/api.py`; default port 8000, optionally
     overridden with `CTR_MODEL_PORT`)
   - API: `npm start` from `server/`
   - Frontend: `npm run build && npm start` from the project root

## Docker deployment

Create a root `.env` with at least a strong `JWT_SECRET`. Set
`NEXT_PUBLIC_API_URL` to the browser-reachable backend URL when deploying off
localhost. Then run `docker compose up --build`.

The optional `CTR_MODEL_API_KEY` value must be identical for the backend and CTR
service; Docker Compose supplies it to both. No real credentials are included.

## API compatibility

Existing frontend payload:

```json
{
  "customer_segment": "travel",
  "campaign_goal": "market_expansion",
  "daily_budget_inr": 20000
}
```

Successful responses still contain `success`, `input`, `platforms`, and
`best_overall`. They additionally contain `model_version: "CatBoost v5"`.

## Changed files

- Replaced `server/services/ctrRecommender.js` with the FastAPI model call in
  `server/routes/ctr.js`.
- Added `ctr-service/` with the supplied v5 model code/bundle, corrected API,
  dependency list, and container definition.
- Updated CTR UI model labels in `app/ctr-analysis/page.jsx`.
- Added Docker deployment files, ignore rules, and CTR environment variables.

## Final test status

The Next.js production build, JavaScript/Python syntax checks, dependency installs,
real CatBoost v5 inference, FastAPI HTTP/auth/validation checks, Express-to-FastAPI
integration, secret scan, and preservation checks passed. See `TEST_RESULTS.md`.

Docker Compose YAML was validated, but containers were not built because Docker was
unavailable in the test environment. Full browser/database testing remains pending.
