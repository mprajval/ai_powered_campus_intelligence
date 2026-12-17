import httpx2
from google import genai
from google.genai import types

from app.routers import ai


def test_gemini_aq_key_uses_api_key_header_without_bearer(monkeypatch):
    api_key = "AQ-placeholder-for-test"
    captured_headers = {}
    sdk_client = genai.Client

    def handle_request(request):
        captured_headers["api_key"] = (
            request.headers.get("x-goog-api-key") == api_key
        )
        captured_headers["authorization"] = "authorization" in request.headers
        return httpx2.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {
                            "parts": [{"text": "Test response"}],
                            "role": "model",
                        },
                        "finishReason": "STOP",
                        "index": 0,
                    }
                ],
                "modelVersion": "gemini-3.5-flash-lite",
            },
        )

    def client_with_mock_transport(*, api_key):
        http_client = httpx2.Client(
            transport=httpx2.MockTransport(handle_request)
        )
        return sdk_client(
            api_key=api_key,
            http_options=types.HttpOptions(httpx_client=http_client),
        )

    monkeypatch.setattr(
        ai.gemini_service.settings,
        "gemini_api_key",
        api_key,
    )
    monkeypatch.setattr(
        genai,
        "Client",
        client_with_mock_transport,
    )

    assert ai.gemini_service.generate("Test prompt") == "Test response"
    assert captured_headers == {"api_key": True, "authorization": False}
