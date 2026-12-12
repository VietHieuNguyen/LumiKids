import asyncio
import json
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from google.genai import types
from pydantic import SecretStr, ValidationError

from app.assessment_draft import DRAFT_SCHEMA, DraftEvidence, DraftRequest, build_draft_prompt, check_draft_text, generate_draft
from app.config import Settings, get_settings
from app.gateway import AiFailure
from app.main import app

TOKEN = 'test-only-internal-token-1234567890'


def settings() -> Settings:
    return Settings(_env_file=None, gemini_api_key=SecretStr('not-a-real-api-key'), ai_service_token=SecretStr(TOKEN))


def request(level: str = 'LEVEL_1') -> DraftRequest:
    return DraftRequest.model_validate({
        'requestId': str(uuid4()),
        'evidence': {'level': level, 'criterionLabel': 'Chỉ số 46: sắp xếp theo quy tắc', 'ageGroup': '5-6'},
        'attempt': 1,
    })


def fake_client(text: str) -> MagicMock:
    response = SimpleNamespace(
        text=text,
        candidates=[SimpleNamespace(finish_reason=types.FinishReason.STOP)],
        prompt_feedback=None,
        usage_metadata=None,
        model_version='test-model',
    )
    client = MagicMock()
    client.models.generate_content = AsyncMock(return_value=response)
    holder = MagicMock()
    holder.aio.__aenter__ = AsyncMock(return_value=client)
    holder.aio.__aexit__ = AsyncMock(return_value=False)
    return holder


def test_request_rejects_fields_outside_the_contract() -> None:
    with pytest.raises(ValidationError):
        DraftEvidence.model_validate({'level': 'LEVEL_1', 'criterionLabel': 'x', 'ageGroup': '5-6', 'childName': 'An'})


def test_prompt_carries_only_level_label_and_age_group() -> None:
    prompt = build_draft_prompt(request().evidence)
    assert 'LEVEL_1' in prompt and 'Chỉ số 46' in prompt and '5-6' in prompt
    assert 'session' not in prompt.lower() and 'ScoreCS' not in prompt


def test_schema_allows_only_opener_and_hint() -> None:
    assert DRAFT_SCHEMA['required'] == ['opener', 'hint']
    assert DRAFT_SCHEMA['additionalProperties'] is False


def test_digits_in_model_text_are_rejected() -> None:
    with pytest.raises(AiFailure):
        check_draft_text({'opener': 'Bé làm 5 lượt.', 'hint': 'Chơi lại.'})
    with pytest.raises(AiFailure):
        check_draft_text({'opener': 'Bé hào hứng cùng các bạn.', 'hint': 'Chơi lại.'})
    check_draft_text({'opener': 'Bé đã tham gia.', 'hint': 'Chơi lại ở mức dễ.'})


def test_generate_draft_returns_checked_fields() -> None:
    body = json.dumps({'opener': 'Bé đã tham gia hoạt động.', 'hint': 'Cho bé chơi lại ở mức dễ.'})
    with patch('app.assessment_draft.genai.Client', return_value=fake_client(body)):
        result = asyncio.run(generate_draft(request(), settings()))
    assert result == {'opener': 'Bé đã tham gia hoạt động.', 'hint': 'Cho bé chơi lại ở mức dễ.', 'promptVersion': 'assessment-draft-v2'}


def test_generate_draft_rejects_extra_fields_from_model() -> None:
    body = json.dumps({'opener': 'Bé đã tham gia.', 'hint': 'Chơi lại.', 'score': 'x'})
    with patch('app.assessment_draft.genai.Client', return_value=fake_client(body)):
        with pytest.raises(AiFailure) as failure:
            asyncio.run(generate_draft(request(), settings()))
    assert failure.value.code == 'AI_OUTPUT_INVALID'


def test_endpoint_requires_the_internal_token() -> None:
    app.dependency_overrides[get_settings] = settings
    try:
        client = TestClient(app)
        payload = {'requestId': str(uuid4()), 'evidence': {'level': 'LEVEL_2', 'criterionLabel': 'x', 'ageGroup': '4-5'}, 'attempt': 1}
        assert client.post('/v1/assessment-drafts', json=payload).status_code == 401
    finally:
        app.dependency_overrides.clear()
