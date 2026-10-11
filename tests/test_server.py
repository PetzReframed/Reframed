import json
from pathlib import Path
import threading
from http.server import ThreadingHTTPServer
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from petz.assets import AssetError
from petz.server import handler_for


class TestStore:
    breeds = {"cat-test": ("cat", Path("example.cat"))}
    scenes = {"scene-test": Path("example.env")}

    def catalog(self):
        return {"breeds": [], "scenes": []}

    def model(self, breed_id, animation=0, *, frame_ids=None):
        if frame_ids is not None:
            if 99999 in frame_ids:
                raise AssetError("Frame index out of range")
            return {"frameIds": frame_ids}
        if animation > 10:
            raise AssetError("Animation index out of range")
        return {"animation": animation}

    def scene(self, scene_id):
        return b"BM-test"

    def orientation(self, breed_id, animation, ball):
        if animation > 10 or ball >= 67:
            raise AssetError("Raw orientation out of range")
        return {"animation": animation, "ball": ball, "rotations": [[-128, 0, 127]]}

    def texture_model(self, breed_id, animation):
        if animation > 10:
            raise AssetError("Animation out of range")
        return {"animation": animation, "frameRotations": [[[-128, 0, 127]]]}

    def age_scales(self, breed_id):
        return {"scope": "scales-only", "adult": {"points": 110, "balls": 110},
                "juvenile": {"points": 87, "balls": 96}}


class ServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with (patch("petz.server.ScriptLibrary") as library, patch("petz.server.SoundLibrary") as sound_library,
              patch("petz.server.TextureLibrary") as texture_library):
            cls.scripts = library.return_value
            cls.sounds = sound_library.return_value
            cls.sounds.clip.return_value = ({"id": 3, "name": "TEST"}, b"RIFF-test")
            cls.textures = texture_library.return_value
            cls.textures.describe.return_value = {"textures": []}
            cls.textures.clip.return_value = ({"index": 0}, b"\x89PNG-test")
            cls.scripts.describe.return_value = {"source": "species:CAT", "actionCount": 2}
            cls.scripts.preview.return_value = {"frameIds": [1, 2, 3]}
            cls.server = ThreadingHTTPServer(("127.0.0.1", 0), handler_for(TestStore()))
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f"http://127.0.0.1:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=5)

    def fetch(self, path, data=None, content_type="application/json"):
        try:
            request = Request(self.url + path, data=data, headers={"Content-Type": content_type})
            return urlopen(request, timeout=5)
        except HTTPError as response:
            return response

    def test_health(self):
        with self.fetch("/api/health") as response:
            self.assertEqual(json.load(response)["status"], "ok")

    def test_static_and_headers(self):
        for path in ("/", "/app.js", "/renderer.js", "/motion.js", "/audio.js", "/style.css", "/scripts", "/scripts.js",
                     "/tests/renderer", "/tests/renderer.test.js", "/script-vm.js", "/transitions.js",
                     "/tests/scripts", "/tests/script-vm.test.js", "/textures", "/textures.js", "/texture-placement.js",
                     "/texture-orientation.js", "/texture-body.js"):
            with self.subTest(path=path), self.fetch(path) as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(response.headers["X-Content-Type-Options"], "nosniff")
                self.assertIn("object-src 'none'", response.headers["Content-Security-Policy"])
                self.assertGreater(len(response.read()), 100)

    def test_catalog(self):
        with self.fetch("/api/catalog") as response:
            self.assertEqual(json.load(response), {"breeds": [], "scenes": []})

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

    def test_script_summary(self):
        with self.fetch("/api/scripts/cat-test?source=species:CAT") as response:
            self.assertEqual(json.load(response)["actionCount"], 2)
        self.scripts.describe.assert_called_with("cat-test", "species:CAT", None, 0)

    def test_motion_preview(self):
        with self.fetch("/api/motion/cat-test?source=species:CAT&action=1&script=2") as response:
            self.assertEqual(json.load(response)["frameIds"], [1, 2, 3])
        self.scripts.preview.assert_called_with("cat-test", "species:CAT", 1, 2)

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
