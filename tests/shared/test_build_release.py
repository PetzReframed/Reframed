"""Release build (tools/shared/build_release.py): structure, staleness and serving.

Behaviour equivalence is the lockstep gate's job (tests/petz/check_release_lockstep.py);
these tests check that the build applies to the current source, fails loudly
when its source snippets change, and that the server serves the copy it built.
"""
import re
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from tools.shared import build_release
from tools.shared.build_release import BuildError, build, build_current, field_names

ROOT = Path(__file__).resolve().parents[2]
NODE = shutil.which('node')


class ReleaseBuildTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory = tempfile.TemporaryDirectory(prefix="petz-release-test-")
        cls.out = Path(cls.directory.name) / "web-release"
        cls.manifest = build(out=cls.out)

    @classmethod
    def tearDownClass(cls):
        cls.directory.cleanup()

    def test_copies_every_source_file_and_changes_only_transformed_ones(self):
        sources = sorted(p.relative_to(build_release.WEB_ROOT).as_posix() for p in build_release.WEB_ROOT.rglob("*")
                         if p.is_file() and "__pycache__" not in p.parts)
        built = sorted(p.relative_to(self.out).as_posix() for p in self.out.rglob("*") if p.is_file())
        self.assertEqual(built, sorted([*sources, build_release.MANIFEST]))
        self.assertEqual(self.manifest["changed"], ["petz/native-actor-storage.js"])
        for name in sources:
            if name not in self.manifest["changed"]:
                self.assertEqual((self.out / name).read_bytes(), (build_release.WEB_ROOT / name).read_bytes(), name)

    def test_generated_accessors_cover_canonical_source_names_once(self):
        text = (self.out / "petz/native-actor-storage.js").read_text(encoding="utf-8")
        rows = re.findall(r'^\["((?:field|flag)[0-9a-f]+)",\{relative:(\d+),flag:(true|false),', text, re.M)
        names = field_names({p.relative_to(build_release.WEB_ROOT).as_posix(): p.read_text(encoding="utf-8") for p in build_release.WEB_ROOT.glob("petz/*.js")})
        self.assertEqual([(n, int(r), f == "true") for n, r, f in rows], names)
        for name, relative, flag in names:
            self.assertEqual(name, ("flag" if flag else "field") + format(relative, "x"))
        self.assertEqual(len(re.findall(r'^\{name:"(?:field|flag)[0-9a-f]+",index:\d+,target:"field[0-9a-f]+"', text, re.M)), 59 * 46)

    @unittest.skipUnless(NODE, "Node required")
    def test_built_module_parses(self):
        result = subprocess.run([str(NODE), "--input-type=module", "-e",
                                 f"await import({(self.out / 'petz' / 'native-actor-storage.js').as_uri()!r});"],
                                capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)

    @unittest.skipUnless(NODE, "Node required")
    def test_generated_storage_matches_canonical_pointer_and_width_semantics(self):
        result = subprocess.run([NODE, str(ROOT / "tests/petz/check-release-storage-parity.mjs"), str(self.out)],
                                capture_output=True, text=True, timeout=60)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_server_serves_the_given_module_root(self):
        import threading
        from unittest.mock import patch
        from urllib.request import urlopen
        from server.shared.server import PetzHTTPServer, handler_for
        from tests.petz.test_server import TestStore
        with (patch("server.shared.server.ScriptLibrary"), patch("server.shared.server.SoundLibrary"), patch("server.shared.server.TextureLibrary"),
              patch("server.shared.server.ToolboxAssets"), patch("server.shared.server.CursorAssets")):
            servers = {root: PetzHTTPServer(("127.0.0.1", 0), handler_for(TestStore(), **({} if root is None else {"web_root": root})))
                       for root in (None, self.out)}
        try:
            for server in servers.values():
                threading.Thread(target=server.serve_forever, daemon=True).start()
            for root, expected in ((None, build_release.WEB_ROOT), (self.out, self.out)):
                url = f"http://127.0.0.1:{servers[root].server_port}/petz/native-actor-storage.js"
                with urlopen(url) as response:
                    self.assertEqual(response.read(), (expected / "petz/native-actor-storage.js").read_bytes())
                    self.assertEqual(response.headers["Cross-Origin-Embedder-Policy"], "require-corp")
        finally:
            for server in servers.values():
                server.shutdown()
                server.server_close()


