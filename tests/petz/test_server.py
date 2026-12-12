import json
from base64 import b64decode
from copy import deepcopy
from hashlib import sha256
from contextlib import ExitStack
from pathlib import Path
import socket
import os
import re
import struct
import threading
import tempfile
import unittest
from unittest.mock import Mock, patch
from tests.petz.built_pets import pet_files
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from urllib.parse import urljoin

from server.petz.assets import AssetError, AssetStore, animation_directory, animation_frames, animation_size_changes
from server.shared.server import PetzHTTPServer, handler_for, STATIC, WEB_ROOT
from server.petz.textures import TextureLibrary


class TestStore:
    breeds = {"cat-test": ("cat", Path("example.cat"))}
    scenes = {"scene-test": Path("example.env")}

    def catalog(self):
        return {"breeds": [], "scenes": []}

    def model(self, breed_id, animation=0, *, frame_ids=None, variation_seed=None):
        source = {"source": {"variationSeed": variation_seed}} if variation_seed is not None else {}
        if frame_ids is not None:
            if 99999 in frame_ids:
                raise AssetError("Frame index out of range")
            return {"frameIds": frame_ids, **source}
        if animation > 10:
            raise AssetError("Animation index out of range")
        return {"animation": animation, **source}

    def scene(self, scene_id):
        return b"BM-test"

    def foot_sprite(self, code):
        if code not in ("C1", "D1", "G1", "S1", "W1"):
            raise AssetError("Unsupported native foot sprite code")
        return {"code": code, "sequence": "FootA", "frames": []}

    def orientation(self, breed_id, animation, ball):
        if animation > 10 or ball >= 67:
            raise AssetError("Raw orientation out of range")
        return {"animation": animation, "ball": ball, "rotations": [[-128, 0, 127]]}

    def raw_frame_directory(self, breed_id):
        return {"ballCount": 1, "groupCount": 1, "frameCount": 1, "encoded": "Rml4dHVyZQ=="}

    def raw_frame_data(self, breed_id, animation):
        if animation > 10:
            raise AssetError("Raw animation out of range")
        return {"animation": animation, "ballCount": 1, "frameOffsets": [84], "encoded": "Rml4dHVyZQ=="}

    def texture_model(self, breed_id, animation, *, variation_seed=None):
        if animation > 10:
            raise AssetError("Animation out of range")
        return {**self.model(breed_id, animation, variation_seed=variation_seed),
                "frameRotations": [[[-128, 0, 127]]]}

    def age_scales(self, breed_id, *, variation_seed=None):
        return {"scope": "scales-only", "adult": {"points": 110, "balls": 110},
                **({"source": {"variationSeed": variation_seed}} if variation_seed is not None else {}),
                "juvenile": {"points": 87, "balls": 96}}

    def age_anatomy(self, breed_id, *, variation_seed=None):
        return {**self.age_scales(breed_id, variation_seed=variation_seed), "scope": "partial-anatomy", "anatomy": {}}

    def individual_model(self, breed_id, adult, juvenile, animation=0, *, frame_ids=None):
        if not isinstance(adult, str) or not isinstance(juvenile, str) or not adult or not juvenile:
            raise AssetError("Unsupported individual LNZ")
        return {"source": "individual", **self.model(breed_id, animation, frame_ids=frame_ids)}, ["hair.bmp 1 256 256"]

    def individual_raw_resources(self, breed_id, resource_frame_ids):
        return {"directory": self.raw_frame_directory(breed_id), "groups": [self.raw_frame_data(breed_id, 0)]}


