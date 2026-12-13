import hmac
import logging
import time
from collections.abc import Awaitable, Callable
from typing import Annotated
from uuid import UUID

from fastapi import Depends, FastAPI, Header, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from .config import Settings, get_settings
from .contracts import GenerationRequest
from .assessment_draft import DraftRequest, generate_draft
from .gateway import AiFailure, ModelMetadata, generate
from .lesson_plan import (
    PROMPT_VERSION as LESSON_PROMPT_VERSION, LessonDraftRequest, LessonRewriteRequest, generate_lesson_draft,
    generate_lesson_rewrite,
)

logger = logging.getLogger('uvicorn.error')
app = FastAPI(title='LumiKids internal AI gateway', version='1.0.0', docs_url=None, redoc_url=None)


class BodyLimit:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope['type'] != 'http':
            await self.app(scope, receive, send)
            return
        chunks = []
        size = 0
        while True:
            message = await receive()
            if message['type'] == 'http.disconnect':
                return
            size += len(message.get('body', b''))
            if size > 262144:
                await JSONResponse({'error': {'code': 'AI_CONTRACT_INVALID', 'retryable': False}}, status_code=413)(scope, receive, send)
                return
            chunks.append(message)
            if not message.get('more_body', False):
                break

        async def replay() -> dict:
            if chunks:
                return chunks.pop(0)
            return await receive()

        await self.app(scope, replay, send)


app.add_middleware(BodyLimit)


async def authorize(
    settings: Annotated[Settings, Depends(get_settings)],
    authorization: Annotated[str | None, Header()] = None,
) -> Settings:
    token = settings.ai_service_token.get_secret_value()
    if len(token) < 32:
        raise AiFailure('AI_NOT_CONFIGURED', status=503)
    if not authorization or not hmac.compare_digest(authorization.encode(), f'Bearer {token}'.encode()):
        raise AiFailure('AI_PROVIDER_CONFIG_ERROR', status=401)
    return settings


@app.exception_handler(AiFailure)
async def handle_failure(_request: Request, error: AiFailure) -> JSONResponse:
    body: dict = {'code': error.code, 'retryable': error.retryable}
    if error.diagnostic is not None:
        body['diagnostic'] = error.diagnostic
    if error.usage is not None:
        body['usage'] = error.usage
    body.update(error.model_metadata)
    return JSONResponse({'error': body}, status_code=error.status)


@app.exception_handler(RequestValidationError)
async def handle_validation(_request: Request, _error: RequestValidationError) -> JSONResponse:
    # FastAPI's default validation error echoes the body; do not expose teacher metadata.
    return JSONResponse({'error': {'code': 'AI_CONTRACT_INVALID', 'retryable': False}}, status_code=422)


@app.get('/health')
async def health() -> dict[str, str]:
    return {'status': 'ok'}


@app.post('/v1/game-generation')
async def generate_game(request: GenerationRequest, settings: Annotated[Settings, Depends(authorize)]) -> dict:
    started = time.monotonic()
    status = 'OK'
    usage: dict = {}
    model_metadata: ModelMetadata = {}
    try:
        result = await generate(request, settings, usage, model_metadata)
        return {'requestId': str(request.request_id), 'gameContent': result, 'model': settings.gemini_model, 'usage': usage or None, **model_metadata}
    except AiFailure as error:
        status = error.code
        error.usage = usage or None
        error.model_metadata = model_metadata
        raise
    except Exception:
        status = 'AI_PROVIDER_ERROR'
        # No raw SDK exception/trace logging: provider payloads can contain credentials.
        failure = AiFailure('AI_PROVIDER_ERROR')
        failure.usage = usage or None
        failure.model_metadata = model_metadata
        raise failure from None
    finally:
        logger.info('requestId=%s gameType=%s durationMs=%d status=%s attempt=%d', request.request_id,
                    request.game_type, (time.monotonic() - started) * 1000, status, request.attempt)


@app.post('/v1/assessment-drafts')
async def draft_assessment(request: DraftRequest, settings: Annotated[Settings, Depends(authorize)]) -> dict:
    started = time.monotonic()
    status = 'OK'
    usage: dict = {}
    model_metadata: ModelMetadata = {}
    try:
        result = await generate_draft(request, settings, usage, model_metadata)
        return {'requestId': str(request.request_id), 'draft': result, 'usage': usage or None, **model_metadata}
    except AiFailure as error:
        status = error.code
        error.usage = usage or None
        error.model_metadata = model_metadata
        raise
    except Exception:
        status = 'AI_PROVIDER_ERROR'
        failure = AiFailure('AI_PROVIDER_ERROR')
        failure.usage = usage or None
        failure.model_metadata = model_metadata
        raise failure from None
    finally:
        logger.info('requestId=%s kind=assessment-draft durationMs=%d status=%s attempt=%d', request.request_id,
                    (time.monotonic() - started) * 1000, status, request.attempt)


async def run_lesson_call(kind: str, request_id: UUID, attempt: int,
                          call: Callable[[dict, ModelMetadata], Awaitable[dict]]) -> dict:
    started = time.monotonic()
    status = 'OK'
    usage: dict = {}
    model_metadata: ModelMetadata = {}
    try:
        content = await call(usage, model_metadata)
        return {'requestId': str(request_id), 'content': content, 'promptVersion': LESSON_PROMPT_VERSION, 'usage': usage or None, **model_metadata}
    except AiFailure as error:
        status = error.code
        error.usage = usage or None
        error.model_metadata = model_metadata
        raise
    except Exception:
        status = 'AI_PROVIDER_ERROR'
        # No raw SDK exception/trace logging: provider payloads can contain credentials.
        failure = AiFailure('AI_PROVIDER_ERROR')
        failure.usage = usage or None
        failure.model_metadata = model_metadata
        raise failure from None
    finally:
        logger.info('requestId=%s kind=%s promptVersion=%s durationMs=%d status=%s attempt=%d', request_id, kind,
                    LESSON_PROMPT_VERSION, (time.monotonic() - started) * 1000, status, attempt)


@app.post('/v1/lesson-plan-drafts')
async def draft_lesson_plan(request: LessonDraftRequest, settings: Annotated[Settings, Depends(authorize)]) -> dict:
    return await run_lesson_call('lesson-plan-draft', request.request_id, request.attempt,
                                 lambda usage, metadata: generate_lesson_draft(request, settings, usage, metadata))


@app.post('/v1/lesson-section-rewrites')
async def rewrite_lesson_section(request: LessonRewriteRequest,
                                 settings: Annotated[Settings, Depends(authorize)]) -> dict:
    return await run_lesson_call('lesson-section-rewrite', request.request_id, request.attempt,
                                 lambda usage, metadata: generate_lesson_rewrite(request, settings, usage, metadata))
