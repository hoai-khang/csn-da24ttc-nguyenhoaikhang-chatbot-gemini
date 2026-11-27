import io
import os
import unittest
from unittest.mock import Mock, patch

os.environ.setdefault("GOOGLE_API_KEY", "offline-test")
from fastapi import HTTPException, UploadFile
from routers.chat import chat_with_file_stream, text_generator
from services import gemini_service as service
from starlette.datastructures import Headers


class ChatTests(unittest.TestCase):
    def test_reuse_session(self):
        with patch.object(service, "chat_sessions", {}), patch.object(service, "session_times", {}), patch.object(service, "client") as client:
            key, first = service.get_or_create_chat(None)
            self.assertEqual(service.get_or_create_chat(key), (key, first))
            client.chats.create.assert_called_once()

    def test_invalid_files(self):
        for mime, data, expected in [
            ("text/plain", bytes(10 * 1024 * 1024 + 1), 413),
            ("application/vnd.openxmlformats-officedocument.wordprocessingml.document", b"broken", 422),
        ]:
            upload = UploadFile(io.BytesIO(data), headers=Headers({"content-type": mime}))
            with self.assertRaises(HTTPException) as raised:
                chat_with_file_stream("test", "chat", None, upload)
            self.assertEqual(raised.exception.status_code, expected)

    def test_interrupted_stream(self):
        def broken_stream():
            raise ConnectionError()
            yield
        stream = text_generator(Mock(text="first"), broken_stream())
        self.assertEqual(next(stream), "first")
        with self.assertRaises(ConnectionError):
            next(stream)
