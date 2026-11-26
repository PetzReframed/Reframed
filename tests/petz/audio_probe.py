"""Browser fixture for testing Petz sound with generated PCM samples."""

from pathlib import Path
from urllib.parse import urlsplit

WEB = Path(__file__).resolve().parents[2] / "web"
FIXTURE = Path(__file__).with_name("browser-audio-fixture.mjs")


def open_audio_page(page, origin):
    def route(request):
        path = urlsplit(request.request.url).path
        if path == "/":
            request.fulfill(content_type="text/html", body="<button>Activate audio</button>")
            return
        if path == "/tests/petz/browser-audio-fixture.mjs":
            file = FIXTURE
        elif path.startswith("/web/"):
            file = (WEB / path[5:]).resolve()
            if not file.is_relative_to(WEB) or file.suffix not in {".js", ".json"} or not file.is_file():
                request.fulfill(status=404, body="Missing audio test resource")
                return
        else:
            request.fulfill(status=404, body="Missing audio test resource")
            return
        mime = "application/json" if file.suffix == ".json" else "text/javascript"
        request.fulfill(content_type=mime, body=file.read_bytes())

    page.route(origin + "/**", route)
    page.goto(origin)
