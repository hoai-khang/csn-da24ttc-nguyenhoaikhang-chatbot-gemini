import json
import unittest
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient
from google import genai
from google.genai import types

from main import app
from services import gemini_service as service
from gemini_case_budget import CaseBudget


class SameSessionTests(unittest.TestCase):
    def test_two_turns_share_open_client_and_original_session(self):
        budgets = [CaseBudget(), CaseBudget()]
        requests = []
        replies = ["RAM và ROM", "RAM mất dữ liệu khi tắt nguồn."]

        def respond(request):
            index = len(requests)
            requests.append(json.loads(request.content))
            chunk = {"candidates": [{"content": {
                "role": "model", "parts": [{"text": replies[index]}]
            }, "finishReason": "STOP"}]}
            return httpx.Response(200, text=f"data: {json.dumps(chunk)}\n\n",
                                  headers={"Content-Type": "text/event-stream"})

        def before(request):
            budgets[len(requests)].before(request)

        def after(response):
            budgets[len(requests) - 1].after(response)

        with httpx.Client(transport=httpx.MockTransport(respond),
                          event_hooks={"request": [before], "response": [after]}) as http:
            options = types.HttpOptions(
                httpx_client=http, retry_options=types.HttpRetryOptions(attempts=1)
            )
            with genai.Client(api_key="offline", http_options=options) as sdk, TestClient(app) as api:
                with patch.object(service, "client", sdk), patch.object(service, "chat_sessions", {}), patch.object(service, "session_times", {}):
                    first = api.post("/chat/stream", json={"message": "So sánh RAM và ROM"})
                    self.assertEqual(first.text, replies[0])
                    session_id = first.headers["X-Session-Id"]
                    second = api.post("/chat/stream", json={
                        "message": "Loại nào mất dữ liệu khi tắt nguồn?",
                        "session_id": session_id,
                    })

        self.assertEqual(second.headers["X-Session-Id"], session_id)
        self.assertEqual(second.text, replies[1])
        self.assertEqual([c["role"] for c in requests[1]["contents"]], ["user", "model", "user"])
        self.assertEqual(requests[1]["contents"][1]["parts"][0]["text"], replies[0])
        self.assertEqual([b.events for b in budgets], [[{"step": "generate", "status": 200}]] * 2)
