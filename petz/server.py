"""Local-only development server. Not a public production HTTP server."""

from __future__ import annotations

import argparse
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import logging
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from petz.assets import MAX_FRAME_TRACE, AssetError, AssetStore
from petz.audio import AUDIO_ROOT, SoundLibrary
from petz.import_assets import ASSET_ROOT, load_project_assets
from petz.scp import ScriptLibrary
from petz.textures import TEXTURE_ROOT, TextureLibrary

WEB_ROOT = Path(__file__).resolve().parent.parent / "web"
STATIC = {"/": ("index.html", "text/html; charset=utf-8"),
          "/app.js": ("app.js", "text/javascript; charset=utf-8"),
          "/renderer.js": ("renderer.js", "text/javascript; charset=utf-8"),
          "/motion.js": ("motion.js", "text/javascript; charset=utf-8"),
          "/audio.js": ("audio.js", "text/javascript; charset=utf-8"),
          "/scripts": ("scripts.html", "text/html; charset=utf-8"),
          "/scripts.js": ("scripts.js", "text/javascript; charset=utf-8"),
          "/textures": ("textures.html", "text/html; charset=utf-8"),
          "/textures.js": ("textures.js", "text/javascript; charset=utf-8"),
          "/texture-placement.js": ("texture-placement.js", "text/javascript; charset=utf-8"),
          "/texture-orientation.js": ("texture-orientation.js", "text/javascript; charset=utf-8"),
          "/texture-body.js": ("texture-body.js", "text/javascript; charset=utf-8"),
          "/script-vm.js": ("script-vm.js", "text/javascript; charset=utf-8"),
          "/transitions.js": ("transitions.js", "text/javascript; charset=utf-8"),
          "/tests/scripts": (WEB_ROOT.parent / "tests" / "scripts.html", "text/html; charset=utf-8"),
          "/tests/script-vm.test.js": (WEB_ROOT.parent / "tests" / "script-vm.test.js", "text/javascript; charset=utf-8"),
          "/tests/renderer": (WEB_ROOT.parent / "tests" / "renderer.html", "text/html; charset=utf-8"),
          "/tests/renderer.test.js": (WEB_ROOT.parent / "tests" / "renderer.test.js", "text/javascript; charset=utf-8"),
          "/style.css": ("style.css", "text/css; charset=utf-8")}
LOG = logging.getLogger("petz")

class RequestError(ValueError):
    """Invalid HTTP query parameters."""


def query_value(query: dict[str, list[str]], key: str) -> str | None:
    values = query.get(key)
    if values is None:
        return None
    if len(values) != 1 or not values[0]:
        raise RequestError(f"{key} must have exactly one non-empty value")
    return values[0]


def query_integer(query: dict[str, list[str]], key: str) -> int | None:
    value = query_value(query, key)
    if value is None:
        return None
    if not value.isascii() or not value.isdigit() or len(value) > 8:
        raise RequestError(f"{key} must be a non-negative integer of at most 8 digits")
    return int(value)


