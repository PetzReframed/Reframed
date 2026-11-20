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
from unittest.mock import patch
from tests.petz.fixture_pets import FIXTURE_PETS
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from urllib.parse import urljoin

from petz.assets import AssetError, AssetStore, animation_directory, animation_frames, animation_size_changes
from petz.server import PetzHTTPServer, handler_for, STATIC, WEB_ROOT
from petz.textures import TextureLibrary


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
    def test_keybind_settings_module_is_served(self):
        with self.fetch('/browser-keybind-settings.js') as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(response.headers.get_content_type(), 'text/javascript')
            self.assertEqual(response.read(), (WEB_ROOT / 'browser-keybind-settings.js').read_bytes())

    def test_native_startup_import_dependencies_are_served(self):
        staged_wild_west = ["/native-wild-west-area-lifecycle.js", "/native-wild-west-host.js", "/native-wild-west-gopher.js"]
        pending = ["/native-circus-room-contents.js", "/native-circus-host.js", "/app.js", "/native-application-page.js", "/browser-native-application-worker.js", "/native-enchanted-box-resources.js", "/native-nursery-resources.js", "/native-lnz-materialized-writing.js", "/native-lnz-materialized-sections.js", "/native-lnz-text-output.js", "/native-lnz-clothing-writing.js", "/native-lnz-fur-writing.js", "/tests/petz/native-two-pet-persistence-fixture.js", "/native-ballz-bitmap-rendering.js", "/native-surface-dib-export.js", "/browser-native-application.js", "/native-application-loader.js", "/native-pet-bootstrap.js", "/native-breed-construction.js", "/native-shell-construction.js",
                   "/native-area-construction.js", "/native-cursor-construction.js", "/native-petz-info-owned-destruction.js",
                   "/native-lnz-destruction.js", "/native-shell-timer.js", "/native-application-construction.js", "/native-breed-load-info.js",
                   "/native-banner-crt.js", "/native-adoption-resources.js",
                   "/native-adoption-sprite-initialization.js", "/native-download-area-loading.js",
                   "/native-adoption-area-initialization.js", "/native-toy-resources.js", "/browser-surface-platform.js",
                   "/browser-message-platform.js", "/browser-native-runtime-loop.js", "/browser-palette-platform.js", "/native-display-surface.js",
                   "/native-starter-toy-factory.js", "/native-download-registry.js", "/native-download-loading.js", "/native-toy-spawn.js", "/native-toy-module-event-sound.js",
                   "/native-pet-registry-loading.js", "/native-pet-v2-validation.js", "/native-pet-v2-conversion.js", "/native-family-room-resources.js",
                   "/native-family-room-construction.js", "/native-family-room-initialization.js",
                   "/native-family-room-toy-resources.js",
                   "/native-circus-resources.js", "/native-wild-west-resources.js", "/native-wild-west-props.js", "/native-wild-west-poster.js", "/native-wild-west-hummingbird.js", "/native-wild-west-area-initialization.js", "/native-wild-west-area-destruction.js", "/native-wild-west-room-contents.js", "/native-circus-area-initialization.js", "/native-circus-area-lifecycle.js", "/native-circus-props.js",
                   *staged_wild_west, "/native-case-construction.js", "/native-case-resources.js",
                   "/native-case-skin-loading.js", "/native-case-skin-frames.js", "/native-import-skin.js",
                   "/native-case-startup.js", "/native-case-toy-resources.js", "/native-case-toy-factory.js",
                   "/native-family-room-picture-frame.js", "/native-family-room-toy-factory.js",
                   "/browser-option-file-platform.js", "/browser-system-time.js",
                   "/native-area-case-movement.js", "/native-lair-phases.js",
                   "/native-family-room-toy-phases.js", "/native-family-room-background-phases.js",
                   "/native-toy-pickup.js",
                   "/native-pet-carry-baby.js", "/native-world-controller-construction.js",
                   "/native-runtime-initialization.js",
                   "/native-runtime-catalog-scan.js",
                   "/native-application-notice.js",
                   "/native-runtime-catalog-storage.js",
                   "/native-alpo-event-sound.js",
                   "/native-runtime-area-file-filter.js",
                   "/browser-runtime-filesystem.js", "/native-area-module-platform.js",
                   "/browser-process-platform.js",
                   "/native-shell-media-resources.js",
                   "/browser-shell-bitmap-platform.js",
                   "/native-runtime-module-platform.js",
                   "/native-case-pet-popup.js",
                   "/native-case-icon-cache.js",
                   "/native-case-drop-target.js",
                   "/native-family-room-watch-fire-filter.js", "/native-alpo-drop-targets.js",
                   "/native-plan-mark-territory.js", "/native-plan-stalk-attack-sprite.js", "/native-world-admission-prelude.js", "/native-surface-brightness.js",
                   "/native-shell-translation.js", "/native-application-command-line.js",
                   "/native-application-initialization.js", "/native-application-main-window.js",
                   "/native-application-ui-resources.js", "/native-application-hidden-window.js", "/native-application-icon-resources.js",
                   "/native-application-window-procedure.js", "/browser-cursor-platform.js",
                   "/native-sprite-boundary.js", "/browser-readonly-file-platform.js",
                   "/native-family-room-behavior-registration.js", "/native-family-room-background.js"]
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
        for route in ("/browser-picture-keep.js", "/browser-picture-keep-worker.js", "/browser-picture-jxl.js",
                      "/vendor/jxl_dec.js", "/vendor/jxl_dec.wasm", "/vendor/jxl_enc.js", "/vendor/jxl_enc.wasm"):
            self.assertIn(route, visited)

    @classmethod
    def setUpClass(cls):
        cls.sample_directory = tempfile.TemporaryDirectory()
        cls.sample_root = Path(cls.sample_directory.name)
        with (patch("petz.server.ScriptLibrary") as library, patch("petz.server.SoundLibrary") as sound_library,
              patch("petz.server.TextureLibrary") as texture_library,
              patch("petz.server.ToolboxAssets") as toolbox_library,
              patch("petz.server.CursorAssets") as cursor_library):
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

    def test_editable_help_content_routes(self):
        with self.fetch("/content/help-menu.json") as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(json.load(response)["version"], 1)
            self.assertEqual(response.headers["Cache-Control"], "no-store")
        # The Welcome page combines dated notes live; edits show after a reload.
        with self.fetch("/content/changelog.json") as response:
            self.assertEqual(response.status, 200)
            self.assertIn("application/json", response.headers["Content-Type"])
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            self.assertRegex(json.load(response)["entries"][0]["date"], r"^\d{4}-\d{2}-\d{2}$")
        with tempfile.TemporaryDirectory() as directory, patch("petz.server.WEB_ROOT", Path(directory)):
            content = Path(directory) / "content"
            content.mkdir()
            page = content / "extra-guide.md"
            for text in ("# First revision", "# Edited without a server restart"):
                page.write_text(text, encoding="utf-8")
                with self.fetch("/content/extra-guide.md") as response:
                    self.assertEqual(response.status, 200)
                    self.assertEqual(response.read().decode(), text)
                    self.assertIn("text/markdown", response.headers["Content-Type"])
            for path in ("/content/missing.md", "/content/../outside.md", "/content/%2e%2e/outside.md", "/content/private.json"):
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
        for path in ("/", "/app.js", "/native-frame-pose.js", "/tests/petz/native-frame-pose.test.js", "/simulation-clock.js", "/tests/petz/simulation-clock.test.js", "/renderer.js", "/motion.js", "/eyelids.js", "/audio.js", "/style.css", "/scripts", "/scripts.js",
                     "/native-mouse-update.js", "/native-mouse-trait-mapping.js", "/native-mouse-activity.js", "/native-runtime-continuation.js", "/browser-native-task-driver.js", "/native-live-pet-save.js", "/native-shell-label-lifetime.js", "/native-filmstrip-cache-destruction.js", "/native-area-backdrop-ownership.js", "/native-application-menu-command.js", "/native-application-menu-preparation.js", "/native-mouse-state-active.js", "/native-mouse-state-navigation.js", "/native-mouse-state-interaction.js", "/native-mouse-state-contact.js", "/browser-native-close-confirmation.js", "/native-mouse-pet-proximity.js", "/native-mouse-object-collision.js", "/native-mouse-proximity.js", "/native-mouse-target-selection.js", "/native-mouse-navigation-geometry.js", "/native-footprint.js",
                     "/native-goal-cursor-affection-execution.js",
                     "/native-goal-emotional-execution.js",
                     "/native-goal-bat-eyes-execution.js",
                     "/native-pet-opposite-corner.js",
                     "/native-goal-play-sprite-execution.js",
                     "/native-goal-tug-execution.js", "/native-plan-social-approach.js",
                     "/native-pet-state11.js", "/native-pet-state11-actions.js",
                     "/native-application-close.js", "/native-application-cleanup.js", "/native-adoption-pet-insertion.js",
                     "/native-case-destruction.js", "/native-mouse-sprite-destruction.js", "/native-editor-area-destruction.js", "/native-adoption-background-destruction.js", "/native-adoption-sprite-destruction.js", "/native-actor-deletion.js", "/native-family-room-toy-destruction.js", "/native-adoption-toy-destruction.js", "/native-ledge-destruction.js", "/native-breed-deletion.js",
                     "/native-world-controller-destruction.js", "/native-area-vector-retirement.js", "/native-area-head-deletion.js",
                     "/native-pet-save-all.js", "/native-pet-save-preparation.js", "/native-pet-history-snapshot.js",
                     "/native-application-graphics-destruction.js", "/native-application-settings-save.js",
                     "/browser-file-library.js", "/tests/petz/browser-file-library.test.js",
                     "/browser-file-backup.js", "/vendor/fflate.js", "/vendor/fflate.LICENSE",
                     "/tests/petz/browser-file-backup.test.js",
                     "/native-cat-leg-extensions.js", "/tests/petz/native-cat-leg-extensions.test.js",
                     "/native-dog-leg-extensions.js", "/tests/petz/native-dog-leg-extensions.test.js",
                     "/native-species-pose-mods.js", "/tests/petz/native-species-pose-mods.test.js",
                     "/native-raw-frame-composition.js", "/tests/petz/native-raw-frame-composition.test.js",
                     "/native-cartesian-pose-cache.js", "/tests/petz/native-cartesian-pose-cache.test.js",
                     "/tests/petz/native-execution-cartesian-state.test.js",
                     "/native-retained-vector.js", "/tests/petz/native-retained-vector.test.js",
                     "/native-retained-destruction.js", "/tests/petz/native-retained-destruction.test.js",
                     "/native-reference-link.js", "/tests/petz/native-reference-link.test.js",
                     "/native-cartesian-buffers.js", "/tests/petz/native-cartesian-buffers.test.js",
                     "/native-cartesian-invalidation.js", "/tests/petz/native-cartesian-invalidation.test.js",
                     "/cartesian-lifecycle-host.js",
                     "/tests/petz/cartesian-lifecycle-host.test.js",
                     "/tests/petz/native-actor-cache-host.test.js",
                     "/native-frame-bounds.js", "/tests/petz/native-frame-bounds.test.js",
                     "/native-live-pose.js", "/tests/petz/native-live-pose.test.js",
                     "/native-live-frame-host.js", "/tests/petz/native-live-frame-host.test.js",
                     "/native-live-anatomy.js", "/tests/petz/native-live-anatomy.test.js",
                     "/native-live-head.js", "/tests/petz/native-live-head.test.js",
                     "/native-live-move-project.js", "/tests/petz/native-live-move-project.test.js",
                     "/native-live-coordinate-transform.js", "/tests/petz/native-live-coordinate-transform.test.js",
                     "/native-live-head-rotation.js", "/tests/petz/native-live-head-rotation.test.js",
                     "/native-live-feet.js", "/tests/petz/native-live-feet.test.js",
                     "/native-live-sizing.js", "/tests/petz/native-live-sizing.test.js",
                     "/native-live-added-pose.js", "/tests/petz/native-live-added-pose.test.js",
                     "/native-ball-state-construction.js", "/tests/petz/native-ball-state-construction.test.js",
                     "/native-live-cartesian-cache.js", "/tests/petz/native-live-cartesian-cache.test.js",
                     "/native-raw-frame-storage.js", "/tests/petz/native-raw-frame-storage.test.js",
                     "/native-live-raw-resources.js", "/tests/petz/native-live-raw-resources.test.js",
                     "/native-individual-resources.js", "/tests/petz/native-individual-resources.test.js",
                     "/tests/petz/native-individual-rendering.test.js",
                     "/native-raw-memory.js", "/tests/petz/native-raw-memory.test.js",
                     "/native-runtime-memory.js", "/native-memory-storage.js", "/native-actor-storage.js",
                     "/native-stack-storage.js",
                     "/native-stack-destruction.js", "/native-area-construction.js", "/native-area-registration.js",
                     "/native-shell-construction.js",
                     "/native-sound-mixer.js", "/native-pet-startup-info.js",
                     "/native-pet-startup-world-references.js", "/native-cursor-construction.js",
                     "/native-petz-info-owned-destruction.js", "/native-lnz-destruction.js",
                     "/native-alpo-draw-point.js", "/native-script-action-storage.js", "/native-pet-manager-storage.js",
                     "/native-goal-history.js",
                     "/native-pet-goal-dispatch.js", "/native-behavior-registry.js", "/native-behavior-registry-data.js",
                     "/native-pet-state-dispatch.js", "/native-pet-state-exit-door.js",
                     "/native-pet-state-virtuals.js",
                     "/native-pet-state-gaze.js", "/native-shared-world-routing.js",
                     "/native-frame-update-virtuals.js",
                     "/native-frame-point-virtuals.js",
                     "/native-ball-group-master.js", "/native-ballz-alignment.js",
                     "/native-raw-frame-groups.js", "/native-heap-frame-geometry.js",
                     "/native-frame-constraints.js",
                     "/native-ballz-morphology.js",
                     "/native-shell-timer.js",
                     "/native-pet-new-info.js",
                     "/native-pet-trick-selection.js",
                     "/native-trait-mapping.js",
                     "/native-pet-biorhythms.js",
                     "/native-pet-identity-info.js",
                     "/native-pet-drama-startup.js",
                     "/native-breed-dispatch.js",
                     "/native-pet-matchmaker.js",
                     "/native-personality-startup.js",
                     "/native-pet-reinforcement.js",
                     "/native-banner-drawing.js", "/native-banner-phases.js", "/native-banner-update.js",
                     "/native-personality-reinforcement.js",
                     "/native-genome-phenotypes.js",
                     "/native-genome-startup.js",
                     "/native-breed-genome.js",
                     "/native-genome-lnz.js",
                     "/native-relationship-manager.js",
                     "/native-breed-startup-values.js",
                     "/native-pet-script-loading.js",
                     "/native-petz-info-storage.js", "/native-lnz-storage.js", "/native-oberon-construction.js",
                     "/native-ballz-storage.js",
                     "/native-scene-membership.js", "/native-update-interface-construction.js",
                     "/native-memory-destruction.js", "/tests/petz/native-memory-destruction.test.js",
                     "/native-geometry-rebuild.js", "/tests/petz/native-geometry-rebuild.test.js",
                     "/native-added-ball-initialization.js", "/tests/petz/native-added-ball-initialization.test.js",
                     "/native-ball-frame-construction.js", "/tests/petz/native-ball-frame-construction.test.js",
                     "/native-ball-frame-destruction.js", "/tests/petz/native-ball-frame-destruction.test.js",
                     "/native-ballz-frame-allocation.js", "/tests/petz/native-ballz-frame-allocation.test.js",
                     "/tests/renderer", "/tests/petz/renderer.test.js", "/script-vm.js", "/transitions.js",
                     "/tests/scripts", "/tests/petz/script-vm.test.js", "/textures", "/textures.js", "/texture-placement.js",
                     "/texture-orientation.js", "/texture-body.js", "/ball-surface.js", "/color-state.js", "/paintball-geometry.js", "/paintball-surface.js", "/pets", "/pets.js", "/pet-save.js",
                     "/tests/pet-save", "/tests/petz/pet-save.test.js", "/pet-preview.js", "/byte-patches.js", "/pet-document.js",
                     "/breed-file.js", "/tests/breed-file", "/tests/petz/breed-file.test.js",
                     "/individual-model.js", "/script-trace.js", "/goal-selection.js", "/tug-goal.js", "/food-acceptance.js", "/sprite-scene.js", "/toy-search.js", "/sprite-context.js", "/favorite-toy.js", "/toy-probe.js", "/pet-willingness.js", "/sprite-relationships.js", "/native-goals.js",
                     "/tug-execution.js", "/tug-execution-probe.js", "/tug-reward.js",
                     "/native-action-resets.js", "/native-docking-actions.js", "/native-pickup-action.js",
                     "/native-play-actions.js", "/native-locomotion-action.js",
                     "/tests/petz/native-action-resets.test.js", "/tests/petz/native-docking-actions.test.js",
                     "/tests/petz/native-application-persistence-fixture.js",
                     "/tests/petz/native-two-pet-persistence-fixture.js",
                     "/tests/petz/native-two-pet-relationships.js",
                     "/browser-uuid-platform.js",
                     "/tests/petz/native-pickup-action.test.js", "/tests/petz/native-play-actions.test.js",
                     "/tests/petz/native-locomotion-action.test.js",
                     "/native-pet-state.js", "/native-petting.js", "/native-petting-states.js",
                     "/native-petting-contact.js",
                     "/native-petting-cleanup.js", "/native-petting-cursor.js",
                     "/native-cursor-frame.js", "/native-pet-update.js", "/native-world-update.js",
                     "/native-pet-initialization.js",
                     "/native-pet-startup.js", "/native-pet-construction.js", "/native-pet-emotions.js",
                     "/native-pet-lnz-loading.js",
                     "/native-pet-lnz-libraries.js",
                     "/native-pet-lnz-cleanup.js",
                     "/native-state-name-resources.js",
                     "/native-pet-state-names.js", "/native-memory-resource-loading.js", "/native-lnz-added-balls.js",
                     "/native-state-machine-destruction.js", "/native-pet-manager-destruction.js",
                     "/native-character-destruction.js",
                     "/native-pet-internals-destruction.js", "/native-reference-head-destruction.js", "/native-pet-destruction.js", "/native-host-object-saving.js", "/native-ballz-destruction.js", "/native-device-control.js", "/native-pet-save-synchronization.js", "/native-pet-save-framing.js", "/native-pet-save-coordinator.js", "/native-plan-go-to-sprite.js", "/native-plan-investigate-sprite.js", "/native-plan-lonely.js", "/native-plan-emotional.js", "/native-plan-in-basket.js", "/native-pet-state13.js", "/native-pet-state-enter-basket.js", "/native-pet-state-in-basket.js", "/native-pet-basket-helpers.js", "/native-plan-enter-pet-door.js", "/native-door-selection.js", "/native-plan-follow-sprite.js", "/native-plan-swat-sprite.js", "/native-application-popup.js", "/browser-native-popup-platform.js", "/browser-menu-platform.js", "/native-door-opening.js",
                     "/native-lnz-add-ball-sections.js", "/native-lnz-ball-info.js", "/native-lnz-lines-paint.js",
                     "/native-lnz-float-stream.js",
                     "/native-lnz-clothing-loading.js",
                     "/native-lnz-fur-finish.js",
                     "/native-lnz-fur-storage.js",
                     "/native-lnz-fur-lifecycle.js",
                     "/native-lnz-fur-parser.js",
                     "/native-lnz-clothing-construction.js",
                     "/native-lnz-clothing-resources.js",
                     "/native-lnz-clothing-flat.js",
                     "/native-lnz-clothing-added.js",
                     "/native-module-loading.js",
                     "/native-pet-managers.js", "/native-alpo-construction.js", "/native-petz-info-construction.js",
                     "/native-pet-bootstrap.js", "/native-script-sprite-construction.js", "/native-lnz-construction.js",
                     "/native-host-initialization.js",
                     "/native-sprite-construction.js",
                     "/native-alpo-initialization.js",
                     "/native-alpo-id-allocation.js",
                     "/native-ballz-initialization.js", "/native-goal-insertion.js",
                     "/native-ballz-header.js",
                     "/native-memory-loading.js",
                     "/native-texture-ownership.js", "/native-ballz-textures.js",
                     "/native-ballz-header-data.js", "/native-ballz-appearance.js",
                     "/native-lnz-added-storage.js", "/native-lnz-clothing-attachment.js",
                     "/native-lnz-clothing-flat-attachment.js", "/native-lnz-clothing-added-attachment.js",
                     "/native-lnz-clothing-added-geometry.js",
                     "/native-texture-images.js", "/native-texture-sources.js",
                     "/native-texture-bitmap.js", "/native-texture-loading.js",
                     "/native-texture-dib.js",
                     "/native-texture-drawing.js",
                     "/native-texture-dib-drawing.js",
                     "/native-texture-codec.js", "/native-texture-sprite.js", "/native-lnz-textures.js",
                     "/native-texture-conversion.js", "/native-texture-sprite-pixels.js",
                     "/native-lnz-texture-row.js",
                     "/native-lnz-sections.js", "/native-bitmap-surface.js",
                     "/native-lnz-loading.js", "/native-palette-state.js",
                     "/native-lnz-ball-groups.js",
                     "/native-lnz-movement.js", "/native-lnz-whiskers.js",
                     "/native-lnz-scalar-overrides.js",
                     "/native-palette-resources.js", "/tests/petz/native-palette-browser.test.js",
                     "/tests/petz/native-lnz-resource-browser.test.js",
                     "/native-lnz-parser.js", "/native-lnz-resource.js",
                     "/native-resource-library.js", "/native-lnz-section-ordering.js",
                     "/native-texture-resources.js",
                     "/clothing-definition.js", "/native-clothing-resources.js", "/native-lnz-copy.js", "/native-lnz-average.js",
                     "/native-pet-lnz-geometry.js", "/native-module-unloading.js",
                     "/tests/petz/native-texture-loading.test.js",
                     "/native-pet-lifecycle.js", "/native-pet-update-phases.js",
                     "/native-goal-mate.js", "/native-plan-mate.js", "/native-pet-mate-point.js",
                     "/native-pet-state-mate.js", "/native-hart-mating.js", "/native-pet-lifecycle-services.js",
                     "/native-stack-reset.js", "/native-sprite-kinematics.js",
                     "/native-locomotion-reached.js", "/native-toy-mouth-distance.js",
                     "/tests/petz/native-pet-state.test.js", "/tests/petz/native-stack-reset.test.js",
                     "/tests/petz/native-sprite-kinematics.test.js", "/tests/petz/native-locomotion-reached.test.js",
                     "/tests/petz/native-toy-mouth-distance.test.js",
                     "/native-stack-rand.js", "/native-stack-operands.js", "/native-stack-compress.js",
                     "/native-script-queue.js", "/native-fudger-setup.js",
                     "/tests/petz/native-stack-rand.test.js", "/tests/petz/native-stack-operands.test.js",
                     "/tests/petz/native-stack-compress.test.js", "/tests/petz/native-script-queue.test.js",
                     "/tests/petz/native-fudger-setup.test.js",
                     "/native-fudger-step.js", "/native-fudger-controls.js", "/native-fudger-pass.js",
                     "/native-stack-state.js", "/native-stack-playback.js",
                     "/tests/petz/native-fudger-step.test.js", "/tests/petz/native-fudger-controls.test.js",
                     "/tests/petz/native-fudger-pass.test.js", "/tests/petz/native-stack-state.test.js",
                     "/tests/petz/native-stack-playback.test.js",
                     "/native-frame-reference.js", "/native-playback-context.js", "/native-light-frame-update.js",
                     "/native-frame-update.js", "/native-frame-geometry.js",
                     "/native-secondary-playback.js", "/native-stack-controller-commands.js",
                     "/native-stack-effects.js", "/native-frame-requests.js",
                     "/native-stack-blocks.js", "/native-layered-actions.js",
                     "/native-stack-scheduling.js", "/native-script-callbacks.js",
                     "/native-stored-actions.js", "/native-primary-action-commands.js", "/native-action-transitions.js",
                     "/native-gaze-targets.js", "/native-gaze-commands.js", "/native-dialog-coordination.js",
                     "/native-spatial-commands.js", "/native-raw-frame-offsets.js", "/native-sprite-selectors.js",
                     "/native-sound-playback.js", "/native-sound-names.js", "/native-sound-cache.js",
                     "/native-memory-lines.js", "/native-sound-list.js", "/native-sound-startup.js",
                     "/native-pet-lnz-clothing.js", "/native-lnz-clothing-descriptors.js", "/native-pet-utility-sprites.js",
                     "/native-frame-data.js", "/native-script-storage.js", "/native-action-residency.js",
                     "/native-frame-data-destruction.js",
                     "/native-raw-frame-cache.js", "/native-raw-frame-release.js",
                     "/native-raw-frame-modification.js", "/native-raw-ball-modifiers.js", "/native-raw-frame-alignment.js", "/raw-frame-data.js",
                     "/native-raw-body-legs.js", "/native-raw-face-head.js", "/native-raw-ears-feet.js",
                     "/native-base-ball-sizes.js", "/raw-frame-directory.js", "/raw-frame-size-data.js",
                     "/native-fatness-offsets.js", "/native-initial-frame-sizing.js", "/native-dynamic-ball-sizes.js",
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
        for path in ("/original", "/original?view=workbench", "/?runtime=prototype", "/?view=workbench",
                     "/prototype-app.js", "/prototype-ui-availability.js", "/original-pet.js",
                     "/tests/original-pet", "/tests/original-pet.test.js"):
            with self.subTest(path=path), self.fetch(path) as response:
                self.assertEqual(response.status, 404)
        with self.fetch("/?runtime=main") as response:
            self.assertEqual(response.status, 200)
            self.assertIn(b'src="/app.js"', response.read())

    def test_editor_routes_moved(self):
        for path in ("/editor", "/editor.js", "/editor.css", "/lnz-text.js",
                     "/lnz-fields.js", "/visual-editor.js"):
            with self.subTest(path=path), self.fetch(path) as response:
                self.assertEqual(response.status, 404)

    def test_catalog(self):
        with self.fetch("/api/catalog") as response:
            self.assertEqual(json.load(response), {"breeds": [], "scenes": []})

    def test_sample_catalog_and_exact_bytes(self):
        chip = self.sample_root / "Chip.pet"
        unrelated = self.sample_root / "Unlisted.pet"
        try:
            chip.write_bytes(b"private fixture\0\xff")
            unrelated.write_bytes(b"not allowlisted")
            with self.fetch("/api/pet-samples") as response:
                self.assertEqual(json.load(response), {"pets": [{"id": "chip", "name": "Chip.pet"}]})
            with self.fetch("/api/pet-samples/chip") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(response.headers["Content-Type"], "application/octet-stream")
                self.assertEqual(response.headers["Cache-Control"], "no-store")
                self.assertEqual(response.read(), chip.read_bytes())
        finally:
            chip.unlink(missing_ok=True)
            unrelated.unlink(missing_ok=True)

    def test_sample_routes_reject_missing_unknown_paths_and_queries(self):
        with self.fetch("/api/pet-samples") as response:
            self.assertEqual(json.load(response), {"pets": []})
        for suffix in ("chip", "jester", "unknown", "../Chip.pet", "%2e%2e%2fChip.pet", "chip?path=x"):
            with self.subTest(suffix=suffix), self.fetch(f"/api/pet-samples/{suffix}") as response:
                self.assertEqual(response.status, 404)
        with self.fetch("/api/pet-samples?path=x") as response:
            self.assertEqual(response.status, 400)

    def test_sample_size_limit(self):
        chip = self.sample_root / "Chip.pet"
        try:
            with chip.open("wb") as source:
                source.truncate(16 * 1024 * 1024 + 1)
            with self.fetch("/api/pet-samples/chip") as response:
                self.assertEqual(response.status, 422)
                self.assertIn("16 MiB", json.load(response)["error"])
        finally:
            chip.unlink(missing_ok=True)

    def test_native_clothing_resources_contract(self):
        identity = "clothing-0123456789abcdef"
        catalog = {"version": 1, "scope": "clothing-catalog", "clothes": [{"id": identity}]}
        packet = {"version": 1, "scope": "clothing-resources", "clothingId": identity, "modules": []}
        def resource(_store, requested):
            if requested != identity:
                raise AssetError("Unknown clothing")
            return packet
        with patch("petz.server.native_clothing_catalog", return_value=catalog) as listing, patch(
                "petz.server.native_clothing_resource_packet", side_effect=resource) as resources:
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
        with patch("petz.server.native_startup_resource_packet", return_value=payload) as packet:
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
        with patch("petz.server.native_startup_resource_packet", side_effect=AssetError("Missing startup resource")):
            with self.fetch("/api/native-startup-resources/cat-test") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing startup resource"})

    def test_native_sound_resources_contract(self):
        payload = {"version": 1, "scope": "sound-playback-cat", "modules": []}
        with patch("petz.server.native_sound_resource_packet", return_value=payload) as packet:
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
        with patch("petz.server.load_native_font_packet", return_value=payload) as packet:
            with self.fetch("/api/native-font-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
            self.assertEqual(packet.call_args.args[0].name, "native-fonts.json")
            for path, code in (("/api/native-font-resources?path=private", 400),
                               ("/api/native-font-resources/extra", 404)):
                with self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("petz.server.load_native_font_packet", side_effect=AssetError("Missing converted fonts")):
            with self.fetch("/api/native-font-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing converted fonts"})

    def test_native_splash_font_resources_contract(self):
        payload = {"format": "petz-gdi-font-v1", "fonts": [{"size": 1, "style": 1}]}
        with patch("petz.server.load_native_font_packet", return_value=payload) as packet:
            with self.fetch("/api/native-application-splash-fonts") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
            self.assertEqual(packet.call_args.args[0].name, "native-splash-fonts.json")
            for path, code in (("/api/native-application-splash-fonts?path=private", 400),
                               ("/api/native-application-splash-fonts/extra", 404)):
                with self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("petz.server.load_native_font_packet", side_effect=AssetError("Missing converted fonts")):
            with self.fetch("/api/native-application-splash-fonts") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing converted fonts"})

    def test_native_shell_media_sources_contract(self):
        payload = {"format": "petz-native-shell-media-v1", "resources": []}
        with patch("petz.server.native_shell_media_sources", return_value=payload) as packet:
            with self.fetch("/api/native-shell-media-sources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-shell-media-sources?path=private", 400),
                               ("/api/native-shell-media-sources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("petz.server.native_shell_media_sources", side_effect=AssetError("Missing shell bitmap")):
            with self.fetch("/api/native-shell-media-sources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing shell bitmap"})

    def test_native_application_icon_sources_contract(self):
        payload = {"format": "petz-native-application-icon-v1", "resources": []}
        with patch("petz.server.native_application_icon_sources", return_value=payload) as packet:
            with self.fetch("/api/native-application-icon-sources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-application-icon-sources?path=private", 400),
                               ("/api/native-application-icon-sources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("petz.server.native_application_icon_sources", side_effect=AssetError("Missing application icon")):
            with self.fetch("/api/native-application-icon-sources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing application icon"})

    def test_native_application_ui_sources_contract(self):
        payload = {"format": "petz-native-application-ui-v1", "resources": []}
        with patch("petz.server.native_application_ui_sources", return_value=payload) as packet:
            with self.fetch("/api/native-application-ui-sources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-application-ui-sources?path=private", 400),
                               ("/api/native-application-ui-sources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("petz.server.native_application_ui_sources", side_effect=AssetError("Missing application UI")):
            with self.fetch("/api/native-application-ui-sources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing application UI"})

    def test_native_application_splash_sources_contract(self):
        payload = {"format": "petz-native-application-splash-v1", "resources": []}
        with patch("petz.server.native_application_splash_sources", return_value=payload) as packet:
            with self.fetch("/api/native-application-splash-sources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-application-splash-sources?path=private", 400),
                               ("/api/native-application-splash-sources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("petz.server.native_application_splash_sources", side_effect=AssetError("Missing application splash")):
            with self.fetch("/api/native-application-splash-sources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing application splash"})

    def test_native_adoption_resources_contract(self):
        payload = {"version": 1, "scope": "adoption-startup-resources", "modules": []}
        with patch("petz.server.native_adoption_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-adoption-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-adoption-resources?path=private", 400),
                               ("/api/native-adoption-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("petz.server.native_adoption_resource_packet", side_effect=AssetError("Missing adoption resource")):
            with self.fetch("/api/native-adoption-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing adoption resource"})

    def test_native_family_room_resources_contract(self):
        payload = {"version": 1, "scope": "family-room-startup-resources", "modules": []}
        with patch("petz.server.native_family_room_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-family-room-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-family-room-resources?path=private", 400),
                               ("/api/native-family-room-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("petz.server.native_family_room_resource_packet", side_effect=AssetError("Missing Family Room resource")):
            with self.fetch("/api/native-family-room-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing Family Room resource"})

    def test_native_nursery_resources_contract(self):
        payload = {"version": 1, "scope": "nursery-startup-resources", "modules": []}
        with patch("petz.server.native_nursery_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-nursery-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-nursery-resources?path=private", 400),
                               ("/api/native-nursery-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("petz.server.native_nursery_resource_packet", side_effect=AssetError("Missing Nursery resource")):
            with self.fetch("/api/native-nursery-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing Nursery resource"})

    def test_native_enchanted_box_resources_contract(self):
        payload = {"version": 1, "scope": "enchanted-box-resources", "modules": []}
        with patch("petz.server.native_enchanted_box_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-enchanted-box-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-enchanted-box-resources?path=private", 400),
                               ("/api/native-enchanted-box-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("petz.server.native_enchanted_box_resource_packet", side_effect=AssetError("Missing Enchanted Box resource")):
            with self.fetch("/api/native-enchanted-box-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing Enchanted Box resource"})

    def test_native_family_room_toy_resources_contract(self):
        payload = {"version": 1, "scope": "family-room-toy-resources", "modules": []}
        with patch("petz.server.native_family_room_toy_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-family-room-toy-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-family-room-toy-resources?path=private", 400),
                               ("/api/native-family-room-toy-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("petz.server.native_family_room_toy_resource_packet", side_effect=AssetError("Missing Family Room toy")):
            with self.fetch("/api/native-family-room-toy-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing Family Room toy"})

    def test_native_case_resources_contract(self):
        payload = {"version": 1, "scope": "case-startup-resources", "modules": [], "files": []}
        with patch("petz.server.native_case_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-case-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-case-resources?path=private", 400),
                               ("/api/native-case-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("petz.server.native_case_resource_packet", side_effect=AssetError("Missing suitcase resource")):
            with self.fetch("/api/native-case-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing suitcase resource"})

    def test_native_mouse_resources_contract(self):
        payload = {"version": 1, "scope": "mouse-startup-resources", "modules": []}
        with patch("petz.server.native_mouse_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-mouse-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-mouse-resources?path=private", 400),
                               ("/api/native-mouse-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("petz.server.native_mouse_resource_packet", side_effect=AssetError("Missing MouseSprite resource")):
            with self.fetch("/api/native-mouse-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing MouseSprite resource"})

    def test_native_intro_resources_contract(self):
        payload = {"version": 1, "scope": "intro-retail-resources", "modules": []}
        with patch("petz.server.native_intro_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-intro-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-intro-resources?path=private", 400),
                               ("/api/native-intro-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("petz.server.native_intro_resource_packet", side_effect=AssetError("Missing Intro Retail resource")):
            with self.fetch("/api/native-intro-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing Intro Retail resource"})

    def test_native_editor_resources_contract(self):
        payload = {"version": 1, "scope": "editor-resources", "modules": []}
        with patch("petz.server.native_editor_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-editor-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-editor-resources?path=private", 400),
                               ("/api/native-editor-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("petz.server.native_editor_resource_packet", side_effect=AssetError("Missing Editor resource")):
            with self.fetch("/api/native-editor-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing Editor resource"})

    def test_native_case_toy_resources_contract(self):
        payload = {"version": 1, "scope": "case-toy-resources", "modules": []}
        with patch("petz.server.native_case_toy_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-case-toy-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-case-toy-resources?path=private", 400),
                               ("/api/native-case-toy-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("petz.server.native_case_toy_resource_packet", side_effect=AssetError("Missing suitcase toy")):
            with self.fetch("/api/native-case-toy-resources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing suitcase toy"})

    def test_native_toy_resources_contract(self):
        payload = {"version": 1, "scope": "adoption-toy-resources", "modules": []}
        with patch("petz.server.native_toy_resource_packet", return_value=payload) as packet:
            with self.fetch("/api/native-toy-resources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), payload)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
            for path, code in (("/api/native-toy-resources?path=private", 400),
                               ("/api/native-toy-resources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            packet.assert_called_once()
        with patch("petz.server.native_toy_resource_packet", side_effect=AssetError("Missing starter toy resource")):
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
        with patch("petz.server.native_palette_sources", return_value=payload) as sources:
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
        with patch("petz.server.native_palette_sources", side_effect=AssetError("Missing original palette")):
            with self.fetch("/api/native-palette-sources") as response:
                self.assertEqual(response.status, 422)
                self.assertEqual(json.load(response), {"error": "Missing original palette"})

    def test_native_state_name_sources_contract(self):
        payload = {"format": "petz-native-state-names-v1", "resources": []}
        with patch("petz.server.native_state_name_sources", return_value=payload) as sources:
            with self.fetch("/api/native-state-name-sources") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(response.headers["Cache-Control"], "no-store")
                self.assertEqual(json.load(response), payload)
            for path, code in (("/api/native-state-name-sources?path=private", 400),
                               ("/api/native-state-name-sources/extra", 404)):
                with self.subTest(path=path), self.fetch(path) as response:
                    self.assertEqual(response.status, code)
            sources.assert_called_once()
        with patch("petz.server.native_state_name_sources", side_effect=AssetError("Missing original state names")):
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
        for name, breed in (("Chip.pet", "Scottie"), ("Jester.pet", "Calico")):
            path = FIXTURE_PETS / name
            if not path.exists():
                continue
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

    def test_scene(self):
        with self.fetch("/api/scenes/scene-test") as response:
            self.assertEqual(response.headers["Content-Type"], "image/bmp")
            self.assertEqual(response.read(), b"BM-test")

    def test_foot_sprite_route_and_invalid_requests(self):
        for code in ("C1", "D1", "G1", "S1", "W1"):
            with self.subTest(code=code), self.fetch(f"/api/foot-sprites/{code}") as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), {"code": code, "sequence": "FootA", "frames": []})
        for suffix, status in (("d1", 422), ("unknown", 422), ("", 422), ("D1?frame=0", 400),
                               ("..%2FD1", 422)):
            with self.subTest(suffix=suffix), self.fetch("/api/foot-sprites/" + suffix) as response:
                self.assertEqual(response.status, status)
                self.assertIn("error", json.load(response))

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
                     "/%2e%2e/petz/server.py", "/api/scenes/../../anything", "/petz/server.py",
                     "/api/scripts/other", "/api/motion/other", "/api/scripts/nested/cat-test"):
            with self.subTest(path=path), self.fetch(path) as response:
                self.assertEqual(response.status, 404)


if __name__ == "__main__":
    unittest.main()
