import json
from contextlib import ExitStack
from pathlib import Path
import socket
import threading
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from petz.assets import AssetError
from petz.server import PetzHTTPServer, handler_for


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


class ServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sample_directory = tempfile.TemporaryDirectory()
        cls.sample_root = Path(cls.sample_directory.name)
        with (patch("petz.server.ScriptLibrary") as library, patch("petz.server.SoundLibrary") as sound_library,
              patch("petz.server.TextureLibrary") as texture_library):
            cls.scripts = library.return_value
            cls.sounds = sound_library.return_value
            cls.sounds.clip.return_value = ({"id": 3, "name": "TEST"}, b"RIFF-test")
            cls.textures = texture_library.return_value
            cls.textures.describe.return_value = {"textures": []}
            cls.textures.clip.return_value = ({"index": 0}, b"\x89PNG-test")
            cls.textures.individual.return_value = [{"key": "0:65", "png": "fixture"}]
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

    def test_health(self):
        with self.fetch("/api/health") as response:
            self.assertEqual(json.load(response)["status"], "ok")

    def test_module_connection_burst(self):
        with ExitStack() as cleanup:
            server = cleanup.enter_context(PetzHTTPServer(("127.0.0.1", 0), self.server.RequestHandlerClass))
            connections = [cleanup.enter_context(socket.create_connection(server.server_address, timeout=1))
                           for _ in range(32)]
            self.assertEqual(len(connections), 32)

    def test_static_and_headers(self):
        for path in ("/", "/app.js", "/renderer.js", "/motion.js", "/eyelids.js", "/audio.js", "/style.css", "/scripts", "/scripts.js",
                     "/tests/renderer", "/tests/renderer.test.js", "/script-vm.js", "/transitions.js",
                     "/tests/scripts", "/tests/script-vm.test.js", "/textures", "/textures.js", "/texture-placement.js",
                     "/texture-orientation.js", "/texture-body.js", "/ball-surface.js", "/color-state.js", "/paintball-geometry.js", "/paintball-surface.js", "/pets", "/pets.js", "/pet-save.js",
                     "/tests/pet-save", "/tests/pet-save.test.js", "/pet-preview.js", "/byte-patches.js", "/pet-document.js",
                     "/breed-file.js", "/tests/breed-file", "/tests/breed-file.test.js",
                     "/original", "/original-pet.js", "/individual-model.js", "/script-trace.js", "/goal-selection.js", "/tug-goal.js", "/food-acceptance.js", "/sprite-scene.js", "/toy-search.js", "/sprite-context.js", "/favorite-toy.js", "/toy-probe.js", "/pet-willingness.js", "/sprite-relationships.js", "/native-goals.js",
                     "/tug-execution.js", "/tug-execution-probe.js", "/tug-reward.js",
                     "/native-action-resets.js", "/native-docking-actions.js", "/native-pickup-action.js",
                     "/native-play-actions.js", "/native-locomotion-action.js",
                     "/tests/native-action-resets.test.js", "/tests/native-docking-actions.test.js",
                     "/tests/native-pickup-action.test.js", "/tests/native-play-actions.test.js",
                     "/tests/native-locomotion-action.test.js",
                     "/native-pet-state.js", "/native-stack-reset.js", "/native-sprite-kinematics.js",
                     "/native-locomotion-reached.js", "/native-toy-mouth-distance.js",
                     "/tests/native-pet-state.test.js", "/tests/native-stack-reset.test.js",
                     "/tests/native-sprite-kinematics.test.js", "/tests/native-locomotion-reached.test.js",
                     "/tests/native-toy-mouth-distance.test.js",
                     "/native-stack-rand.js", "/native-stack-operands.js", "/native-stack-compress.js",
                     "/native-script-queue.js", "/native-fudger-setup.js",
                     "/tests/native-stack-rand.test.js", "/tests/native-stack-operands.test.js",
                     "/tests/native-stack-compress.test.js", "/tests/native-script-queue.test.js",
                     "/tests/native-fudger-setup.test.js",
                     "/native-fudger-step.js", "/native-fudger-controls.js", "/native-fudger-pass.js",
                     "/native-stack-state.js", "/native-stack-playback.js",
                     "/tests/native-fudger-step.test.js", "/tests/native-fudger-controls.test.js",
                     "/tests/native-fudger-pass.test.js", "/tests/native-stack-state.test.js",
                     "/tests/native-stack-playback.test.js",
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
                     "/native-frame-data.js", "/native-script-storage.js", "/native-action-residency.js",
                     "/native-frame-data-destruction.js",
                     "/native-raw-frame-cache.js", "/native-raw-frame-release.js",
                     "/tests/native-frame-reference.test.js", "/tests/native-playback-context.test.js",
                     "/tests/native-light-frame-update.test.js", "/tests/native-frame-update.test.js",
                     "/tests/native-frame-geometry.test.js",
                     "/tests/native-secondary-playback.test.js", "/tests/native-stack-controller-commands.test.js",
                     "/tests/native-stack-effects.test.js", "/tests/native-frame-requests.test.js",
                     "/tests/native-stack-blocks.test.js", "/tests/native-layered-actions.test.js",
                     "/tests/native-stack-scheduling.test.js", "/tests/native-script-callbacks.test.js",
                     "/tests/native-stored-actions.test.js", "/tests/native-primary-action-commands.test.js",
                     "/tests/native-action-transitions.test.js",
                     "/tests/native-gaze-targets.test.js", "/tests/native-gaze-commands.test.js",
                     "/tests/native-dialog-coordination.test.js",
                     "/tests/native-spatial-commands.test.js", "/tests/native-raw-frame-offsets.test.js",
                     "/tests/native-sprite-selectors.test.js",
                     "/tests/native-sound-playback.test.js", "/tests/native-sound-names.test.js",
                     "/tests/native-sound-cache.test.js",
                     "/tests/native-frame-data.test.js", "/tests/native-script-storage.test.js",
                     "/tests/native-action-residency.test.js", "/tests/native-frame-data-destruction.test.js",
                     "/tests/native-raw-frame-cache.test.js", "/tests/native-raw-frame-release.test.js",
                     "/tests/original-pet", "/tests/original-pet.test.js"):
            with self.subTest(path=path), self.fetch(path) as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(response.headers["X-Content-Type-Options"], "nosniff")
                self.assertIn("object-src 'none'", response.headers["Content-Security-Policy"])
                self.assertGreater(len(response.read()), 100)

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
