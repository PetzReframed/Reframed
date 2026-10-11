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


class ServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with patch("petz.server.ScriptLibrary") as library:
            cls.scripts = library.return_value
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
        for path in ("/", "/app.js", "/renderer.js", "/motion.js", "/style.css", "/scripts", "/scripts.js",
                     "/tests/renderer", "/tests/renderer.test.js", "/script-vm.js", "/transitions.js",
                     "/tests/scripts", "/tests/script-vm.test.js"):
            with self.subTest(path=path), self.fetch(path) as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(response.headers["X-Content-Type-Options"], "nosniff")
                self.assertIn("object-src 'none'", response.headers["Content-Security-Policy"])
                self.assertGreater(len(response.read()), 100)

    def test_catalog(self):
        with self.fetch("/api/catalog") as response:
            self.assertEqual(json.load(response), {"breeds": [], "scenes": []})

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