class ServerTests(unittest.TestCase):
    def test_source_modules_added_after_the_route_index_load(self):
        with patch.dict(STATIC):
            for route in ("/petz/native-application-page.js", "/petz/editor/ball-editor.js",
                          "/shared/browser-application-menu-platform.js"):
                del STATIC[route]
                with self.subTest(route=route), self.fetch(route) as response:
                    self.assertEqual(response.headers.get_content_type(), "text/javascript")
                    self.assertEqual(response.read(), (WEB_ROOT / route[1:]).read_bytes())
            for route in ("/petz/module-that-does-not-exist.js", "/petz/editor/../native-application-page.js",
                          "/shared/../petz/native-application-page.js", "/petz/editor//ball-editor.js",
                          "/petz/editor/ball-editor.js/extra.js"):
                with self.subTest(route=route), self.fetch(route) as response:
                    self.assertEqual(response.status, 404)

    def test_desktop_area_modules_are_served_to_game_startup(self):
        for name in ('desktop-screen-saver', 'desktop-showcase-storage', 'native-desktop-area', 'native-screen-saver-area'):
            path = f'petz/{name}.js'
            with self.subTest(path=path), self.fetch('/' + path) as response:
                self.assertEqual(response.headers.get_content_type(), 'text/javascript')
                self.assertEqual(response.read(), (WEB_ROOT / path).read_bytes())

    def test_restored_room_art_uses_the_shipped_inventory(self):
        root = WEB_ROOT.parent / 'resources' / 'restored-rooms'
        if not (root / 'rooms.json').is_file():
            self.skipTest('The converted room assets are absent from this checkout')
        for room, filename, mime in [
            ('Beach', 'BEACH.jxl', 'image/jxl'),
            ('Clothes Closet', 'CCLO.spr', 'application/octet-stream'),
            ('Adoption Center', 'ADOPTIONCENTER.srf', 'application/octet-stream'),
            ('South Seas IslandTrn', 'SOUTHSEASTRN.json', 'application/json'),
            ('Gypsy CircusTrn', 'ORGAN01.pzsf', 'application/octet-stream'),
            ('Toy Closet', '1003.rcdata', 'application/octet-stream'),
            ('Toy Closet', 'BEVENT_TOYCLOSET.txt', 'text/plain'),
        ]:
            url = '/petz/restored-rooms/' + room.replace(' ', '%20') + '/' + filename
            with self.subTest(url=url), self.fetch(url) as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(response.headers.get_content_type(), mime)
                self.assertEqual(response.read(), (root / room / filename).read_bytes())
        for name in ('Beach/UNKNOWN.spr', 'Beach/BEACH.jxl?name=anything', 'Beach/%2e%2e%2frooms.json', 'rooms.json'):
            with self.fetch('/petz/restored-rooms/' + name) as response:
                self.assertEqual(response.status, 404)

    def test_restored_family_room_serves_only_the_exported_art(self):
        url = "/api/restored-family-room-art"
        with patch.dict(os.environ, PETZ_RESTORED_ROOM_ART=""), self.fetch(url) as response:
            self.assertEqual(response.status, 404)
        with tempfile.TemporaryDirectory() as folder, patch.dict(os.environ, PETZ_RESTORED_ROOM_ART=folder):
            room = Path(folder) / "Family Room"
            room.mkdir()
            (room / "FAMILYROOM.jxl").write_bytes(b"image")
            (room / "FAMILYROOM.json").write_text('{"bpp":8}', encoding="utf-8")
            (room / "unlisted.spr").write_bytes(b"private")
            expected = {}
            for prop in ("FIRE", "LAIR_A", "LAIR_B", "SEAT", "WINDOWA"):
                for kind in ("SPR", "FLH"):
                    name = "FAMILYROOM_" + prop
                    filename = f"{name}.{kind.lower()}"
                    expected[name, kind] = filename.encode("ascii")
                    (room / filename).write_bytes(expected[name, kind])
            with self.fetch(url) as response:
                self.assertEqual(response.status, 200)
                packet = json.load(response)
            self.assertEqual(b64decode(packet["backdrop"]["image"]), b"image")
            self.assertEqual(packet["backdrop"]["recipe"], {"bpp": 8})
            self.assertEqual(len(packet["films"]), len(expected))
            self.assertEqual({(row["name"], row["type"]): b64decode(row["encoded"]) for row in packet["films"]}, expected)
            for suffix, status in (("?path=unlisted.spr", 400), ("/unlisted.spr", 404)):
                with self.subTest(suffix=suffix), self.fetch(url + suffix) as response:
                    self.assertEqual(response.status, status)
            (room / "FAMILYROOM_FIRE.spr").unlink()
            with self.fetch(url) as response:
                self.assertEqual(response.status, 422)

    def test_portrait_coverage_modules_are_served_to_game_startup(self):
        for name in ('browser-pet-portrait-store', 'native-pet-portrait-coverage'):
            path = f'petz/{name}.js'
            with self.subTest(path=path), self.fetch('/' + path) as response:
                self.assertEqual(response.headers.get_content_type(), 'text/javascript')
                self.assertEqual(response.read(), (WEB_ROOT / path).read_bytes())

    def test_keybind_settings_module_is_served(self):
        with self.fetch('/petz/browser-keybind-settings.js') as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(response.headers.get_content_type(), 'text/javascript')
            self.assertEqual(response.read(), (WEB_ROOT / 'petz' / 'browser-keybind-settings.js').read_bytes())

    def test_native_startup_import_dependencies_are_served(self):
        staged_wild_west = ["/petz/native-wild-west-area-lifecycle.js", "/petz/native-wild-west-host.js", "/petz/native-wild-west-gopher.js"]
        pending = ["/petz/native-circus-room-contents.js", "/petz/native-circus-host.js", "/petz/app.js", "/petz/native-application-page.js", "/petz/browser-native-application-worker.js", "/petz/native-enchanted-box-resources.js", "/petz/native-nursery-resources.js", "/petz/native-lnz-materialized-writing.js", "/petz/native-lnz-materialized-sections.js", "/petz/native-lnz-text-output.js", "/petz/native-lnz-clothing-writing.js", "/petz/native-lnz-fur-writing.js", "/tests/petz/native-two-pet-persistence-fixture.js", "/petz/native-ballz-bitmap-rendering.js", "/petz/native-surface-dib-export.js", "/petz/browser-native-application.js", "/petz/native-application-loader.js", "/petz/native-pet-bootstrap.js", "/petz/native-breed-construction.js", "/petz/native-shell-construction.js",
                   "/petz/native-area-construction.js", "/petz/native-cursor-construction.js", "/petz/native-petz-info-owned-destruction.js",
                   "/petz/native-lnz-destruction.js", "/petz/native-shell-timer.js", "/petz/native-application-construction.js", "/petz/native-breed-load-info.js",
                   "/petz/native-banner-crt.js", "/petz/native-adoption-resources.js",
                   "/petz/native-adoption-sprite-initialization.js", "/petz/native-download-area-loading.js",
                   "/petz/native-adoption-area-initialization.js", "/petz/native-toy-resources.js", "/petz/browser-surface-platform.js",
                   "/petz/browser-message-platform.js", "/petz/browser-native-runtime-loop.js", "/shared/browser-palette-platform.js", "/petz/native-display-surface.js",
                   "/petz/native-starter-toy-factory.js", "/petz/native-download-registry.js", "/petz/native-download-loading.js", "/petz/native-toy-spawn.js", "/petz/native-toy-module-event-sound.js",
                   "/petz/native-pet-registry-loading.js", "/petz/native-pet-v2-validation.js", "/petz/native-pet-v2-conversion.js", "/petz/native-family-room-resources.js",
                   "/petz/native-family-room-construction.js", "/petz/native-family-room-initialization.js",
                   "/petz/native-family-room-toy-resources.js",
                   "/petz/native-circus-resources.js", "/petz/native-wild-west-resources.js", "/petz/native-wild-west-props.js", "/petz/native-wild-west-poster.js", "/petz/native-wild-west-hummingbird.js", "/petz/native-wild-west-area-initialization.js", "/petz/native-wild-west-area-destruction.js", "/petz/native-wild-west-room-contents.js", "/petz/native-circus-area-initialization.js", "/petz/native-circus-area-lifecycle.js", "/petz/native-circus-props.js",
                   *staged_wild_west, "/petz/native-case-construction.js", "/petz/native-case-resources.js",
                   "/petz/native-case-skin-loading.js", "/petz/native-case-skin-frames.js", "/petz/native-import-skin.js",
                   "/petz/native-case-startup.js", "/petz/native-case-toy-resources.js", "/petz/native-case-toy-factory.js",
                   "/petz/native-family-room-picture-frame.js", "/petz/native-family-room-toy-factory.js",
                   "/petz/browser-option-file-platform.js", "/shared/browser-system-time.js",
                   "/petz/native-area-case-movement.js", "/petz/native-lair-phases.js",
                   "/petz/native-family-room-toy-phases.js", "/petz/native-family-room-background-phases.js",
                   "/petz/native-toy-pickup.js",
                   "/petz/native-pet-carry-baby.js", "/petz/native-world-controller-construction.js",
                   "/petz/native-runtime-initialization.js",
                   "/petz/native-runtime-catalog-scan.js",
                   "/petz/native-application-notice.js",
                   "/petz/native-runtime-catalog-storage.js",
                   "/petz/native-alpo-event-sound.js",
                   "/petz/native-runtime-area-file-filter.js",
                   "/petz/browser-runtime-filesystem.js", "/petz/native-area-module-platform.js",
                   "/petz/browser-process-platform.js",
                   "/petz/native-shell-media-resources.js",
                   "/petz/browser-shell-bitmap-platform.js",
                   "/petz/native-runtime-module-platform.js",
                   "/petz/native-case-pet-popup.js",
                   "/petz/native-case-icon-cache.js",
                   "/petz/native-case-drop-target.js",
                   "/petz/native-family-room-watch-fire-filter.js", "/petz/native-alpo-drop-targets.js",
                   "/petz/native-plan-mark-territory.js", "/petz/native-plan-stalk-attack-sprite.js", "/petz/native-world-admission-prelude.js", "/petz/native-surface-brightness.js",
                   "/petz/native-shell-translation.js", "/petz/native-application-command-line.js",
                   "/petz/native-application-initialization.js", "/petz/native-application-main-window.js",
                   "/petz/native-application-ui-resources.js", "/petz/native-application-hidden-window.js", "/petz/native-application-icon-resources.js",
                   "/petz/native-application-window-procedure.js", "/petz/browser-cursor-platform.js",
                   "/petz/native-sprite-boundary.js", "/petz/browser-readonly-file-platform.js",
                   "/petz/native-family-room-behavior-registration.js", "/petz/native-family-room-background.js",
                   "/oddballz/phone-view.js"]
        visited = set()
        while pending:
            route = pending.pop()
            if route in visited:
                continue
            visited.add(route)
            self.assertTrue(route in STATIC, f"Missing startup module route: {route}")
            filename, content_type = STATIC[route]
            if route.endswith(".wasm"):  # a codec's WebAssembly file: served as one, never read as a script
                self.assertEqual(content_type, "application/wasm")
                self.assertEqual((WEB_ROOT / filename).read_bytes()[:4], b"\0asm", route)
                continue
            source = (WEB_ROOT / filename).read_text(encoding="utf-8")
            if route.endswith(".json"):
                self.assertIn("application/json", content_type)
                json.loads(source)
                continue
            self.assertIn("javascript", content_type)
            for dependency in re.findall(r'''\b(?:from\s*|import\(\s*|new URL\(\s*)["']([^"']+)["']''', source):
                if dependency.startswith(("./", "../", "/")):
                    pending.append(urljoin(route, dependency))
            # A vendored loader names its WebAssembly file beside itself without "./" (web/vendor/jxl_*.js).
            for dependency in re.findall(r'''\bnew URL\(\s*["']([A-Za-z0-9_.-]+\.wasm)["']\s*,\s*import\.meta\.url\s*\)''', source):
                pending.append(urljoin(route, dependency))
        # The player's pictures are kept as JPEG XL (browser-picture-keep.js): its worker and the codec are startup routes.
        for route in ("/shared/browser-picture-keep.js", "/shared/browser-picture-keep-worker.js", "/shared/browser-picture-jxl.js",
                      "/vendor/jxl_dec.js", "/vendor/jxl_dec.wasm", "/vendor/jxl_enc.js", "/vendor/jxl_enc.wasm"):
            self.assertIn(route, visited)

    @classmethod
    def setUpClass(cls):
        cls.sample_directory = tempfile.TemporaryDirectory()
        cls.sample_root = Path(cls.sample_directory.name)
        with (patch("server.shared.server.ScriptLibrary") as library, patch("server.shared.server.SoundLibrary") as sound_library,
              patch("server.shared.server.TextureLibrary") as texture_library,
              patch("server.shared.server.ToolboxAssets") as toolbox_library,
              patch("server.shared.server.CursorAssets") as cursor_library):
            cls.scripts = library.return_value
            cls.sounds = sound_library.return_value
            cls.sounds.clip.return_value = ({"id": 3, "name": "TEST"}, b"RIFF-test")
            cls.textures = texture_library.return_value
            cls.textures.describe.return_value = {"textures": []}
            cls.textures.native_resources.return_value = {"format": "native-resource-test", "resources": []}
            cls.textures.native_lnz_resources.return_value = {"format": "native-lnz-test", "resources": []}
            cls.textures.clip.return_value = ({"index": 0}, b"\x89PNG-test")
            cls.textures.individual.return_value = [{"key": "0:65", "png": "fixture"}]
            cls.toolbox = toolbox_library.return_value
            cls.toolbox.manifest.return_value = {"resources": [{"name": "CASE", "type": "SPR"}]}
            cls.toolbox.image.return_value = b"\x89PNG-toolbox-test"
            cls.cursors = cursor_library.return_value
            cls.cursors.manifest.return_value = {"format": "petz-native-cursor-v1", "frames": []}
            cls.cursors.image.return_value = b"\x89PNG-cursor-test"
            cls.scripts.describe.return_value = {"source": "species:CAT", "actionCount": 2}
            cls.scripts.preview.return_value = {"frameIds": [1, 2, 3]}
            cls.server = PetzHTTPServer(("127.0.0.1", 0), handler_for(TestStore(), pet_sample_root=cls.sample_root))
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f"http://127.0.0.1:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=5)
        cls.sample_directory.cleanup()

    def fetch(self, path, data=None, content_type="application/json"):
        try:
            request = Request(self.url + path, data=data, headers={"Content-Type": content_type})
            return urlopen(request, timeout=5)
        except HTTPError as response:
            return response

    def test_cancelled_background_response_closes_the_connection(self):
        handler_type = self.server.RequestHandlerClass
        for error in (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            with self.subTest(error=error):
                handler = Mock(spec=handler_type)
                handler.command = 'GET'
                handler.response_cache.return_value = ('no-store', None)
                handler.shared_cache.return_value = None
                handler.wfile = Mock()
                handler.wfile.write.side_effect = error()
                handler_type.send_data(handler, 200, b'wing pixels', 'image/jxl')
                handler.wfile.write.assert_called_once_with(b'wing pixels')
                self.assertIs(handler.close_connection, True)

    def test_editable_help_content_routes(self):
        with self.fetch("/content/help-menu.json") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(json.load(response)["version"], 1)
            self.assertEqual(response.headers["Cache-Control"], "no-store")
        # The Help window's own pages: their list, and each page it names.
        with self.fetch("/content/help/contents.json") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            pages = json.load(response)["pages"]
        for name in pages:
            with self.fetch(f"/content/help/{name}.md") as response:
                self.assertEqual(response.status, 200, name)
                self.assertIn("text/markdown", response.headers["Content-Type"])
                self.assertTrue(response.read().decode().startswith("# "), name)
        # The Welcome page combines dated notes live; edits show after a reload.
        with self.fetch("/content/changelog.json") as response:
            self.assertEqual(response.status, 200)
            self.assertIn("application/json", response.headers["Content-Type"])
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            self.assertRegex(json.load(response)["entries"][0]["date"], r"^\d{4}-\d{2}-\d{2}$")
        with tempfile.TemporaryDirectory() as directory, patch("server.shared.server.WEB_ROOT", Path(directory)):
            content = Path(directory) / "content"
            content.mkdir()
            page = content / "extra-guide.md"
            (content / "help").mkdir()
            for text in ("# First revision", "# Edited without a server restart"):
                page.write_text(text, encoding="utf-8"); (content / "help" / "extra-guide.md").write_text(text, encoding="utf-8")
                for path in ("/content/extra-guide.md", "/content/help/extra-guide.md"):
                    with self.fetch(path) as response:
                        self.assertEqual(response.status, 200, path)
                        self.assertEqual(response.read().decode(), text)
                        self.assertIn("text/markdown", response.headers["Content-Type"])
            for path in ("/content/missing.md", "/content/../outside.md", "/content/%2e%2e/outside.md", "/content/private.json",
                         "/content/help/missing.md", "/content/help/../outside.md", "/content/help/%2e%2e/outside.md", "/content/help/sub/x.md", "/content/other/x.md"):
                with self.fetch(path) as response:
                    self.assertEqual(response.status, 404, path)

    def test_editable_pet_name_routes(self):
        routes = [path for path in STATIC if path.startswith("/content/pet-names/en/")]
        self.assertEqual(len(routes), 32)
        for path in routes:
            with self.fetch(path) as response:
                self.assertEqual(response.status, 200, path)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
                value = json.load(response)
                self.assertTrue(value["breed"])
                self.assertGreaterEqual(len(value["names"]), 2)
        for path in ("/content/pet-names/en/unknown.json", "/content/pet-names/en/../ui-en.json", "/content/pet-names/en/%2e%2e/ui-en.json"):
            with self.fetch(path) as response:
                self.assertEqual(response.status, 404, path)
        # Tools > Breed's list of the kids' names (web/petz/browser-pet-names.js), beside the breeds' folder.
        with self.fetch("/content/pet-names/kids-en.json") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            self.assertEqual(len(json.load(response)), 5000)

    def test_health(self):
        with self.fetch("/api/health") as response:
            self.assertEqual(json.load(response)["status"], "ok")

    def test_toolbox_routes(self):
        with self.fetch("/api/ui/toolbox") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(json.load(response), {"resources": [{"name": "CASE", "type": "SPR"}]})
        with self.fetch("/api/ui/toolbox/CASE/SizeBA/0") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(response.headers["Content-Type"], "image/png")
            self.assertEqual(response.read(), b"\x89PNG-toolbox-test")
        self.toolbox.image.assert_called_with("CASE", "SizeBA", 0)

    def test_toolbox_invalid_requests(self):
        self.toolbox.image.reset_mock()
        for suffix in ("?frame=0", "/CASE/SizeBA", "/CASE/SizeBA/0/extra",
                       "/CASE/SizeBA/-1", "/CASE/SizeBA/1.0", "/CASE/SizeBA/1000",
                       "/CASE/SizeBA/%30", "/CASE/SizeBA/0?extra=1"):
            with self.subTest(suffix=suffix), self.fetch("/api/ui/toolbox" + suffix) as response:
                self.assertEqual(response.status, 400)
                self.assertIn("error", json.load(response))
        self.toolbox.image.assert_not_called()

    def test_cursor_routes(self):
        with self.fetch("/api/ui/cursor") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(json.load(response), {"format": "petz-native-cursor-v1", "frames": []})
        with self.fetch("/api/ui/cursor/220") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(response.headers["Content-Type"], "image/png")
            self.assertEqual(response.read(), b"\x89PNG-cursor-test")
        self.cursors.image.assert_called_with(220)

    def test_cursor_invalid_requests(self):
        self.cursors.image.reset_mock()
        for suffix in ("?frame=0", "/", "/-100", "/1.0", "/1000", "/%30", "/0/extra", "/0?extra=1"):
            with self.subTest(suffix=suffix), self.fetch("/api/ui/cursor" + suffix) as response:
                self.assertEqual(response.status, 400)
                self.assertIn("error", json.load(response))
        self.cursors.image.assert_not_called()

    def test_cursor_asset_errors(self):
        for cause, status in ((AssetError("Missing original cursor frame"), 422),
                              (OSError("Cursor resource unavailable"), 500)):
            with self.subTest(status=status), patch.object(self.cursors, "image", side_effect=cause):
                with self.fetch("/api/ui/cursor/8") as response:
                    self.assertEqual(response.status, status)
                    self.assertIn("error", json.load(response))

    def test_toolbox_asset_errors(self):
        for cause, status in ((AssetError("Unsupported toolbox resource"), 422),
                              (OSError("Toolbox resource unavailable"), 500)):
            with self.subTest(status=status), patch.object(self.toolbox, "image", side_effect=cause):
                with self.fetch("/api/ui/toolbox/UNKNOWN/SizeBA/0") as response:
                    self.assertEqual(response.status, status)
                    self.assertIn("error", json.load(response))

    def test_module_connection_burst(self):
        with ExitStack() as cleanup:
            server = cleanup.enter_context(PetzHTTPServer(("127.0.0.1", 0), self.server.RequestHandlerClass))
            connections = [cleanup.enter_context(socket.create_connection(server.server_address, timeout=1))
                           for _ in range(32)]
            self.assertEqual(len(connections), 32)

    def test_static_and_headers(self):
        for path in ("/", "/petz/app.js", "/petz/native-frame-pose.js", "/tests/petz/native-frame-pose.test.js", "/petz/simulation-clock.js", "/tests/petz/simulation-clock.test.js", "/shared/renderer.js", "/petz/motion.js", "/petz/eyelids.js", "/petz/audio.js", "/petz/style.css", "/scripts", "/petz/scripts.js",
                     "/petz/native-mouse-update.js", "/petz/native-mouse-trait-mapping.js", "/petz/native-mouse-activity.js", "/petz/native-runtime-continuation.js", "/petz/browser-native-task-driver.js", "/petz/native-live-pet-save.js", "/petz/native-shell-label-lifetime.js", "/petz/native-filmstrip-cache-destruction.js", "/petz/native-area-backdrop-ownership.js", "/petz/native-application-menu-command.js", "/petz/native-application-menu-preparation.js", "/petz/native-mouse-state-active.js", "/petz/native-mouse-state-navigation.js", "/petz/native-mouse-state-interaction.js", "/petz/native-mouse-state-contact.js", "/petz/browser-native-close-confirmation.js", "/petz/native-mouse-pet-proximity.js", "/petz/native-mouse-object-collision.js", "/petz/native-mouse-proximity.js", "/petz/native-mouse-target-selection.js", "/petz/native-mouse-navigation-geometry.js", "/petz/native-footprint.js",
                     "/petz/native-goal-cursor-affection-execution.js",
                     "/petz/native-goal-emotional-execution.js",
                     "/petz/native-goal-bat-eyes-execution.js",
                     "/petz/native-pet-opposite-corner.js",
                     "/petz/native-goal-play-sprite-execution.js",
                     "/petz/native-goal-tug-execution.js", "/petz/native-plan-social-approach.js",
                     "/petz/native-pet-state11.js", "/petz/native-pet-state11-actions.js",
                     "/petz/native-application-close.js", "/petz/native-application-cleanup.js", "/petz/native-adoption-pet-insertion.js",
                     "/petz/native-case-destruction.js", "/petz/native-mouse-sprite-destruction.js", "/petz/native-editor-area-destruction.js", "/petz/native-adoption-background-destruction.js", "/petz/native-adoption-sprite-destruction.js", "/petz/native-actor-deletion.js", "/petz/native-family-room-toy-destruction.js", "/petz/native-adoption-toy-destruction.js", "/petz/native-ledge-destruction.js", "/petz/native-breed-deletion.js",
                     "/petz/native-world-controller-destruction.js", "/petz/native-area-vector-retirement.js", "/petz/native-area-head-deletion.js",
                     "/petz/native-pet-save-all.js", "/petz/native-pet-save-preparation.js", "/petz/native-pet-history-snapshot.js",
                     "/petz/native-application-graphics-destruction.js", "/petz/native-application-settings-save.js",
                     "/petz/browser-file-library.js", "/tests/petz/browser-file-library.test.js", "/tests/petz/test-pets.js",
                     "/shared/browser-file-backup.js", "/vendor/fflate.js", "/vendor/fflate.LICENSE",
                     "/tests/petz/browser-file-backup.test.js",
                     "/petz/native-cat-leg-extensions.js", "/tests/petz/native-cat-leg-extensions.test.js",
                     "/petz/native-dog-leg-extensions.js", "/tests/petz/native-dog-leg-extensions.test.js",
                     "/petz/native-species-pose-mods.js", "/tests/petz/native-species-pose-mods.test.js",
                     "/petz/native-raw-frame-composition.js", "/tests/petz/native-raw-frame-composition.test.js",
                     "/petz/native-cartesian-pose-cache.js", "/tests/petz/native-cartesian-pose-cache.test.js",
                     "/tests/petz/native-execution-cartesian-state.test.js",
                     "/petz/native-retained-vector.js", "/tests/petz/native-retained-vector.test.js",
                     "/petz/native-retained-destruction.js", "/tests/petz/native-retained-destruction.test.js",
                     "/petz/native-reference-link.js", "/tests/petz/native-reference-link.test.js",
                     "/petz/native-cartesian-buffers.js", "/tests/petz/native-cartesian-buffers.test.js",
                     "/petz/native-cartesian-invalidation.js", "/tests/petz/native-cartesian-invalidation.test.js",
                     "/petz/cartesian-lifecycle-host.js",
                     "/tests/petz/cartesian-lifecycle-host.test.js",
                     "/tests/petz/native-actor-cache-host.test.js",
                     "/petz/native-frame-bounds.js", "/tests/petz/native-frame-bounds.test.js",
                     "/petz/native-live-pose.js", "/tests/petz/native-live-pose.test.js",
                     "/petz/native-live-frame-host.js", "/tests/petz/native-live-frame-host.test.js",
                     "/petz/native-live-anatomy.js", "/tests/petz/native-live-anatomy.test.js",
                     "/petz/native-live-head.js", "/tests/petz/native-live-head.test.js",
                     "/petz/native-live-move-project.js", "/tests/petz/native-live-move-project.test.js",
                     "/petz/native-live-coordinate-transform.js", "/tests/petz/native-live-coordinate-transform.test.js",
                     "/petz/native-live-head-rotation.js", "/tests/petz/native-live-head-rotation.test.js",
                     "/petz/native-live-feet.js", "/tests/petz/native-live-feet.test.js",
                     "/petz/native-live-sizing.js", "/tests/petz/native-live-sizing.test.js",
                     "/petz/native-live-added-pose.js", "/tests/petz/native-live-added-pose.test.js",
                     "/petz/native-ball-state-construction.js", "/tests/petz/native-ball-state-construction.test.js",
                     "/petz/native-live-cartesian-cache.js", "/tests/petz/native-live-cartesian-cache.test.js",
                     "/petz/native-raw-frame-storage.js", "/tests/petz/native-raw-frame-storage.test.js",
                     "/petz/native-live-raw-resources.js", "/tests/petz/native-live-raw-resources.test.js",
                     "/petz/native-individual-resources.js", "/tests/petz/native-individual-resources.test.js",
                     "/tests/petz/native-individual-rendering.test.js",
                     "/petz/native-raw-memory.js", "/tests/petz/native-raw-memory.test.js",
                     "/shared/native-runtime-memory.js", "/petz/native-memory-storage.js", "/petz/native-actor-storage.js",
                     "/petz/native-stack-storage.js",
                     "/petz/native-stack-destruction.js", "/petz/native-area-construction.js", "/petz/native-area-registration.js",
                     "/petz/native-shell-construction.js",
                     "/petz/native-sound-mixer.js", "/petz/native-pet-startup-info.js",
                     "/petz/native-pet-startup-world-references.js", "/petz/native-cursor-construction.js",
                     "/petz/native-petz-info-owned-destruction.js", "/petz/native-lnz-destruction.js",
                     "/petz/native-alpo-draw-point.js", "/petz/native-script-action-storage.js", "/petz/native-pet-manager-storage.js",
                     "/petz/native-goal-history.js",
                     "/petz/native-pet-goal-dispatch.js", "/petz/native-behavior-registry.js", "/petz/native-behavior-registry-data.js",
                     "/petz/native-pet-state-dispatch.js", "/petz/native-pet-state-exit-door.js",
                     "/petz/native-pet-state-virtuals.js",
                     "/petz/native-pet-state-gaze.js", "/petz/native-shared-world-routing.js",
                     "/petz/native-frame-update-virtuals.js",
                     "/petz/native-frame-point-virtuals.js",
                     "/petz/native-ball-group-master.js", "/petz/native-ballz-alignment.js",
                     "/petz/native-raw-frame-groups.js", "/petz/native-heap-frame-geometry.js",
                     "/petz/native-frame-constraints.js",
                     "/petz/native-ballz-morphology.js",
                     "/petz/native-shell-timer.js",
                     "/petz/native-pet-new-info.js",
                     "/petz/native-pet-trick-selection.js",
                     "/petz/native-trait-mapping.js",
                     "/petz/native-pet-biorhythms.js",
                     "/petz/native-pet-identity-info.js",
                     "/petz/native-pet-drama-startup.js",
                     "/petz/native-breed-dispatch.js",
                     "/petz/native-pet-matchmaker.js",
                     "/petz/native-personality-startup.js",
                     "/petz/native-pet-reinforcement.js",
                     "/petz/native-banner-drawing.js", "/petz/native-banner-phases.js", "/petz/native-banner-update.js",
                     "/petz/native-personality-reinforcement.js",
                     "/petz/native-genome-phenotypes.js",
                     "/petz/native-genome-startup.js",
                     "/petz/native-breed-genome.js",
                     "/petz/native-genome-lnz.js",
                     "/petz/native-relationship-manager.js",
                     "/petz/native-breed-startup-values.js",
                     "/petz/native-pet-script-loading.js",
                     "/petz/native-petz-info-storage.js", "/petz/native-lnz-storage.js", "/petz/native-oberon-construction.js",
                     "/petz/native-ballz-storage.js",
                     "/petz/native-scene-membership.js", "/petz/native-update-interface-construction.js",
                     "/petz/native-memory-destruction.js", "/tests/petz/native-memory-destruction.test.js",
                     "/petz/native-geometry-rebuild.js", "/tests/petz/native-geometry-rebuild.test.js",
                     "/petz/native-added-ball-initialization.js", "/tests/petz/native-added-ball-initialization.test.js",
                     "/petz/native-ball-frame-construction.js", "/tests/petz/native-ball-frame-construction.test.js",
                     "/petz/native-ball-frame-destruction.js", "/tests/petz/native-ball-frame-destruction.test.js",
                     "/petz/native-ballz-frame-allocation.js", "/tests/petz/native-ballz-frame-allocation.test.js",
                     "/tests/renderer", "/tests/petz/renderer.test.js", "/petz/script-vm.js", "/petz/transitions.js",
                     "/tests/scripts", "/tests/petz/script-vm.test.js", "/textures", "/petz/textures.js", "/shared/texture-placement.js",
                     "/shared/texture-orientation.js", "/petz/texture-body.js", "/shared/ball-surface.js", "/petz/color-state.js", "/shared/paintball-geometry.js", "/petz/paintball-surface.js", "/pets", "/petz/pets.js", "/petz/pet-save.js",
                     "/tests/pet-save", "/tests/petz/pet-save.test.js", "/petz/pet-preview.js", "/petz/byte-patches.js", "/petz/pet-document.js",
                     "/petz/breed-file.js", "/tests/breed-file", "/tests/petz/breed-file.test.js",
                     "/petz/individual-model.js", "/petz/script-trace.js", "/petz/goal-selection.js", "/petz/tug-goal.js", "/petz/food-acceptance.js", "/petz/sprite-scene.js", "/petz/toy-search.js", "/petz/sprite-context.js", "/petz/favorite-toy.js", "/petz/toy-probe.js", "/petz/pet-willingness.js", "/petz/sprite-relationships.js", "/petz/native-goals.js",
                     "/petz/tug-execution.js", "/petz/tug-execution-probe.js", "/petz/tug-reward.js",
                     "/petz/native-action-resets.js", "/petz/native-docking-actions.js", "/petz/native-pickup-action.js",
                     "/petz/native-play-actions.js", "/petz/native-locomotion-action.js",
                     "/tests/petz/native-action-resets.test.js", "/tests/petz/native-docking-actions.test.js",
                     "/tests/petz/native-application-persistence-fixture.js",
                     "/tests/petz/native-two-pet-persistence-fixture.js",
                     "/tests/petz/native-two-pet-relationships.js",
                     "/petz/browser-uuid-platform.js",
                     "/tests/petz/native-pickup-action.test.js", "/tests/petz/native-play-actions.test.js",
                     "/tests/petz/native-locomotion-action.test.js",
                     "/petz/native-pet-state.js", "/petz/native-petting.js", "/petz/native-petting-states.js",
                     "/petz/native-petting-contact.js",
                     "/petz/native-petting-cleanup.js", "/petz/native-petting-cursor.js",
                     "/petz/native-cursor-frame.js", "/petz/native-pet-update.js", "/petz/native-world-update.js",
                     "/petz/native-pet-initialization.js",
                     "/petz/native-pet-startup.js", "/petz/native-pet-construction.js", "/petz/native-pet-emotions.js",
                     "/petz/native-pet-lnz-loading.js",
                     "/petz/native-pet-lnz-libraries.js",
                     "/petz/native-pet-lnz-cleanup.js",
                     "/petz/native-state-name-resources.js",
                     "/petz/native-pet-state-names.js", "/petz/native-memory-resource-loading.js", "/petz/native-lnz-added-balls.js",
                     "/petz/native-state-machine-destruction.js", "/petz/native-pet-manager-destruction.js",
                     "/petz/native-character-destruction.js",
                     "/petz/native-pet-internals-destruction.js", "/petz/native-reference-head-destruction.js", "/petz/native-pet-destruction.js", "/petz/native-host-object-saving.js", "/petz/native-ballz-destruction.js", "/petz/native-device-control.js", "/petz/native-pet-save-synchronization.js", "/petz/native-pet-save-framing.js", "/petz/native-pet-save-coordinator.js", "/petz/native-plan-go-to-sprite.js", "/petz/native-plan-investigate-sprite.js", "/petz/native-plan-lonely.js", "/petz/native-plan-emotional.js", "/petz/native-plan-in-basket.js", "/petz/native-pet-state13.js", "/petz/native-pet-state-enter-basket.js", "/petz/native-pet-state-in-basket.js", "/petz/native-pet-basket-helpers.js", "/petz/native-plan-enter-pet-door.js", "/petz/native-door-selection.js", "/petz/native-plan-follow-sprite.js", "/petz/native-plan-swat-sprite.js", "/petz/native-application-popup.js", "/petz/browser-native-popup-platform.js", "/petz/browser-menu-platform.js", "/petz/native-door-opening.js",
                     "/petz/native-lnz-add-ball-sections.js", "/petz/native-lnz-ball-info.js", "/petz/native-lnz-lines-paint.js",
                     "/petz/native-lnz-float-stream.js",
                     "/petz/native-lnz-clothing-loading.js",
                     "/petz/native-lnz-fur-finish.js",
                     "/petz/native-lnz-fur-storage.js",
                     "/petz/native-lnz-fur-lifecycle.js",
                     "/petz/native-lnz-fur-parser.js",
                     "/petz/native-lnz-clothing-construction.js",
                     "/petz/native-lnz-clothing-resources.js",
                     "/petz/native-lnz-clothing-flat.js",
                     "/petz/native-lnz-clothing-added.js",
                     "/petz/native-module-loading.js",
                     "/petz/native-pet-managers.js", "/petz/native-alpo-construction.js", "/petz/native-petz-info-construction.js",
                     "/petz/native-pet-bootstrap.js", "/petz/native-script-sprite-construction.js", "/petz/native-lnz-construction.js",
                     "/petz/native-host-initialization.js",
                     "/petz/native-sprite-construction.js",
                     "/petz/native-alpo-initialization.js",
                     "/petz/native-alpo-id-allocation.js",
                     "/petz/native-ballz-initialization.js", "/petz/native-goal-insertion.js",
                     "/petz/native-ballz-header.js",
                     "/petz/native-memory-loading.js",
                     "/petz/native-texture-ownership.js", "/petz/native-ballz-textures.js",
                     "/petz/native-ballz-header-data.js", "/petz/native-ballz-appearance.js",
                     "/petz/native-lnz-added-storage.js", "/petz/native-lnz-clothing-attachment.js",
                     "/petz/native-lnz-clothing-flat-attachment.js", "/petz/native-lnz-clothing-added-attachment.js",
                     "/petz/native-lnz-clothing-added-geometry.js",
                     "/petz/native-texture-images.js", "/petz/native-texture-sources.js",
                     "/petz/native-texture-bitmap.js", "/petz/native-texture-bitmap-storage.js", "/petz/native-texture-loading.js",
                     "/petz/native-texture-dib.js",
                     "/petz/native-texture-drawing.js",
                     "/petz/native-texture-dib-drawing.js",
                     "/petz/native-texture-codec.js", "/petz/native-texture-sprite.js", "/petz/native-lnz-textures.js",
                     "/petz/native-texture-conversion.js", "/petz/native-texture-sprite-pixels.js",
                     "/petz/native-lnz-texture-row.js",
                     "/petz/native-lnz-sections.js", "/petz/native-bitmap-surface.js",
                     "/petz/native-lnz-loading.js", "/petz/native-palette-state.js",
                     "/petz/native-lnz-ball-groups.js",
                     "/petz/native-lnz-movement.js", "/petz/native-lnz-whiskers.js",
                     "/petz/native-lnz-scalar-overrides.js",
                     "/petz/native-palette-resources.js", "/tests/petz/native-palette-browser.test.js",
                     "/tests/petz/native-lnz-resource-browser.test.js",
                     "/petz/native-lnz-parser.js", "/petz/native-lnz-resource.js",
                     "/petz/native-resource-library.js", "/petz/native-lnz-section-ordering.js",
                     "/petz/native-texture-resources.js",
                     "/petz/clothing-definition.js", "/petz/native-clothing-resources.js", "/petz/native-lnz-copy.js", "/petz/native-lnz-average.js",
                     "/petz/native-pet-lnz-geometry.js", "/petz/native-module-unloading.js",
                     "/tests/petz/native-texture-loading.test.js",
                     "/petz/native-pet-lifecycle.js", "/petz/native-pet-update-phases.js",
                     "/petz/native-goal-mate.js", "/petz/native-plan-mate.js", "/petz/native-pet-mate-point.js",
                     "/petz/native-pet-state-mate.js", "/petz/native-hart-mating.js", "/petz/native-pet-lifecycle-services.js",
                     "/petz/native-stack-reset.js", "/petz/native-sprite-kinematics.js",
                     "/petz/native-locomotion-reached.js", "/petz/native-toy-mouth-distance.js",
                     "/tests/petz/native-pet-state.test.js", "/tests/petz/native-stack-reset.test.js",
                     "/tests/petz/native-sprite-kinematics.test.js", "/tests/petz/native-locomotion-reached.test.js",
                     "/tests/petz/native-toy-mouth-distance.test.js",
                     "/petz/native-stack-rand.js", "/petz/native-stack-operands.js", "/petz/native-stack-compress.js",
                     "/petz/native-script-queue.js", "/petz/native-fudger-setup.js",
                     "/tests/petz/native-stack-rand.test.js", "/tests/petz/native-stack-operands.test.js",
                     "/tests/petz/native-stack-compress.test.js", "/tests/petz/native-script-queue.test.js",
                     "/tests/petz/native-fudger-setup.test.js",
                     "/petz/native-fudger-step.js", "/petz/native-fudger-controls.js", "/petz/native-fudger-pass.js",
                     "/petz/native-stack-state.js", "/petz/native-stack-playback.js",
                     "/tests/petz/native-fudger-step.test.js", "/tests/petz/native-fudger-controls.test.js",
                     "/tests/petz/native-fudger-pass.test.js", "/tests/petz/native-stack-state.test.js",
                     "/tests/petz/native-stack-playback.test.js",
                     "/petz/native-frame-reference.js", "/petz/native-playback-context.js", "/petz/native-light-frame-update.js",
                     "/petz/native-frame-update.js", "/petz/native-frame-geometry.js",
                     "/petz/native-secondary-playback.js", "/petz/native-stack-controller-commands.js",
                     "/petz/native-stack-effects.js", "/petz/native-frame-requests.js",
                     "/petz/native-stack-blocks.js", "/petz/native-layered-actions.js",
                     "/petz/native-stack-scheduling.js", "/petz/native-script-callbacks.js",
                     "/petz/native-stored-actions.js", "/petz/native-primary-action-commands.js", "/petz/native-action-transitions.js",
                     "/petz/native-gaze-targets.js", "/petz/native-gaze-commands.js", "/petz/native-dialog-coordination.js",
                     "/petz/native-spatial-commands.js", "/petz/native-raw-frame-offsets.js", "/petz/native-sprite-selectors.js",
                     "/petz/native-sound-playback.js", "/petz/native-sound-names.js", "/petz/native-sound-cache.js",
                     "/petz/native-memory-lines.js", "/petz/native-sound-list.js", "/petz/native-sound-startup.js",
                     "/petz/native-pet-lnz-clothing.js", "/petz/native-lnz-clothing-descriptors.js", "/petz/native-pet-utility-sprites.js",
                     "/petz/native-frame-data.js", "/petz/native-script-storage.js", "/petz/native-action-residency.js",
                     "/petz/native-frame-data-destruction.js",
                     "/petz/native-raw-frame-cache.js", "/petz/native-raw-frame-release.js",
                     "/petz/native-raw-frame-modification.js", "/petz/native-raw-ball-modifiers.js", "/petz/native-raw-frame-alignment.js", "/petz/raw-frame-data.js",
                     "/petz/native-raw-body-legs.js", "/petz/native-raw-face-head.js", "/petz/native-raw-ears-feet.js",
                     "/petz/native-base-ball-sizes.js", "/petz/raw-frame-directory.js", "/petz/raw-frame-size-data.js",
                     "/petz/native-fatness-offsets.js", "/petz/native-initial-frame-sizing.js", "/petz/native-dynamic-ball-sizes.js",
                     "/tests/petz/native-frame-reference.test.js", "/tests/petz/native-playback-context.test.js",
                     "/tests/petz/native-light-frame-update.test.js", "/tests/petz/native-frame-update.test.js",
                     "/tests/petz/native-frame-geometry.test.js",
                     "/tests/petz/native-secondary-playback.test.js", "/tests/petz/native-stack-controller-commands.test.js",
                     "/tests/petz/native-stack-effects.test.js", "/tests/petz/native-frame-requests.test.js",
                     "/tests/petz/native-stack-blocks.test.js", "/tests/petz/native-layered-actions.test.js",
                     "/tests/petz/native-stack-scheduling.test.js", "/tests/petz/native-script-callbacks.test.js",
                     "/tests/petz/native-stored-actions.test.js", "/tests/petz/native-primary-action-commands.test.js",
                     "/tests/petz/native-action-transitions.test.js",
                     "/tests/petz/native-gaze-targets.test.js", "/tests/petz/native-gaze-commands.test.js",
                     "/tests/petz/native-dialog-coordination.test.js",
                     "/tests/petz/native-spatial-commands.test.js", "/tests/petz/native-raw-frame-offsets.test.js",
                     "/tests/petz/native-sprite-selectors.test.js",
                     "/tests/petz/native-sound-playback.test.js", "/tests/petz/native-sound-names.test.js",
                     "/tests/petz/native-sound-cache.test.js",
                     "/tests/petz/native-frame-data.test.js", "/tests/petz/native-script-storage.test.js",
                     "/tests/petz/native-action-residency.test.js", "/tests/petz/native-frame-data-destruction.test.js",
                     "/tests/petz/native-raw-frame-cache.test.js", "/tests/petz/native-raw-frame-release.test.js",
                     "/tests/petz/native-raw-frame-modification.test.js", "/tests/petz/native-raw-ball-modifiers.test.js",
                     "/tests/petz/native-raw-frame-alignment.test.js", "/tests/petz/raw-frame-data.test.js",
                     "/tests/petz/native-raw-body-legs.test.js", "/tests/petz/native-raw-face-head.test.js", "/tests/petz/native-raw-ears-feet.test.js",
                     "/tests/petz/native-base-ball-sizes.test.js", "/tests/petz/raw-frame-directory.test.js", "/tests/petz/raw-frame-size-data.test.js",
                     "/tests/petz/native-fatness-offsets.test.js", "/tests/petz/native-initial-frame-sizing.test.js", "/tests/petz/native-dynamic-ball-sizes.test.js"):
            with self.subTest(path=path), self.fetch(path) as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(response.headers["X-Content-Type-Options"], "nosniff")
                self.assertIn("object-src 'none'", response.headers["Content-Security-Policy"])
                self.assertGreater(len(response.read()), 100)

    def test_game_page_has_no_prototype_routes(self):
        for path in ("/original", "/original?view=workbench", "/petz/?runtime=prototype", "/petz/?view=workbench",
                     "/prototype-app.js", "/prototype-ui-availability.js", "/original-pet.js",
                     "/tests/original-pet", "/tests/original-pet.test.js"):
            with self.subTest(path=path), self.fetch(path) as response:
                self.assertEqual(response.status, 404)
        with self.fetch("/petz/?runtime=main") as response:
            self.assertEqual(response.status, 200)
            self.assertIn(b'src="/petz/app.js"', response.read())

    def test_editor_routes_moved(self):
        for path in ("/editor", "/editor.js", "/editor.css", "/lnz-text.js",
                     "/lnz-fields.js", "/visual-editor.js"):
            with self.subTest(path=path), self.fetch(path) as response:
                self.assertEqual(response.status, 404)

    def test_catalog(self):
        with self.fetch("/api/catalog") as response:
            self.assertEqual(json.load(response), {"breeds": [], "scenes": []})

    def test_sample_catalog_and_exact_bytes(self):
        dog = self.sample_root / "Dog.pet"
        unrelated = self.sample_root / "Unlisted.pet"
        try:
            dog.write_bytes(b"private fixture\0\xff")
            unrelated.write_bytes(b"not allowlisted")
            with self.fetch("/api/pet-samples") as response:
                self.assertEqual(json.load(response), {"pets": [{"id": "dog", "name": "Dog.pet"}]})
            with self.fetch("/api/pet-samples/dog") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(response.headers["Content-Type"], "application/octet-stream")
                self.assertEqual(response.headers["Cache-Control"], "no-store")
                self.assertEqual(response.read(), dog.read_bytes())
        finally:
            dog.unlink(missing_ok=True)
            unrelated.unlink(missing_ok=True)

    def test_sample_routes_reject_missing_unknown_paths_and_queries(self):
        with self.fetch("/api/pet-samples") as response:
            self.assertEqual(json.load(response), {"pets": []})
        for suffix in ("dog", "cat", "unknown", "../Dog.pet", "%2e%2e%2fDog.pet", "dog?path=x"):
            with self.subTest(suffix=suffix), self.fetch(f"/api/pet-samples/{suffix}") as response:
                self.assertEqual(response.status, 404)
        with self.fetch("/api/pet-samples?path=x") as response:
            self.assertEqual(response.status, 400)

    def test_sample_size_limit(self):
        dog = self.sample_root / "Dog.pet"
        try:
            with dog.open("wb") as source:
                source.truncate(16 * 1024 * 1024 + 1)
            with self.fetch("/api/pet-samples/dog") as response:
                self.assertEqual(response.status, 422)
                self.assertIn("16 MiB", json.load(response)["error"])
        finally:
            dog.unlink(missing_ok=True)

    def test_native_clothing_resources_contract(self):
        identity = "clothing-0123456789abcdef"
        catalog = {"version": 1, "scope": "clothing-catalog", "clothes": [{"id": identity}]}
        packet = {"version": 1, "scope": "clothing-resources", "clothingId": identity, "modules": []}
        def resource(_store, requested):
            if requested != identity:
                raise AssetError("Unknown clothing")
            return packet
        with patch("server.shared.server.native_clothing_catalog", return_value=catalog) as listing, patch(
                "server.shared.server.native_clothing_resource_packet", side_effect=resource) as resources:
            for path, expected in (("/api/native-clothing-catalog", catalog),
                                   (f"/api/native-clothing-resources/{identity}", packet)):
                with self.fetch(path) as response:
                    self.assertEqual(response.status, 200)
                    self.assertEqual(json.load(response), expected)
                    self.assertEqual(response.headers["Cache-Control"], "no-store")
            listing.assert_called_once()
            self.assertEqual(resources.call_args.args[1], identity)
            for path, status in (("/api/native-clothing-catalog?path=private", 400),
                                 (f"/api/native-clothing-resources/{identity}?seed=1", 400),
                                 ("/api/native-clothing-resources/unknown", 404),
                                 (f"/api/native-clothing-resources/{identity}/extra", 404),
                                 ("/api/native-clothing-resources/..%2fprivate", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, status)
            resources.side_effect = AssetError("Malformed original module")
            with self.fetch(f"/api/native-clothing-resources/{identity}") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Malformed original module"})

    def test_native_texture_resources_contract(self):
        with self.fetch("/api/native-texture-resources/cat-test") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(json.load(response), {"format": "native-resource-test", "resources": []})
            self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.textures.native_resources.assert_called_with("cat-test")
        for path, code in (
                ("/api/native-texture-resources/unknown", 404),
                ("/api/native-texture-resources/cat-test/extra", 404),
                ("/api/native-texture-resources/..%2f..%2fprivate", 404),
                ("/api/native-texture-resources/cat-test?path=private", 400),
                ("/api/native-texture-resources/cat-test?variationSeed=1", 400)):
            with self.subTest(path=path), self.fetch(path) as response:
                self.assertEqual(response.status, code)
        with patch.object(self.textures, "native_resources", side_effect=AssetError("Missing original BMP resource")):
            with self.fetch("/api/native-texture-resources/cat-test") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing original BMP resource"})

    def test_native_startup_resources_contract(self):
        payload = {"scope": "breed-startup-resources", "breedModule": {"encoded": "fixture"}}
        with patch("server.shared.server.native_startup_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-startup-resources/cat-test") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            packet.assert_called_once()
            for path, code in (
                    ("/api/native-startup-resources/unknown", 404),
                    ("/api/native-startup-resources/cat-test/extra", 404),
                    ("/api/native-startup-resources/..%2fprivate", 404),
                    ("/api/native-startup-resources/cat-test?path=private", 400)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.native_startup_resource_packet", side_effect=AssetError("Missing startup resource")):
            with self.fetch("/api/native-startup-resources/cat-test") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing startup resource"})

    def test_native_sound_resources_contract(self):
        payload = {"version": 1, "scope": "sound-playback-cat", "modules": []}
        with patch("server.shared.server.native_sound_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-sound-resources/cat") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
            self.assertEqual(packet.call_args.args[1], "cat")
            for path in ("/api/native-sound-resources/foreign", "/api/native-sound-resources/cat/extra", "/api/native-sound-resources/cat?path=private"):
                with self.fetch(path) as response:
                    self.assertEqual(response.status, 400)
            self.assertEqual(packet.call_count, 1)

    def test_native_font_resources_contract(self):
        payload = {"format": "petz-gdi-font-v1", "fonts": [{"size": 1, "style": 1}]}
        with patch("server.shared.server.load_native_font_packet", return_value=payload) as packet:
            with self.fetch("/api/native-font-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
            self.assertEqual(packet.call_args.args[0].name, "native-fonts.json")
            for path, code in (("/api/native-font-resources?path=private", 400),
                               ("/api/native-font-resources/extra", 404)):
                with self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.load_native_font_packet", side_effect=AssetError("Missing converted fonts")):
            with self.fetch("/api/native-font-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing converted fonts"})

    def test_native_splash_font_resources_contract(self):
        payload = {"format": "petz-gdi-font-v1", "fonts": [{"size": 1, "style": 1}]}
        with patch("server.shared.server.load_native_font_packet", return_value=payload) as packet:
            with self.fetch("/api/native-application-splash-fonts") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
            self.assertEqual(packet.call_args.args[0].name, "native-splash-fonts.json")
            for path, code in (("/api/native-application-splash-fonts?path=private", 400),
                               ("/api/native-application-splash-fonts/extra", 404)):
                with self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.load_native_font_packet", side_effect=AssetError("Missing converted fonts")):
            with self.fetch("/api/native-application-splash-fonts") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing converted fonts"})

    def test_native_shell_media_sources_contract(self):
        payload = {"format": "petz-native-shell-media-v1", "resources": []}
        with patch("server.shared.server.native_shell_media_sources", return_value=payload) as packet:
            with self.fetch("/api/native-shell-media-sources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-shell-media-sources?path=private", 400),
                               ("/api/native-shell-media-sources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.native_shell_media_sources", side_effect=AssetError("Missing shell bitmap")):
            with self.fetch("/api/native-shell-media-sources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing shell bitmap"})

    def test_native_application_icon_sources_contract(self):
        payload = {"format": "petz-native-application-icon-v1", "resources": []}
        with patch("server.shared.server.native_application_icon_sources", return_value=payload) as packet:
            with self.fetch("/api/native-application-icon-sources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-application-icon-sources?path=private", 400),
                               ("/api/native-application-icon-sources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.native_application_icon_sources", side_effect=AssetError("Missing application icon")):
            with self.fetch("/api/native-application-icon-sources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing application icon"})

    def test_native_application_ui_sources_contract(self):
        payload = {"format": "petz-native-application-ui-v1", "resources": []}
        with patch("server.shared.server.native_application_ui_sources", return_value=payload) as packet:
            with self.fetch("/api/native-application-ui-sources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-application-ui-sources?path=private", 400),
                               ("/api/native-application-ui-sources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.native_application_ui_sources", side_effect=AssetError("Missing application UI")):
            with self.fetch("/api/native-application-ui-sources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing application UI"})

    def test_native_application_splash_sources_contract(self):
        payload = {"format": "petz-native-application-splash-v1", "resources": []}
        with patch("server.shared.server.native_application_splash_sources", return_value=payload) as packet:
            with self.fetch("/api/native-application-splash-sources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-application-splash-sources?path=private", 400),
                               ("/api/native-application-splash-sources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.native_application_splash_sources", side_effect=AssetError("Missing application splash")):
            with self.fetch("/api/native-application-splash-sources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing application splash"})

    def test_native_adoption_resources_contract(self):
        payload = {"version": 1, "scope": "adoption-startup-resources", "modules": []}
        with patch("server.shared.server.native_adoption_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-adoption-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-adoption-resources?path=private", 400),
                               ("/api/native-adoption-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.native_adoption_resource_packet", side_effect=AssetError("Missing adoption resource")):
            with self.fetch("/api/native-adoption-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing adoption resource"})

    def test_native_family_room_resources_contract(self):
        payload = {"version": 1, "scope": "family-room-startup-resources", "modules": []}
        with patch("server.shared.server.native_family_room_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-family-room-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-family-room-resources?path=private", 400),
                               ("/api/native-family-room-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.native_family_room_resource_packet", side_effect=AssetError("Missing Family Room resource")):
            with self.fetch("/api/native-family-room-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing Family Room resource"})

    def test_native_nursery_resources_contract(self):
        payload = {"version": 1, "scope": "nursery-startup-resources", "modules": []}
        with patch("server.shared.server.native_nursery_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-nursery-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-nursery-resources?path=private", 400),
                               ("/api/native-nursery-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.native_nursery_resource_packet", side_effect=AssetError("Missing Nursery resource")):
            with self.fetch("/api/native-nursery-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing Nursery resource"})

    def test_native_enchanted_box_resources_contract(self):
        payload = {"version": 1, "scope": "enchanted-box-resources", "modules": []}
        with patch("server.shared.server.native_enchanted_box_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-enchanted-box-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-enchanted-box-resources?path=private", 400),
                               ("/api/native-enchanted-box-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.native_enchanted_box_resource_packet", side_effect=AssetError("Missing Enchanted Box resource")):
            with self.fetch("/api/native-enchanted-box-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing Enchanted Box resource"})

    def test_native_family_room_toy_resources_contract(self):
        payload = {"version": 1, "scope": "family-room-toy-resources", "modules": []}
        with patch("server.shared.server.native_family_room_toy_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-family-room-toy-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-family-room-toy-resources?path=private", 400),
                               ("/api/native-family-room-toy-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.native_family_room_toy_resource_packet", side_effect=AssetError("Missing Family Room toy")):
            with self.fetch("/api/native-family-room-toy-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing Family Room toy"})

    def test_native_case_resources_contract(self):
        payload = {"version": 1, "scope": "case-startup-resources", "modules": [], "files": []}
        with patch("server.shared.server.native_case_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-case-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-case-resources?path=private", 400),
                               ("/api/native-case-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.native_case_resource_packet", side_effect=AssetError("Missing suitcase resource")):
            with self.fetch("/api/native-case-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing suitcase resource"})

    def test_native_mouse_resources_contract(self):
        payload = {"version": 1, "scope": "mouse-startup-resources", "modules": []}
        with patch("server.shared.server.native_mouse_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-mouse-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-mouse-resources?path=private", 400),
                               ("/api/native-mouse-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.native_mouse_resource_packet", side_effect=AssetError("Missing MouseSprite resource")):
            with self.fetch("/api/native-mouse-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing MouseSprite resource"})

    def test_native_intro_resources_contract(self):
        payload = {"version": 1, "scope": "intro-retail-resources", "modules": []}
        with patch("server.shared.server.native_intro_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-intro-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-intro-resources?path=private", 400),
                               ("/api/native-intro-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.native_intro_resource_packet", side_effect=AssetError("Missing Intro Retail resource")):
            with self.fetch("/api/native-intro-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing Intro Retail resource"})

    def test_native_editor_resources_contract(self):
        payload = {"version": 1, "scope": "editor-resources", "modules": []}
        with patch("server.shared.server.native_editor_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-editor-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-editor-resources?path=private", 400),
                               ("/api/native-editor-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.native_editor_resource_packet", side_effect=AssetError("Missing Editor resource")):
            with self.fetch("/api/native-editor-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing Editor resource"})

    def test_native_case_toy_resources_contract(self):
        payload = {"version": 1, "scope": "case-toy-resources", "modules": []}
        with patch("server.shared.server.native_case_toy_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-case-toy-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-case-toy-resources?path=private", 400),
                               ("/api/native-case-toy-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.native_case_toy_resource_packet", side_effect=AssetError("Missing suitcase toy")):
            with self.fetch("/api/native-case-toy-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing suitcase toy"})

    def test_native_toy_resources_contract(self):
        payload = {"version": 1, "scope": "adoption-toy-resources", "modules": []}
        with patch("server.shared.server.native_toy_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-toy-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-toy-resources?path=private", 400),
                               ("/api/native-toy-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("server.shared.server.native_toy_resource_packet", side_effect=AssetError("Missing starter toy resource")):
            with self.fetch("/api/native-toy-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing starter toy resource"})

    def test_native_lnz_resources_contract(self):
        with self.fetch("/api/native-lnz-resources/cat-test") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(json.load(response), {"format": "native-lnz-test", "resources": []})
            self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.textures.native_lnz_resources.assert_called_with("cat-test")
        for path, code in (
                ("/api/native-lnz-resources/unknown", 404),
                ("/api/native-lnz-resources/cat-test/extra", 404),
                ("/api/native-lnz-resources/..%2f..%2fprivate", 404),
                ("/api/native-lnz-resources/cat-test?path=private", 400),
                ("/api/native-lnz-resources/cat-test?variationSeed=1", 400)):
            with self.subTest(path=path), self.fetch(path) as response:
                self.assertEqual(response.status, code)
        with patch.object(self.textures, "native_lnz_resources", side_effect=AssetError("Missing original LnZ resource")):
            with self.fetch("/api/native-lnz-resources/cat-test") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing original LnZ resource"})

    def test_native_palette_sources_contract(self):
        payload = {"format": "petz-native-palette-v1", "resources": []}
        with patch("server.shared.server.native_palette_sources", return_value=payload) as sources:
            with self.fetch("/api/native-palette-sources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
                self.assertEqual(json.load(response), payload)
            sources.assert_called_once()
            for path, code in (("/api/native-palette-sources?path=private", 400),
                               ("/api/native-palette-sources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            sources.assert_called_once()
        with patch("server.shared.server.native_palette_sources", side_effect=AssetError("Missing original palette")):
            with self.fetch("/api/native-palette-sources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing original palette"})

    def test_native_state_name_sources_contract(self):
        payload = {"format": "petz-native-state-names-v1", "resources": []}
        with patch("server.shared.server.native_state_name_sources", return_value=payload) as sources:
            with self.fetch("/api/native-state-name-sources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
                self.assertEqual(json.load(response), payload)
            for path, code in (("/api/native-state-name-sources?path=private", 400),
                               ("/api/native-state-name-sources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            sources.assert_called_once()
        with patch("server.shared.server.native_state_name_sources", side_effect=AssetError("Missing original state names")):
            with self.fetch("/api/native-state-name-sources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing original state names"})

    def test_individual_preview_contract_and_no_store_mutation(self):
        payload = json.dumps({"adult": "adult fixture", "juvenile": "child fixture", "animation": 1}).encode()
        with self.fetch("/api/individual-preview/cat-test", payload) as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(json.load(response), {"model": {"source": "individual", "animation": 1},
                                                  "textures": [{"key": "0:65", "png": "fixture"}]})
            self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.textures.individual.assert_called_with("cat-test", ["hair.bmp 1 256 256"],
                                                   {"source": "individual", "animation": 1})
        with self.fetch("/api/texture-model/cat-test?animation=1") as response:
            self.assertNotIn("source", json.load(response))

    def test_individual_preview_rejects_invalid_requests(self):
        valid = {"adult": "adult", "juvenile": "child", "animation": 1}
        cases = [[], {}, {**valid, "path": "arbitrary.pet"}, {**valid, "animation": True},
                 *({**valid, "rawResources": value} for value in (None, "true", "false", 0, 1, [], {})),
                 {**valid, "rawResources": True, "extra": False},
                 *({**valid, "animation": value} for value in (-1, 4096, 1.5, "1"))]
        for payload in cases:
            with self.subTest(payload=payload), self.fetch("/api/individual-preview/cat-test",
                                                         json.dumps(payload).encode()) as response:
                self.assertEqual(response.status, 400)
        for path, data, content, code in (
                ("/api/individual-preview/cat-test", b"{", "application/json", 400),
                ("/api/individual-preview/cat-test", b"x" * 1048577, "application/json", 400),
                ("/api/individual-preview/cat-test", json.dumps(valid).encode(), "text/plain", 400),
                ("/api/individual-preview/cat-test?path=test", json.dumps(valid).encode(), "application/json", 400),
                ("/api/individual-preview/unknown", json.dumps(valid).encode(), "application/json", 404),
                ("/api/individual-preview/cat-test", json.dumps({**valid, "adult": None}).encode(), "application/json", 422)):
            with self.subTest(path=path, code=code), self.fetch(path, data, content) as response:
                self.assertEqual(response.status, code)

    def test_individual_raw_resources_compact_only_after_textures_without_mutation(self):
        full = {"rawFrames": [[[1, 2, 3]]], "frameRotations": [[[4, 5, 6]]], "frameFlags": [7],
                "sizing": {"changes": [[{"ball": 0, "delta": -3}]], "baseSizes": [20], "overrides": []},
                "frames": [[[8, 9, 10]]], "resourceFrameIds": [2], "frameHeadings": [11],
                "ageScales": {"adult": {"points": 100}}, "attachments": {"balls": []},
                "source": {"appearance": "individual-saved-lnz"}, "otherMetadata": {"preserve": True}}
        before = deepcopy(full)
        raw = {"directory": {"encoded": "directory"}, "groups": [{"animation": 2, "encoded": "group"}]}
        def texture_payload(breed_id, rows, model):
            self.assertIs(model, full)
            self.assertEqual(model, before)
            return [{"key": "fixture", "png": str(model["rawFrames"])}]
        for selection in ({"animation": 2}, {"frameIds": [2, 0, 2]}):
            with (patch.object(TestStore, "individual_model", return_value=(full, [])),
                  patch.object(TestStore, "individual_raw_resources", return_value=raw) as resources,
                  patch.object(self.textures, "individual", side_effect=texture_payload)):
                results = []
                for option in ({}, {"rawResources": False}, {"rawResources": True}):
                    payload = {"adult": "a", "juvenile": "b", **selection, **option}
                    with self.fetch("/api/individual-preview/cat-test", json.dumps(payload).encode()) as response:
                        self.assertEqual(response.status, 200)
                        results.append(json.load(response))
                self.assertEqual(results[0], results[1])
                self.assertEqual(set(results[0]), {"model", "textures"})
                self.assertEqual(results[0]["model"], full)
                resources.assert_called_once_with("cat-test", full["resourceFrameIds"])
                compact = deepcopy(full)
                for key in ("rawFrames", "frameRotations", "frameFlags"):
                    compact.pop(key)
                compact["sizing"].pop("changes")
                self.assertEqual(results[2], {"model": compact, "textures": results[0]["textures"], "rawResources": raw})
                self.assertEqual(full, before)

    def test_individual_raw_resource_failure_does_not_return_partial_success(self):
        with (patch.object(TestStore, "individual_model", return_value=({"resourceFrameIds": [0]}, [])),
              patch.object(TestStore, "individual_raw_resources", side_effect=AssetError("Malformed BHD"))):
            with self.fetch("/api/individual-preview/cat-test",
                            b'{"adult":"a","juvenile":"b","animation":1,"rawResources":true}') as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Malformed BHD"})

    def test_authored_compact_individual_preview_reconstructs_full_http_response(self):
        from tests.petz.fixtures.geometry_cat import write_geometry_cat

        def frame(tag):
            points = struct.pack("<3h3bB", -tag, tag, 20, 0, -128, tag, 255) * 67
            return struct.pack("<6hH", 0, 0, 0, 0, 0, 0, 16 + tag) + points + struct.pack("<3h", 1, 5, -tag)

        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            store, key = write_geometry_cat(root, animation_groups=[[frame(1), frame(2)], [frame(3)]])
            self.addCleanup(AssetStore.pe.cache_clear)
            textures = TextureLibrary(store, root / "textures")
            adult = "[Species]\n1\n[Ballz Info]\n" + "1 -1 -1 0 -1 0 0 -1\n" * 67
            ids = [2, 0, 1, 2]
            payload = {"adult": adult, "juvenile": adult + "[Default Scales]\n82\n94\n", "frameIds": ids}
            with (patch.object(TestStore, "breeds", store.breeds),
                  patch.object(TestStore, "individual_model", side_effect=store.individual_model),
                  patch.object(TestStore, "individual_raw_resources", side_effect=store.individual_raw_resources),
                  patch.object(self.textures, "individual", side_effect=textures.individual)):
                responses = []
                for option in ({}, {"rawResources": True}):
                    with self.fetch(f"/api/individual-preview/{key}", json.dumps(payload | option).encode()) as response:
                        self.assertEqual(response.status, 200)
                        responses.append(json.load(response))
            full, compact = responses
            self.assertEqual(compact["textures"], full["textures"])
            raw = compact["rawResources"]
            directory = b64decode(raw["directory"]["encoded"], validate=True)
            group_count, first_end, last_end = struct.unpack_from("<3H", directory, 38 + 67*2)
            self.assertEqual((group_count, first_end, last_end), (2, 2, 3))
            group_starts = [0, first_end]
            self.assertEqual([group["animation"] for group in raw["groups"]], [1, 0])
            frames = {}
            for group in raw["groups"]:
                data = b64decode(group["encoded"], validate=True)
                self.assertEqual(sha256(data).hexdigest(), group["sha256"])
                for index, offset in enumerate(group["frameOffsets"]):
                    points = list(struct.iter_unpack("<3h3bB", data[offset + 14:offset + 14 + 670]))
                    count, ball, delta = struct.unpack_from("<3h", data, offset + 14 + 670)
                    self.assertEqual(count, 1)
                    frames[group_starts[group["animation"]] + index] = (
                        [list(p[:3]) for p in points], [list(p[3:6]) for p in points],
                        struct.unpack_from("<H", data, offset + 12)[0], [{"ball": ball, "delta": delta}])
            restored = compact["model"]
            self.assertEqual(restored["resourceFrameIds"], ids)
            self.assertNotIn("changes", restored["sizing"])
            for index, field in enumerate(("rawFrames", "frameRotations", "frameFlags")):
                self.assertNotIn(field, restored)
                restored[field] = [frames[i][index] for i in ids]
            restored["sizing"]["changes"] = [frames[i][3] for i in ids]
            self.assertEqual(restored, full["model"])

    @unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for local-asset integration tests")
    def test_installed_individual_packets_reconstruct_exactly_with_unchanged_textures(self):
        store = AssetStore(Path(os.environ["PETZ_GAME_DIR"]))
        textures = TextureLibrary(store)
        fixtures = []
        for species in ("cat", "dog"):
            key = next(key for key, (kind, _) in store.breeds.items() if kind == species)
            _, sections = store.breed_definition(key)
            sections = store._with_master_whiskers(species, sections)
            sections = {name: rows for name, rows in sections.items() if name != "default linez file"}
            sections["species"] = ["1" if species == "cat" else "2"]
            sections["texture list"] = [" ".join(row.split()[:2]) + " 256 256"
                                        for row in sections.get("texture list", [])]
            text = "\n".join(f"[{name}]\n" + "\n".join(rows) for name, rows in sections.items())
            fixtures.append((key, text, text, None))
        # The male dog and the second female cat of tests/petz/test-pets.js, built through the port's adoption.
        built = pet_files('maleDog', 'secondFemaleCat')
        for role, breed in (('maleDog', 'Scottie'), ('secondFemaleCat', 'Calico')):
            path = built[role]
            source = path.read_bytes()
            adult_end = source.index(b"\0", 5998)
            juvenile_start = adult_end + 5
            juvenile_end = source.index(b"\0", juvenile_start)
            self.assertEqual(source[adult_end:juvenile_start], b"\0\xaa\xcc\xbb\x03")
            key = next(key for key, (_, breed_path) in store.breeds.items() if breed_path.stem == breed)
            fixtures.append((key, source[5998:adult_end].decode("cp1252"),
                             source[juvenile_start:juvenile_end].decode("cp1252"), (path, sha256(source).hexdigest())))
        for key, adult, juvenile, saved in fixtures:
            directory = store.raw_frame_directory(key)
            _, offsets = animation_directory(b64decode(directory["encoded"]))
            first = len(offsets[0])
            second = first + len(offsets[1])
            for selection, expected_groups in (({"animation": 2}, [2]),
                                                ({"frameIds": [second, first, first + 1, second]}, [2, 1])):
                with (self.subTest(breed=key, saved=saved is not None, selection=selection),
                      patch.object(TestStore, "individual_model",
                                   side_effect=lambda _, *args, **kwargs: store.individual_model(key, *args, **kwargs)),
                      patch.object(TestStore, "individual_raw_resources",
                                   side_effect=lambda _, ids: store.individual_raw_resources(key, ids)),
                      patch.object(self.textures, "individual",
                                   side_effect=lambda _, rows, model: textures.individual(key, rows, model))):
                    responses = []
                    for option in ({}, {"rawResources": False}, {"rawResources": True}):
                        payload = {"adult": adult, "juvenile": juvenile, **selection, **option}
                        with self.fetch("/api/individual-preview/cat-test", json.dumps(payload).encode()) as response:
                            body = json.load(response)
                            self.assertEqual(response.status, 200, body)
                            responses.append(body)
                    legacy, explicit_false, packet = responses
                    self.assertEqual(legacy, explicit_false)
                    self.assertEqual(set(legacy), {"model", "textures"})
                    self.assertEqual(packet["textures"], legacy["textures"])
                    raw = packet["rawResources"]
                    self.assertEqual(raw["directory"], directory)
                    self.assertEqual([group["animation"] for group in raw["groups"]], expected_groups)
                    decoded = {}
                    for group in raw["groups"]:
                        group_id = group["animation"]
                        self.assertEqual(group, store.raw_frame_data(key, group_id))
                        data = b64decode(group["encoded"])
                        self.assertEqual(sha256(data).hexdigest(), group["sha256"])
                        count = group["ballCount"]
                        positions = animation_frames(data, group["frameOffsets"], count)
                        changes = animation_size_changes(data, group["frameOffsets"], count)
                        for index, offset in enumerate(group["frameOffsets"]):
                            frame_id = sum(map(len, offsets[:group_id])) + index
                            decoded[frame_id] = (
                                positions[index],
                                [list(struct.unpack_from("<3b", data, offset + 14 + ball * 10 + 6))
                                 for ball in range(count)],
                                struct.unpack_from("<H", data, offset + 12)[0], changes[index])
                    compact = packet["model"]
                    self.assertEqual(set(legacy["model"]) - set(compact),
                                     {"rawFrames", "frameRotations", "frameFlags"})
                    self.assertEqual(set(legacy["model"]["sizing"]) - set(compact["sizing"]), {"changes"})
                    restored = deepcopy(compact)
                    ids = compact["resourceFrameIds"]
                    for index, field in enumerate(("rawFrames", "frameRotations", "frameFlags")):
                        restored[field] = [decoded[frame_id][index] for frame_id in ids]
                    restored["sizing"]["changes"] = [decoded[frame_id][3] for frame_id in ids]
                    self.assertEqual(restored, legacy["model"])
            if saved:
                path, digest = saved
                self.assertEqual(sha256(path.read_bytes()).hexdigest(), digest)

    def test_individual_frame_trace_contract_and_limits(self):
        valid = {"adult": "adult", "juvenile": "child", "frameIds": [2, 1, 2]}
        for frames in ([2, 1, 2], [1] * 256):
            with self.fetch("/api/individual-preview/cat-test", json.dumps({**valid, "frameIds": frames}).encode()) as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response)["model"], {"source": "individual", "frameIds": frames})
                self.assertEqual(response.headers["Cache-Control"], "no-store")
        for frames in ([], [1] * 257, [True], [1.5], [-1], [0x40000000], ["1"], None):
            with self.subTest(frames=str(frames)[:40]), self.fetch(
                    "/api/individual-preview/cat-test", json.dumps({**valid, "frameIds": frames}).encode()) as response:
                self.assertEqual(response.status, 400)
        for patch, status in (({"animation": 1}, 400), ({"frameIds": [99999]}, 422)):
            with self.fetch("/api/individual-preview/cat-test", json.dumps({**valid, **patch}).encode()) as response:
                self.assertEqual(response.status, status)

    def test_individual_failure_does_not_log_lnz_or_return_partial_success(self):
        for target in ("individual_model",):
            with patch.object(TestStore, target, side_effect=AssetError("private LNZ content")):
                with self.assertLogs("petz", "WARNING") as logs:
                    with self.fetch("/api/individual-preview/cat-test",
                                    b'{"adult":"a","juvenile":"b","animation":1}') as response:
                        self.assertEqual(response.status, 422)
                        self.assertNotIn("model", json.load(response))
                self.assertNotIn("private LNZ content", " ".join(logs.output))
        with patch.object(self.textures, "individual", side_effect=AssetError("Missing coat")):
            with self.fetch("/api/individual-preview/cat-test",
                            b'{"adult":"a","juvenile":"b","animation":1}') as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing coat"})

    def test_texture_body(self):
        with self.fetch("/api/texture-model/cat-test?animation=1") as response:
            self.assertEqual(json.load(response), {"animation": 1, "frameRotations": [[[-128, 0, 127]]]})
        for query in ("", "?animation=-1", "?animation=0&animation=1", "?animation=1.5"):
            with self.subTest(query=query), self.fetch("/api/texture-model/cat-test" + query) as response:
                self.assertEqual(response.status, 400)
        with self.fetch("/api/texture-model/nope?animation=1") as response:
            self.assertEqual(response.status, 404)
        with self.fetch("/api/texture-model/cat-test?animation=9999") as response:
            self.assertEqual(response.status, 422)

    def test_explicit_variation_seed_reaches_model_age_and_frame_routes(self):
        routes = (("/api/breeds/cat-test?animation=1", None),
                  ("/api/texture-model/cat-test?animation=1", None),
                  ("/api/age-scales/cat-test?", None), ("/api/age-anatomy/cat-test?", None),
                  ("/api/frames/cat-test?", b'{"frameIds":[0,1,0]}'))
        for seed in (0, 1, 0xffffffff):
            for route, payload in routes:
                with self.subTest(route=route, seed=seed), self.fetch(
                    f"{route}&variationSeed={seed}", payload
                ) as response:
                    self.assertEqual(response.status, 200)
                    self.assertEqual(json.load(response)["source"]["variationSeed"], seed)
        with self.fetch("/api/breeds/cat-test") as response:
            self.assertEqual(json.load(response), {"animation": 0})

    def test_explicit_variation_seed_reaches_texture_inventory(self):
        for seed in (0, 1, 0xffffffff):
            with self.subTest(seed=seed), self.fetch(f"/api/textures/cat-test?variationSeed={seed}") as response:
                self.assertEqual(response.status, 200)
                self.textures.describe.assert_called_with("cat-test", variation_seed=seed)

    def test_all_seeded_routes_reject_invalid_seed_syntax_and_range(self):
        routes = (("/api/breeds/cat-test?animation=0", None),
                  ("/api/texture-model/cat-test?animation=0", None),
                  ("/api/age-scales/cat-test?", None), ("/api/age-anatomy/cat-test?", None),
                  ("/api/textures/cat-test?", None), ("/api/frames/cat-test?", b'{"frameIds":[0]}'))
        for value in ("", "-1", "+1", "1.0", "0x1", "true", "null", "%EF%BC%91", "4294967296",
                      "00000000000", "0&variationSeed=1"):
            for route, payload in routes:
                with self.subTest(route=route, value=value), self.fetch(
                    f"{route}&variationSeed={value}", payload
                ) as response:
                    self.assertEqual(response.status, 400)
                    self.assertIn("variationSeed", json.load(response)["error"])
        for route in ("/api/age-scales/", "/api/age-anatomy/"):
            with self.fetch(f"{route}cat-test?variationSeed=1&age=12") as response:
                self.assertEqual(response.status, 400)
        with self.fetch("/api/individual-preview/cat-test?variationSeed=1",
                        b'{"adult":"a","juvenile":"b","animation":1}') as response:
            self.assertEqual(response.status, 400)

    def test_seeded_model_failure_is_not_retried_without_its_seed(self):
        with patch.object(TestStore, "model", side_effect=AssetError("unchanged Texture List required")) as model:
            with self.fetch("/api/breeds/cat-test?variationSeed=0") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response)["error"], "unchanged Texture List required")
            model.assert_called_once_with("cat-test", 0, variation_seed=0)

    def test_age_scale_metadata(self):
        with self.fetch("/api/age-scales/cat-test") as response:
            self.assertEqual(json.load(response), TestStore().age_scales("cat-test"))
        with self.fetch("/api/age-scales/nope") as response:
            self.assertEqual(response.status, 404)
        with self.fetch("/api/age-scales/cat-test?age=12") as response:
            self.assertEqual(response.status, 400)

    def test_age_scale_failure_does_not_break_adult_preview(self):
        with patch.object(TestStore, "age_scales", side_effect=AssetError("Missing juvenile definition")):
            with self.fetch("/api/age-scales/cat-test") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response)["error"], "Missing juvenile definition")
            with self.fetch("/api/texture-model/cat-test?animation=1") as response:
                self.assertEqual(response.status, 200)

    def test_age_anatomy_metadata(self):
        with self.fetch("/api/age-anatomy/cat-test") as response:
            self.assertEqual(json.load(response), TestStore().age_anatomy("cat-test"))
        with self.fetch("/api/age-anatomy/nope") as response:
            self.assertEqual(response.status, 404)
        with self.fetch("/api/age-anatomy/cat-test?age=12") as response:
            self.assertEqual(response.status, 400)

    def test_age_anatomy_failure_does_not_break_other_profiles(self):
        with patch.object(TestStore, "age_anatomy", side_effect=AssetError("Malformed juvenile head")):
            with self.fetch("/api/age-anatomy/cat-test") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response)["error"], "Malformed juvenile head")
            for route in ("/api/age-scales/cat-test", "/api/texture-model/cat-test?animation=1"):
                with self.fetch(route) as response:
                    self.assertEqual(response.status, 200)

    def test_raw_frame_directory(self):
        with self.fetch("/api/raw-frame-directory/cat-test") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(json.load(response), {
                "ballCount": 1, "groupCount": 1, "frameCount": 1, "encoded": "Rml4dHVyZQ=="})

    def test_authored_raw_frame_http_packets_round_trip_and_reject_malformed_group(self):
        from tests.petz.fixtures.resource_pe import resource_pe

        # Group zero reuses its first physical frame after the second. The
        # directory also names a third, separate frame in malformed group one.
        bhd = bytearray(46)
        struct.pack_into("<4H", bhd, 0, 46, 0, 15, 1)
        struct.pack_into("<4H", bhd, 38, 17, 2, 3, 4)
        directory = bytes(bhd) + struct.pack("<4I", 6, 32, 6, 6)
        def frame(flag, x):
            return struct.pack("<6hH3h3bBH", 0, 0, 0, 0, 0, 0, flag, x, 12, -4, -128, 1, 127, 252, 0)
        bdt = struct.pack("<IH", 58, 15) + frame(9, 31) + frame(10, -72)
        bad = struct.pack("<IH", 32, 15) + bytes(25)
        module, _ = resource_pe({("BHD", "CAT"): directory, ("BDT", "CAT0"): bdt, ("BDT", "CAT1"): bad})
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            for name, data in (("Catz/Ink.cat", b""), ("Area/Desk.env", b""), ("Catz 5 Rez.dll", module)):
                path = root / "Resource" / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(data)
            store = AssetStore(root)
            self.addCleanup(AssetStore.pe.cache_clear)
            key, = store.breeds
            with (patch.object(TestStore, "breeds", store.breeds),
                  patch.object(TestStore, "raw_frame_directory", side_effect=store.raw_frame_directory),
                  patch.object(TestStore, "raw_frame_data", side_effect=store.raw_frame_data)):
                for route, data, resource in ((f"/api/raw-frame-directory/{key}", directory, "CAT"),
                                              (f"/api/raw-frames/{key}?animation=0", bdt, "CAT0")):
                    with self.subTest(route=route), self.fetch(route) as response:
                        self.assertEqual(response.status, 200)
                        packet = json.load(response)
                        self.assertEqual(b64decode(packet["encoded"], validate=True), data)
                        self.assertEqual(packet["sha256"], sha256(data).hexdigest())
                        self.assertEqual(packet["source"], {"container": "Catz 5 Rez.dll", "resource": resource})
                        self.assertEqual((packet["species"], packet["ballCount"]), ("cat", 1))
                        if resource == "CAT":
                            self.assertEqual((packet["groupCount"], packet["frameCount"]), (2, 4))
                        else:
                            self.assertEqual((packet["animation"], packet["frameOffsets"]), (0, [6, 32, 6]))
                with self.fetch(f"/api/raw-frames/{key}?animation=1") as response:
                    self.assertEqual(response.status, 422)
                    self.assertEqual(json.load(response), {"error": "Unsupported or truncated BDT animation"})

    def test_raw_frame_directory_rejects_queries_and_unknown_breeds(self):
        for query in ("?animation=0", "?variationSeed=1", "?unknown=", "?unknown"):
            with self.subTest(query=query), self.fetch("/api/raw-frame-directory/cat-test" + query) as response:
                self.assertEqual(response.status, 400)
        with self.fetch("/api/raw-frame-directory/nope") as response:
            self.assertEqual(response.status, 404)
        with patch.object(TestStore, "raw_frame_directory", side_effect=AssetError("Malformed BHD")):
            with self.fetch("/api/raw-frame-directory/cat-test") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Malformed BHD"})

    def test_raw_frame_data(self):
        with self.fetch("/api/raw-frames/cat-test?animation=1") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(json.load(response), {
                "animation": 1, "ballCount": 1, "frameOffsets": [84], "encoded": "Rml4dHVyZQ=="})

    def test_raw_frame_data_query_errors(self):
        for query in ("", "?animation=", "?animation=-1", "?animation=1.5", "?animation=0&animation=1",
                      "?animation=0&ball=1", "?animation=0&variationSeed=1", "?animation=../../secret"):
            with self.subTest(query=query), self.fetch("/api/raw-frames/cat-test" + query) as response:
                self.assertEqual(response.status, 400)

    def test_raw_frame_data_resource_errors(self):
        with self.fetch("/api/raw-frames/nope?animation=0") as response:
            self.assertEqual(response.status, 404)
        with self.fetch("/api/raw-frames/cat-test?animation=11") as response:
            self.assertEqual(response.status, 422)

    def test_raw_orientation(self):
        with self.fetch("/api/orientation/cat-test?animation=1&ball=2") as response:
            self.assertEqual(json.load(response), {"animation": 1, "ball": 2, "rotations": [[-128, 0, 127]]})
        for query in ("", "?animation=0", "?animation=0&ball=-1", "?animation=1.5&ball=2", "?animation=0&ball=1&ball=2"):
            with self.subTest(query=query), self.fetch("/api/orientation/cat-test" + query) as response:
                self.assertEqual(response.status, 400)
        with self.fetch("/api/orientation/nope?animation=1&ball=0") as response:
            self.assertEqual(response.status, 404)
        with self.fetch("/api/orientation/cat-test?animation=1&ball=67") as response:
            self.assertEqual(response.status, 422)

    def test_audio_metadata_and_wav(self):
        with self.fetch("/api/sounds/cat-test?id=3") as response:
            self.assertEqual(json.load(response), {"id": 3, "name": "TEST"})
        with self.fetch("/api/audio/cat-test?id=3") as response:
            self.assertEqual(response.headers["Content-Type"], "audio/wav")
            self.assertEqual(response.read(), b"RIFF-test")
        self.sounds.clip.assert_called_with("cat-test", 3)

    def test_audio_query_and_resource_errors(self):
        for query in ("", "?id=-1", "?id=1.5", "?id=1&id=2", "?id=../../secret"):
            with self.subTest(query=query), self.fetch("/api/audio/cat-test" + query) as response:
                self.assertEqual(response.status, 400)
        with self.fetch("/api/audio/nope?id=1") as response:
            self.assertEqual(response.status, 404)
        with patch.object(self.sounds, "clip", side_effect=AssetError("Missing original sound")):
            with self.fetch("/api/audio/cat-test?id=3") as response:
                self.assertEqual(response.status, 422)
                self.assertIn("Missing original sound", json.load(response)["error"])

    def test_texture_metadata_and_png(self):
        with self.fetch("/api/textures/cat-test") as response:
            self.assertEqual(json.load(response), {"textures": []})
        with self.fetch("/api/texture/cat-test?index=0&color=65") as response:
            self.assertEqual(response.headers["Content-Type"], "image/png")
            self.assertEqual(response.read(), b"\x89PNG-test")
        self.textures.clip.assert_called_with("cat-test", 0, 65)

    def test_texture_query_and_resource_errors(self):
        for query in ("", "?index=-1", "?index=0&color=1.5", "?index=0&index=1", "?index=0&color="):
            with self.subTest(query=query), self.fetch("/api/texture/cat-test" + query) as response:
                self.assertEqual(response.status, 400)
        with self.fetch("/api/textures/nope") as response:
            self.assertEqual(response.status, 404)
        with patch.object(self.textures, "clip", side_effect=AssetError("Missing original texture")):
            with self.fetch("/api/texture/cat-test?index=0") as response:
                self.assertEqual(response.status, 422)
                self.assertIn("Missing original texture", json.load(response)["error"])

    def test_animation(self):
        with self.fetch("/api/breeds/cat-test?animation=3") as response:
            self.assertEqual(json.load(response)["animation"], 3)

    def test_bad_animation(self):
        for value in ("oops", "-1", "1.5", "10000", "1&animation=2"):
            with self.subTest(value=value), self.fetch("/api/breeds/cat-test?animation=" + value) as response:
                self.assertEqual(response.status, 400)
                self.assertIn("error", json.load(response))

    def test_unsupported_animation(self):
        with self.fetch("/api/breeds/cat-test?animation=11") as response:
            self.assertEqual(response.status, 422)
            self.assertIn("error", json.load(response))

    def test_scene_background_route_selects_named_or_largest_non_icon_bitmap(self):
        from tests.petz.fixtures.resource_pe import resource_pe

        # The small indexed DIB must gain its BMP file header. The larger
        # alternative already has a file header and must retain all its bytes.
        dib = (struct.pack("<IiiHHIIiiII", 40, 2, 1, 1, 8, 0, 4, 0, 0, 2, 0)
               + bytes.fromhex("01 05 09 00 02 06 0a 00 01 00 aa bb"))
        indexed = struct.pack("<2sIHHI", b"BM", 66, 0, 0, 62) + dib
        color = (struct.pack("<2sIHHI", b"BM", 78, 0, 0, 54)
                 + struct.pack("<IiiHHIIiiII", 40, 4, 2, 1, 24, 0, 24, 0, 0, 0, 0) + bytes(range(24)))
        icon = struct.pack("<IiiHHIIiiII", 40, 16, 1, 1, 24, 0, 48, 0, 0, 0, 0) + bytes(48)
        pictures = {("BMP", "CATDEN"): dib, ("BMP", "WALL"): color, ("BMP", "ICON_ENTRY"): icon}
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            area = root / "Resource/Area"
            area.mkdir(parents=True)
            breeds = root / "Resource/Catz"
            breeds.mkdir()
            (breeds / "Ink.cat").touch()
            module, _ = resource_pe(pictures)
            (area / "Cat-Den.env").write_bytes(module)
            (area / "Loft.env").write_bytes(module)
            (area / "Empty.env").write_bytes(resource_pe({("BMP", "ICON_ENTRY"): icon})[0])
            store = AssetStore(root)
            self.addCleanup(AssetStore.pe.cache_clear)
            keys = {path.stem: key for key, path in store.scenes.items()}
            with (patch.object(TestStore, "scenes", store.scenes),
                  patch.object(TestStore, "scene", side_effect=store.scene)):
                for name, expected in (("Cat-Den", indexed), ("Loft", color)):
                    with self.subTest(scene=name), self.fetch(f"/api/scenes/{keys[name]}") as response:
                        self.assertEqual(response.status, 200)
                        self.assertEqual(response.headers["Content-Type"], "image/bmp")
                        self.assertEqual(response.read(), expected)
                for key, status, reason in ((keys["Empty"], 422, "No bitmap background in Empty.env"),
                                            ("missing", 404, "Unknown scene")):
                    with self.subTest(key=key), self.fetch(f"/api/scenes/{key}") as response:
                        self.assertEqual(response.status, status)
                        self.assertEqual(json.load(response), {"error": reason})

    def test_foot_sprite_route_and_invalid_requests(self):
        from tests.petz.fixtures.resource_pe import resource_pe
        from tests.petz.test_assets import synthetic_foot_sprite

        codes = ("C1", "D1", "G1", "S1", "W1")
        resources = {}
        for index, code in enumerate(codes, 1):
            runs = bytes([0x81, 2, 0, index, 3, index + 10, index + 20, 255])
            resources["SPR", "FOOT_" + code] = synthetic_foot_sprite([
                (-index, 3, 3, 2, runs), (index, -4, 2, 1, b"\x82")])
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            for name in ("Catz/Ink.cat", "Area/Desk.env"):
                path = root / "Resource" / name
                path.parent.mkdir(parents=True)
                path.touch()
            module = root / "Resource/Petz 5 Rez.dll"
            module.write_bytes(resource_pe(resources)[0])
            store = AssetStore(root)
            self.addCleanup(AssetStore.pe.cache_clear)
            with patch.object(TestStore, "foot_sprite", side_effect=store.foot_sprite):
                for index, code in enumerate(codes, 1):
                    with self.subTest(code=code), self.fetch(f"/api/foot-sprites/{code}") as response:
                        self.assertEqual(response.status, 200)
                        self.assertEqual(json.load(response), {
                            "code": code, "resource": "FOOT_" + code, "sequence": "FootA", "flags": 8,
                            "frames": [{"left": -index, "top": 3, "width": 3, "height": 2,
                                        "indices": [None, 0, index, index + 10, index + 20, 255]},
                                       {"left": index, "top": -4, "width": 2, "height": 1, "indices": [None, None]}]})
                for suffix, status in (("d1", 422), ("unknown", 422), ("", 422), ("D1?frame=0", 400),
                                       ("..%2FD1", 422)):
                    with self.subTest(suffix=suffix), self.fetch("/api/foot-sprites/" + suffix) as response:
                        self.assertEqual(response.status, status)
                        self.assertIn("error", json.load(response))
                resources["SPR", "FOOT_W1"] = synthetic_foot_sprite([(0, 0, 2, 2, b"\x83\x81")])
                module.write_bytes(resource_pe(resources)[0])
                AssetStore.pe.cache_clear()
                with self.fetch("/api/foot-sprites/W1") as response:
                    self.assertEqual(response.status, 422)
                    self.assertEqual(json.load(response), {"error": "Foot sprite run exceeds its row or frame"})

    def test_script_summary(self):
        with self.fetch("/api/scripts/cat-test?source=species:CAT") as response:
            self.assertEqual(json.load(response)["actionCount"], 2)
        self.scripts.describe.assert_called_with("cat-test", "species:CAT", None, 0)

    def test_motion_preview(self):
        with self.fetch("/api/motion/cat-test?source=species:CAT&action=1&script=2") as response:
            self.assertEqual(json.load(response)["frameIds"], [1, 2, 3])
        self.scripts.preview.assert_called_with("cat-test", "species:CAT", 1, 2)

    def test_secondary_action_returns_complete_prepared_variants(self):
        result = {"source": "species:CAT", "id": 361, "variants": [[514, 515], [528, 529]]}
        with patch.object(self.scripts, "secondary_action", return_value=result) as prepare:
            with self.fetch("/api/secondary-action/cat-test?source=species:CAT&action=361") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), result)
            prepare.assert_called_once_with("cat-test", "species:CAT", 361)

    def test_secondary_action_requires_exact_unambiguous_query(self):
        queries = ["", "?source=species:CAT", "?action=361", "?source=&action=361",
                   "?source=species:CAT&action=", "?source=species:CAT&action=-1",
                   "?source=species:CAT&action=361&script=0",
                   "?source=species:CAT&source=breed:CAT&action=361",
                   "?source=species:CAT&action=361&action=362"]
        with patch.object(self.scripts, "secondary_action") as prepare:
            for query in queries:
                with self.subTest(query=query), self.fetch("/api/secondary-action/cat-test" + query) as response:
                    self.assertEqual(response.status, 400)
                    self.assertIn("error", json.load(response))
            prepare.assert_not_called()

    def test_secondary_action_preserves_unknown_breed_and_unsupported_variant_errors(self):
        with self.fetch("/api/secondary-action/nope?source=species:CAT&action=361") as response:
            self.assertEqual(response.status, 404)
        with patch.object(self.scripts, "secondary_action",
                          side_effect=AssetError("Secondary action 361 variant 1: unsupported command")):
            with self.fetch("/api/secondary-action/cat-test?source=species:CAT&action=361") as response:
                self.assertEqual(response.status, 422)
                self.assertIn("variant 1", json.load(response)["error"])

    def test_secondary_sequence_action_returns_unevaluated_variants(self):
        result = {"source": "species:CAT", "id": 10,
                  "sequenceVariants": [[0x4000002f, 8, 10, 0x40000033, 0x4000002f, 10, 12, 20,
                                        0x40000033, 22, 21, 8, 0x40000034, 9, 0x40000035, 10]]}
        with patch.object(self.scripts, "secondary_sequence_action", return_value=result) as prepare:
            with self.fetch("/api/secondary-sequence-action/cat-test?source=species:CAT&action=10") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), result)
            prepare.assert_called_once_with("cat-test", "species:CAT", 10)
        self.scripts.secondary_action.assert_not_called()

    def test_secondary_sequence_action_requires_exact_unambiguous_query(self):
        queries = ["", "?source=species:CAT", "?action=10", "?source=&action=10",
                   "?source=species:CAT&action=", "?source=species:CAT&action=-1",
                   "?source=species:CAT&action=10&script=0", "?source=species:CAT&action=10&seed=1",
                   "?source=species:CAT&source=breed:CAT&action=10",
                   "?source=species:CAT&action=10&action=11"]
        with patch.object(self.scripts, "secondary_sequence_action") as prepare:
            for query in queries:
                with self.subTest(query=query), self.fetch("/api/secondary-sequence-action/cat-test" + query) as response:
                    self.assertEqual(response.status, 400)
                    self.assertIn("error", json.load(response))
            prepare.assert_not_called()

    def test_secondary_sequence_action_preserves_unknown_breed_and_variant_errors(self):
        with self.fetch("/api/secondary-sequence-action/nope?source=species:CAT&action=10") as response:
            self.assertEqual(response.status, 404)
        with patch.object(self.scripts, "secondary_sequence_action",
                          side_effect=AssetError("Secondary action 10 variant 1: unsupported sequence")):
            with self.fetch("/api/secondary-sequence-action/cat-test?source=species:CAT&action=10") as response:
                self.assertEqual(response.status, 422)
                self.assertIn("variant 1", json.load(response)["error"])

    def test_browser_frame_trace_preserves_order_and_repeats(self):
        frames = [5, 4, 4, 2, 8]
        with self.fetch("/api/frames/cat-test", json.dumps({"frameIds": frames}).encode()) as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(json.load(response)["frameIds"], frames)

    def test_frame_trace_exact_limit(self):
        for length, status in ((4096, 200), (4097, 400)):
            with self.subTest(length=length), self.fetch(
                "/api/frames/cat-test", json.dumps({"frameIds": [1] * length}).encode()
            ) as response:
                self.assertEqual(response.status, status)

    def test_invalid_frame_bodies(self):
        for payload in ({}, [], {"frameIds": []}, {"frameIds": [True]}, {"frameIds": [1.0]},
                        {"frameIds": [-1]}, {"frameIds": [0x40000000]}, {"frameIds": ["1"]},
                        {"frameIds": None}, {"frameIds": [1], "extra": 2}):
            with self.subTest(payload=payload), self.fetch(
                "/api/frames/cat-test", json.dumps(payload).encode()
            ) as response:
                self.assertEqual(response.status, 400)
                self.assertIn("error", json.load(response))

    def test_malformed_and_oversized_frame_json(self):
        for payload in (b"{", b"\xff", b"[" * 1500, b" " * 65537):
            with self.subTest(length=len(payload)), self.fetch("/api/frames/cat-test", payload) as response:
                self.assertEqual(response.status, 400)

    def test_frame_content_type(self):
        with self.fetch("/api/frames/cat-test", b'{"frameIds":[1]}', "text/plain") as response:
            self.assertEqual(response.status, 400)

    def test_unavailable_frame(self):
        with self.fetch("/api/frames/cat-test", b'{"frameIds":[99999]}') as response:
            self.assertEqual(response.status, 422)

    def test_unknown_frame_target(self):
        for path in ("/api/frames/nope", "/api/frames/../cat-test", "/api/scripts/cat-test"):
            with self.subTest(path=path), self.fetch(path, b'{"frameIds":[1]}') as response:
                self.assertEqual(response.status, 404)

    def test_invalid_script_queries(self):
        for path in (
            "/api/motion/cat-test", "/api/scripts/cat-test?action=1",
            "/api/scripts/cat-test?source=", "/api/scripts/cat-test?source=a&source=b",
            "/api/scripts/cat-test?script=1", "/api/scripts/cat-test?source=a&action=-1",
            "/api/scripts/cat-test?source=a&action=1&script=1.5",
            "/api/scripts/cat-test?source=a&action=1&action=2",
        ):
            with self.subTest(path=path), self.fetch(path) as response:
                self.assertEqual(response.status, 400)
                self.assertIn("error", json.load(response))

    def test_unknown_and_traversal(self):
        for path in ("/api/breeds/nope", "/api/scenes/nope", "/../petz/server.py",
                     "/%2e%2e/server/shared/server.py", "/api/scenes/../../anything", "/server/shared/server.py",
                     "/api/scripts/other", "/api/motion/other", "/api/scripts/nested/cat-test"):
            with self.subTest(path=path), self.fetch(path) as response:
                self.assertEqual(response.status, 404)


if __name__ == "__main__":
    unittest.main()
