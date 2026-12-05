import unittest
import httpx
from google import genai
from google.genai import errors, types
from gemini_case_budget import CaseBudget


class GeminiBudgetTests(unittest.TestCase):
    def test_sdk_error_is_counted_and_repeat_is_blocked(self):
        budget = CaseBudget()
        calls = []
        def unavailable(request):
            calls.append(request)
            return httpx.Response(503, json={"error": {"code": 503, "message": "Offline fixture"}})
        with httpx.Client(transport=httpx.MockTransport(unavailable),
                          event_hooks={"request": [budget.before], "response": [budget.after]}) as http:
            with genai.Client(api_key="offline", http_options=types.HttpOptions(
                    httpx_client=http, retry_options=types.HttpRetryOptions(attempts=1))) as sdk:
                for error in (errors.ServerError, RuntimeError):
                    with self.assertRaises(error):
                        list(sdk.models.generate_content_stream(model="gemini-3.5-flash-lite", contents="test"))
        self.assertEqual(len(calls), 1)
        self.assertEqual(budget.events, [{"step": "generate", "status": 503}])

    def test_upload_steps_are_separate(self):
        budget = CaseBudget(allow_upload=True)
        for command in ("start", "upload, finalize"):
            req = httpx.Request("POST", "https://generativelanguage.googleapis.com/upload/v1beta/files",
                                headers={"x-goog-upload-command": command})
            budget.before(req)
            budget.after(httpx.Response(200))
            with self.assertRaises(RuntimeError):
                budget.before(req)
        self.assertEqual(budget.events, [{"step": "start", "status": 200},
                                         {"step": "upload,finalize", "status": 200}])
