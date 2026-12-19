# LumiKids AI gateway

Python FastAPI gateway; the only owner of the Gemini API key. NestJS authenticates the teacher, selects assets, and validates business rules. This service performs no database writes or asset uploads.

See [configuration, commands, API contract and tests](../../docs/GAME_GENERATION.md).

## Local development

The [Docker stack](../../infra/stack/README.md) exposes FastAPI only on its internal network. Run `./infra/stack/smoke.sh` from the repository root to check connectivity from NestJS. For a standalone process, open [the local health endpoint](http://127.0.0.1:8000/health). See the [tool directory](../../docs/CONG_CU_LUMIKIDS.md) for other services.

On Linux, follow the [development setup](../../Readme.md#phát-triển-và-kiểm-thử) to create the Python 3.13 environment. Run these checks from the repository root.

```bash
pnpm --filter "@lumikids/ai-client..." run build
(cd services/ai && .venv/bin/ruff check app tests && .venv/bin/python -m pytest -q)
```

On Windows, from the repository root, after configuring `services/ai/.env.development`:

```powershell
services/ai/.venv/Scripts/python.exe -m uvicorn app.main:app --app-dir services/ai --host 127.0.0.1 --port 8000 --reload --log-level info
```

`GET /health` is a liveness probe. `POST /v1/game-generation` requires the internal Bearer token; browsers must use the authorized NestJS endpoint instead. No Gemini call occurs on startup. Tests mock the official SDK.