class ReleaseBuildInputTests(unittest.TestCase):
    def test_staleness_follows_source(self):
        with tempfile.TemporaryDirectory() as directory:
            web = Path(directory) / "web"
            (web / "petz").mkdir(parents=True)
            script = web / "petz" / "app.js"
            script.write_bytes(b"export const frame = 1;\n")
            binary = web / "picture.bin"
            binary.write_bytes(b"\x00\xff")
            out = Path(directory) / "out"
            build(web, out, passes=[])
            self.assertTrue(build_current(web, out))
            script.write_bytes(b"export const frame = 2;\n")
            self.assertFalse(build_current(web, out))
            script.write_bytes(b"export const frame = 1;\n")
            binary.write_bytes(b"\xff\x00")
            self.assertFalse(build_current(web, out))
            binary.write_bytes(b"\x00\xff")
            self.assertTrue(build_current(web, out))
            binary.rename(web / "renamed.bin")
            self.assertFalse(build_current(web, out))

    def test_a_refused_rename_is_tried_again_until_the_lock_clears(self):
        # Windows refuses the rename while another process still reads the new files.
        with tempfile.TemporaryDirectory() as directory:
            web = Path(directory) / "web"
            (web / "petz").mkdir(parents=True)
            (web / "petz" / "app.js").write_bytes(b"export const frame = 1;\n")
            out = Path(directory) / "out"
            rename, refusals = Path.rename, []

            def locked(source, target):
                if len(refusals) < 2:
                    refusals.append(source)
                    raise PermissionError(13, "Access is denied", str(source))
                return rename(source, target)

            with mock.patch.object(Path, "rename", locked), mock.patch.object(build_release.time, "sleep") as sleep:
                build(web, out, passes=[])
            self.assertEqual(len(refusals), 2)
            self.assertEqual(sleep.call_count, 2)
            self.assertTrue(build_current(web, out))

    def test_a_rename_that_stays_refused_fails_with_its_error(self):
        with tempfile.TemporaryDirectory() as directory:
            web = Path(directory) / "web"
            (web / "petz").mkdir(parents=True)
            (web / "petz" / "app.js").write_bytes(b"export const frame = 1;\n")
            out = Path(directory) / "out"

            def locked(source, target):
                raise PermissionError(13, "Access is denied", str(source))

            with mock.patch.object(Path, "rename", locked), mock.patch.object(build_release.time, "sleep") as sleep:
                with self.assertRaises(PermissionError):
                    build(web, out, passes=[])
            self.assertEqual(sleep.call_count, build_release.RENAME_ATTEMPTS - 1)
            self.assertFalse(out.exists())

    def test_changed_source_snippet_fails_the_build(self):
        with tempfile.TemporaryDirectory() as directory:
            web = Path(directory) / "web"
            storage = web / "petz/native-actor-storage.js"
            storage.parent.mkdir(parents=True)
            original = (build_release.WEB_ROOT / "petz/native-actor-storage.js").read_text(encoding="utf-8")
            changed = original.replace("flag ? byteAccessor(property, relative) : fieldAccessor(property, relative)", "flag ? byteAccessor(property,relative) : fieldAccessor(property, relative)")
            self.assertNotEqual(original, changed)
            storage.write_text(changed, encoding="utf-8")
            with self.assertRaises(BuildError):
                build(web, Path(directory) / "out")
            self.assertFalse((Path(directory) / "out").exists())

    def test_pointer_slot_guard_rejects_fast_path_and_fallback_drift(self):
        original = (build_release.WEB_ROOT / "petz/native-actor-storage.js").read_text(encoding="utf-8")
        self.assertEqual(original.count(build_release.READ_POINTER_SLOT), 1)
        for old, new in [
            ("absolute + 4 <= s.slotLimit", "absolute + 4 < s.slotLimit"),
            ("s.slotLimit < 0", "s.slotLimit <= 0"),
            ("return s.memory.readPointer(s.backing, absolute);", "return null;"),
        ]:
            with self.subTest(changed=old):
                changed = build_release.READ_POINTER_SLOT.replace(old, new)
                self.assertNotEqual(changed, build_release.READ_POINTER_SLOT)
                files = {"petz/native-actor-storage.js": original.replace(build_release.READ_POINTER_SLOT, changed)}
                with self.assertRaisesRegex(BuildError, "readPointerSlot changed"):
                    build_release.pass_record_accessors(files)
                self.assertNotIn("const RELEASE_FIELD_ACCESSORS", files["petz/native-actor-storage.js"])

    def test_accessor_body_drift_fails_before_transform(self):
        original = (build_release.WEB_ROOT / "petz/native-actor-storage.js").read_text(encoding="utf-8")
        for old, new in [("kinds !== null", "kinds != null"),
                         ("pointerMember(s.pointers, absolute)", "s.pointers.has(absolute)"),
                         ("relative + 1 > s.layout.length", "relative + 1 >= s.layout.length")]:
            with self.subTest(changed=old):
                changed = build_release.ACCESSOR_BODIES.replace(old, new)
                self.assertNotEqual(changed, build_release.ACCESSOR_BODIES)
                files = {"petz/native-actor-storage.js": original.replace(build_release.ACCESSOR_BODIES, changed)}
                with self.assertRaisesRegex(BuildError, "accessor bodies changed"):
                    build_release.pass_record_accessors(files)
                self.assertEqual(files["petz/native-actor-storage.js"], original.replace(build_release.ACCESSOR_BODIES, changed))


if __name__ == "__main__":
    unittest.main()
