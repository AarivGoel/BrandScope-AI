# Test results

Tests run on 2026-10-10.

## Passed

- `npm ci` completed for the Next.js frontend and Express backend.
- `npm run build` completed successfully for Next.js; all 13 application routes,
  including `/ctr-analysis` and `/brand-consistency`, compiled.
- All backend JavaScript files passed `node --check`.
- `api.py` and `ctr_model_v5.py` passed Python byte-compilation.
- All pinned Python requirements installed successfully in an isolated environment.
- The Express CTR client passed a loopback mock-service contract test, including
  request payload, API-key header, and CatBoost v5 response handling.
- The supplied bundle and separately supplied `ctr_v5_serving.cbm` loaded together
  and completed real inference, producing six ranked platform recommendations.
  Model SHA-256: `d70167a7e2d5440b52d826e6ea66a9caaeeacfccc7ffb471ada2490faa5d64f9`.
- Live FastAPI HTTP tests passed: unauthorized health returned 401, authorized
  health returned 200, real recommendation returned 200, and zero budget returned
  422 validation failure.
- The Express CTR model client successfully called the live FastAPI service and
  received a real CatBoost v5 result. No old CTR fallback was invoked.
- Docker Compose YAML parsed successfully and the backend-to-model URL was verified
  as `http://ctr-model:8000`.
- Checksums confirmed that the brand analyzer route/service/UI, authentication
  middleware/UI/provider, and analysis schema are byte-for-byte unchanged from the
  uploaded project.
- Secret scan found no `.env`, private-key, or credential-bearing connection files
  in the deliverable source.

## Not completed / blocked

- Full end-to-end browser testing with MongoDB was not run.
- Docker images were not built or started because Docker was unavailable in the
  test environment; only Compose structure and wiring were validated.

## Dependency notices

The existing lockfiles installed successfully. npm reported 13 frontend advisories
(3 moderate, 9 high, 1 critical) and 10 backend advisories (4 moderate, 5 high,
1 critical). They were not force-upgraded because major/breaking upgrades could
damage preserved application behavior. The backend report also flags the existing
Multer 1.x dependency; plan and test a Multer 2.x migration separately.

## Remaining validation

Run the local or Docker deployment steps in `README.md` with a configured MongoDB
and production environment values, then complete browser-based authentication,
brand-analysis, CTR-history, and report checks.