def handler_for(store: AssetStore, audio_root: Path = AUDIO_ROOT,
                texture_root: Path = TEXTURE_ROOT) -> type[BaseHTTPRequestHandler]:
    scripts = ScriptLibrary(store)
    sounds = SoundLibrary(store, audio_root)
    textures = TextureLibrary(store, texture_root)

    class Handler(BaseHTTPRequestHandler):
        def send_data(self, status: int, body: bytes, content_type: str) -> None:
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Security-Policy",
                             "default-src 'self'; img-src 'self' blob:; "
                             "script-src 'self'; style-src 'self'; object-src 'none'; "
                             "frame-ancestors 'none'; base-uri 'none'")
            self.end_headers()
            self.wfile.write(body)

        def send_json(self, status: int, payload: dict) -> None:
            self.send_data(status, json.dumps(payload).encode(), "application/json")

        def do_POST(self) -> None:
            self.close_connection = True
            parsed = urlsplit(self.path)
            prefix = "/api/frames/"
            breed_id = parsed.path.removeprefix(prefix)
            if not parsed.path.startswith(prefix) or breed_id not in store.breeds:
                self.send_json(404, {"error": "Unknown frame endpoint or breed"})
                return
            try:
                lengths = self.headers.get_all("Content-Length", [])
                if (len(lengths) != 1 or not lengths[0].isascii() or not lengths[0].isdigit()
                        or len(lengths[0]) > 6 or not 0 < int(lengths[0]) <= 65536
                        or self.headers.get("Transfer-Encoding")):
                    raise RequestError("Frame request requires a single Content-Length of 1 to 65536 bytes")
                if self.headers.get_content_type() != "application/json":
                    raise RequestError("Frame request requires application/json")
                self.connection.settimeout(5)
                try:
                    payload = json.loads(self.rfile.read(int(lengths[0])))
                except (ValueError, RecursionError) as exc:
                    raise RequestError("Invalid frame request JSON") from exc
                if not isinstance(payload, dict) or set(payload) != {"frameIds"}:
                    raise RequestError("Frame request must contain only frameIds")
                frames = payload["frameIds"]
                if (not isinstance(frames, list) or not 1 <= len(frames) <= MAX_FRAME_TRACE
                        or any(type(frame) is not int or not 0 <= frame < 0x40000000 for frame in frames)):
                    raise RequestError(f"frameIds must contain 1 to {MAX_FRAME_TRACE} non-negative frame integers")
                self.send_json(200, store.model(breed_id, frame_ids=frames))
            except RequestError as exc:
                LOG.warning("Invalid frame request: %s", exc)
                self.send_json(400, {"error": str(exc)})
            except AssetError as exc:
                LOG.warning("Frame request failed: %s", exc)
                self.send_json(422, {"error": str(exc)})
            except TimeoutError:
                LOG.warning("Frame request body timed out")
                self.send_json(408, {"error": "Frame request body timed out"})
            except OSError:
                LOG.exception("Could not read requested frame assets")
                self.send_json(500, {"error": "Could not read requested frame assets; see server log"})

        def do_GET(self) -> None:
            parsed = urlsplit(self.path)
            try:
                if parsed.path in STATIC:
                    filename, content_type = STATIC[parsed.path]
                    self.send_data(200, (WEB_ROOT / filename).read_bytes(), content_type)
                elif parsed.path == "/api/health":
                    self.send_json(200, {"status": "ok", "mode": "native-browser-prototype"})
                elif parsed.path == "/api/catalog":
                    self.send_json(200, store.catalog())
                elif parsed.path.startswith("/api/age-scales/"):
                    breed_id = parsed.path.removeprefix("/api/age-scales/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    if parsed.query:
                        raise RequestError("Age scale metadata does not accept query parameters")
                    self.send_json(200, store.age_scales(breed_id))
                elif parsed.path.startswith("/api/texture-model/"):
                    breed_id = parsed.path.removeprefix("/api/texture-model/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    animation = query_integer(parse_qs(parsed.query, keep_blank_values=True), "animation")
                    if animation is None:
                        raise RequestError("Texture body preview requires animation")
                    self.send_json(200, store.texture_model(breed_id, animation))
                elif parsed.path.startswith("/api/orientation/"):
                    breed_id = parsed.path.removeprefix("/api/orientation/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    query = parse_qs(parsed.query, keep_blank_values=True)
                    animation = query_integer(query, "animation")
                    ball = query_integer(query, "ball")
                    if animation is None or ball is None:
                        raise RequestError("Raw orientation requires animation and ball")
                    self.send_json(200, store.orientation(breed_id, animation, ball))
                elif parsed.path.startswith(("/api/textures/", "/api/texture/")):
                    prefix = "/api/textures/" if parsed.path.startswith("/api/textures/") else "/api/texture/"
                    breed_id = parsed.path.removeprefix(prefix)
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    if prefix == "/api/textures/":
                        self.send_json(200, textures.describe(breed_id))
                    else:
                        query = parse_qs(parsed.query, keep_blank_values=True)
                        index = query_integer(query, "index")
                        color = query_integer(query, "color")
                        if index is None:
                            raise RequestError("Texture request requires index")
                        _, png = textures.clip(breed_id, index, color)
                        self.send_data(200, png, "image/png")
                elif parsed.path.startswith(("/api/sounds/", "/api/audio/")):
                    prefix = "/api/sounds/" if parsed.path.startswith("/api/sounds/") else "/api/audio/"
                    breed_id = parsed.path.removeprefix(prefix)
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    index = query_integer(parse_qs(parsed.query, keep_blank_values=True), "id")
                    if index is None:
                        raise RequestError("Sound request requires id")
                    metadata, pcm = sounds.clip(breed_id, index)
                    if prefix == "/api/sounds/":
                        self.send_json(200, metadata)
                    else:
                        self.send_data(200, pcm, "audio/wav")
                elif parsed.path.startswith(("/api/scripts/", "/api/motion/")):
                    prefix = "/api/scripts/" if parsed.path.startswith("/api/scripts/") else "/api/motion/"
                    breed_id = parsed.path.removeprefix(prefix)
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    query = parse_qs(parsed.query, keep_blank_values=True)
                    source = query_value(query, "source")
                    action = query_integer(query, "action")
                    script = query_integer(query, "script")
                    if (action is not None and source is None) or (script is not None and action is None):
                        raise RequestError("Action requires source; script requires action")
                    if parsed.path.startswith("/api/motion/"):
                        if source is None or action is None:
                            raise RequestError("Motion preview requires source and action")
                        self.send_json(200, scripts.preview(breed_id, source, action, script or 0))
                    else:
                        self.send_json(200, scripts.describe(breed_id, source, action, script or 0))
                elif parsed.path.startswith("/api/breeds/"):
                    breed_id = parsed.path.removeprefix("/api/breeds/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    query = parse_qs(parsed.query)
                    raw_animation = query.get("animation", ["0"])
                    if len(raw_animation) != 1 or not raw_animation[0].isascii() or not raw_animation[0].isdigit():
                        self.send_json(400, {"error": "Animation must be a non-negative integer"})
                        return
                    if len(raw_animation[0]) > 4:
                        self.send_json(400, {"error": "Animation index is too large"})
                        return
                    self.send_json(200, store.model(breed_id, int(raw_animation[0])))
                elif parsed.path.startswith("/api/scenes/"):
                    scene_id = parsed.path.removeprefix("/api/scenes/")
                    if scene_id not in store.scenes:
                        self.send_json(404, {"error": "Unknown scene"})
                        return
                    self.send_data(200, store.scene(scene_id), "image/bmp")
                else:
                    self.send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
            except RequestError as exc:
                LOG.warning("Invalid request: %s", exc)
                self.send_json(400, {"error": str(exc)})
            except AssetError as exc:
                LOG.warning("Asset request failed: %s", exc)
                self.send_json(422, {"error": str(exc)})
            except OSError:
                LOG.exception("Could not read a required local file")
                self.send_json(500, {"error": "Could not read a required local file; see server log"})

        def log_message(self, format: str, *args: object) -> None:
            LOG.info("%s %s", self.client_address[0], format % args)

    return Handler


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--game-dir", type=Path, help="Explicit research mode: read an original installation")
    source.add_argument("--assets-dir", type=Path, default=ASSET_ROOT, help="Self-contained project assets (default)")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    try:
        store = AssetStore(args.game_dir) if args.game_dir else load_project_assets(args.assets_dir)
        audio_root = AUDIO_ROOT if args.game_dir else args.assets_dir / "audio"
        texture_root = TEXTURE_ROOT if args.game_dir else args.assets_dir / "textures"
        server = ThreadingHTTPServer(("127.0.0.1", args.port), handler_for(store, audio_root, texture_root))
    except (OSError, AssetError) as exc:
        parser.exit(1, f"Cannot start Petz prototype: {exc}\n")
    LOG.info("Assets: %s (%s)", store.root, "original-install research mode" if args.game_dir else "project-local")
    LOG.info("Open http://127.0.0.1:%s in Edge.", args.port)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        LOG.info("Stopping server")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
