"""Per-case Gemini HTTP budget for sequential tests; inject via HttpOptions.httpx_client."""
class CaseBudget:
    def __init__(self, allow_upload=False):
        self.steps = ["start", "upload,finalize", "generate"] if allow_upload else ["generate"]
        self.events = []

    def before(self, request):
        step = request.headers.get("x-goog-upload-command", "").replace(" ", "")
        if request.url.path.endswith((":streamGenerateContent", ":generateContent")):
            step = "generate"
        index = len(self.events)
        if (request.method != "POST" or request.url.host != "generativelanguage.googleapis.com"
                or index >= len(self.steps) or step != self.steps[index]):
            raise RuntimeError("Unexpected Gemini request or retry blocked")
        self.events.append({"step": step, "status": None})

    def after(self, response):
        self.events[-1]["status"] = response.status_code
