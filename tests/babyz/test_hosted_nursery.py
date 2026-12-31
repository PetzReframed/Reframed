from base64 import b64encode
import gzip
import json
from hashlib import sha256
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
from tempfile import TemporaryDirectory
from threading import Thread
from types import SimpleNamespace
import unittest
from urllib.parse import urljoin
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from tools.babyz.hosted_nursery import write_hosted_nursery


class HostedNurseryTests(unittest.TestCase):
    def test_only_a_page_prepared_with_a_baby_offers_its_download(self):
        from tests.babyz.check_browser_authored_nursery import authored_kept_save
        from tools.babyz.nursery_browser import storage_panel
        self.assertNotIn('id="babyz-download-baby"', storage_panel("Kitchen", None))
        self.assertNotIn('.baby', storage_panel("Kitchen", None))
        self.assertIn('accept=".zip,application/zip,.baby"', storage_panel("Kitchen", authored_kept_save()))
        self.assertIn('id="babyz-download-baby" disabled>Download .baby</button>',
                      storage_panel("Kitchen", authored_kept_save()))

    def test_backdrop_url_and_conditional_response_identify_the_served_png(self):
        from tests.babyz.check_browser_authored_nursery import authored_nursery_server
        with authored_nursery_server() as url:
            with urlopen(url, timeout=5) as page:
                html = page.read().decode("utf-8")
            match = re.search(r'<img class="backdrop"[^>]*src="(\./assets/[a-f0-9]{64}\.png)"', html)
            self.assertIsNotNone(match)
            source = urljoin(url, match[1])
            with urlopen(source, timeout=5) as response:
                body = response.read()
                digest = sha256(body).hexdigest()
                tag = response.headers["ETag"]
                self.assertEqual(body[:8], b"\x89PNG\r\n\x1a\n")
                self.assertEqual(response.headers.get_content_type(), "image/png")
                self.assertEqual(source, f"{url}assets/{digest}.png")
                self.assertEqual(tag, f'"{digest}"')
            with self.assertRaises(HTTPError) as cached:
                urlopen(Request(source, headers={"If-None-Match": tag}), timeout=5)
            with cached.exception as response:
                self.assertEqual(response.code, 304)
                self.assertEqual(response.headers["ETag"], tag)
                self.assertEqual(response.read(), b"")

    def test_exported_browser_copy_reopens_with_native_reader(self):
        from tests.babyz.baby_fixture import baby_name
        from tests.babyz.check_browser_authored_nursery import authored_save
        from tools.babyz.nursery_browser import saved_baby_identity, saved_body_parts
        original = authored_save()
        target = baby_name("copy") + "é"
        root = Path(__file__).resolve().parents[2]
        rename = """import {readFileSync} from 'node:fs';
          import {renameBabySave} from './web/babyz/save-copy.mjs';
          process.stdout.write(renameBabySave(readFileSync(0), process.argv[1]));"""
        copy = subprocess.run(['node', '--input-type=module', '-e', rename, target], cwd=root,
                              input=original, stdout=subprocess.PIPE, timeout=10, check=True).stdout
        self.assertEqual(saved_baby_identity(copy), (target, saved_baby_identity(original)[1]))
        body, portrait = saved_body_parts(copy)
        self.assertEqual(body, b'pfmagic1\0authored history\0')
        self.assertEqual(len(portrait), 44)
        self.assertEqual(copy[0x31e:], original[0x31e:])

    def test_authored_playback_and_style_are_served_by_production(self):
        from tests.babyz.check_browser_authored_nursery import authored_nursery_server
        with authored_nursery_server() as url:
            with urlopen(url, timeout=5) as response:
                html = response.read().decode('utf-8')
                self.assertEqual(response.headers['Cross-Origin-Embedder-Policy'], 'require-corp')
                self.assertIn("style-src 'self'", response.headers['Content-Security-Policy'])
            assets = re.findall(r'(?:src|href)="(\./assets/([a-f0-9]{64})\.(css|mjs))"', html)
            self.assertIn('id="baby-save-copy"', html)
            self.assertIn('id="babyz-storage"', html)
            # Four room modules, the save panel's and the storage controls' loaders.
            self.assertCountEqual([ext for _, _, ext in assets], ['css'] + ['mjs'] * 6)
            # The modules the loaders import, among them the shared backup code and its language catalog, are named by
            # the page without being loaded with it.
            listing = re.search(r'<script type="application/json" data-page-modules>(.*?)</script>', html)[1]
            modules = [re.fullmatch(r'(\./assets/([a-f0-9]{64})\.(js|mjs|json))', path).groups()
                       for path in json.loads(listing)]
            self.assertIn('json', [ext for _, _, ext in modules])
            self.assertNotIn('importmap', html)
            types = {'css': 'text/css', 'js': 'text/javascript', 'mjs': 'text/javascript', 'json': 'application/json'}
            for path, digest, extension in assets + modules:
                with urlopen(urljoin(url, path), timeout=5) as response:
                    self.assertEqual(sha256(response.read()).hexdigest(), digest)
                    self.assertEqual(response.headers.get_content_type(), types[extension])
                    self.assertIn('immutable', response.headers['Cache-Control'])

    def test_reads_inline_elements_as_html_and_preserves_script_text(self):
        body = "export const label = 'A & B';\n"
        comment = "<!-- <script>Nursery example</script> -->"
        with TemporaryDirectory() as temp:
            output = Path(temp) / "babyz"
            write_hosted_nursery(comment + "\n<SCRIPT TYPE='module'>"+body+"</SCRIPT >", output)
            asset = next((output / "assets").glob("*.mjs"))
            self.assertEqual(asset.read_bytes(), body.encode())
            self.assertEqual((output / "index.html").read_text(),
                             comment + f'\n<script type="module" src="./assets/{asset.name}"></script>')

    def test_bar_and_stain_frame_data_use_the_hosted_png_path(self):
        embedded = "data:image/png;base64,AQID"
        corners = {"TR": {"pictures": [["left:10px", embedded]]}}
        stains = {"184": [[[0, 0, 12, 8, embedded]]]}
        page = (f'<script type="application/json" id="house-bar-corners">{json.dumps(corners)}</script>'
                f'<script type="application/json" id="food-stain-frames">{json.dumps(stains)}</script>')
        with TemporaryDirectory() as temp:
            output = Path(temp) / "babyz"
            write_hosted_nursery(page, output)
            html = (output / "index.html").read_text(encoding="utf-8")
            hosted = f"./assets/{sha256(bytes([1, 2, 3])).hexdigest()}.png"
            self.assertEqual(html, page.replace(embedded, hosted))
            self.assertTrue((output / hosted).is_file())

    def test_materializes_assets_and_keeps_audio_slot_references(self):
        page = '''<style>img { display:block }</style>
<img style="left:10%" src="data:image/png;base64,AQID">
<img style="left:10%" src="data:image/png;base64,AQID">
<script type="application/json" id="audio">{"clips":["data:audio/wav;base64,BAUG"],"open":[0,null,0]}</script>
<script>const encoded = "data:image/png;base64,AQID";</script>
<script type="module">export const active = true;</script>'''
        with TemporaryDirectory() as temp:
            output = Path(temp) / "babyz"
            write_hosted_nursery(page, output)
            html = (output / "index.html").read_text(encoding="utf-8")
            files = {p.suffix: p for p in (output / "assets").iterdir()}
            self.assertEqual(set(files), {".png", ".wav", ".js", ".mjs", ".css"})
            self.assertEqual(files[".png"].read_bytes(), bytes([1, 2, 3]))
            self.assertEqual(files[".wav"].read_bytes(), bytes([4, 5, 6]))
            self.assertEqual(html.count(files[".png"].name), 2)
            bank = json.loads(html.split('id="audio">')[1].split("</script>")[0])
            self.assertEqual(bank, {"clips": [f'./assets/{files[".wav"].name}'], "open": [0, None, 0]})
            self.assertEqual(html.count('data-nursery-style="0"'), 2)
            self.assertIn('[data-nursery-style="0"] { left:10% }', files[".css"].read_text())
            self.assertIn('data:image/png;base64,AQID', files[".js"].read_text())
            self.assertIn(f'<script type="module" src="./assets/{files[".mjs"].name}">', html)
            with self.assertRaises(FileExistsError):
                write_hosted_nursery("", output)

    def test_the_page_and_its_text_files_get_gzip_and_brotli_that_production_sends(self):
        # The prepared directory carries them in http-compression/ (babyz/README.md#compression); its pictures and
        # recordings stay plain.
        from deploy.server import GameServer, babyz_compression, load_babyz_nursery, production_handler
        from server.shared.crash_reports import CrashReportConfig
        from server.shared.server import handler_for
        script = "export const words = '" + "babble " * 400 + "';\n"
        picture = b64encode(bytes(2000)).decode()
        page = ("<style>" + ".scene { left: 0 }\n" * 200 + "</style>" + "<p>nursery</p>\n" * 400
                + f'<img src="data:image/png;base64,{picture}">' + f'<script type="module">{script}</script>')
        with TemporaryDirectory() as temp:
            output = Path(temp) / "babyz"
            write_hosted_nursery(page, output)
            files = {path.suffix: path for path in (output / "assets").iterdir()}
            self.assertEqual(set(files), {".css", ".mjs", ".png"})
            manifest = json.loads((output / "http-compression/http-compression.json").read_text(encoding="utf-8"))
            self.assertEqual(manifest["kind"], "babyz")
            self.assertEqual(sorted(entry["path"] for entry in manifest["entries"]),
                             sorted(["index.html", "assets/" + files[".css"].name, "assets/" + files[".mjs"].name]))
            self.assertEqual({"br" in entry for entry in manifest["entries"]}, {shutil.which("node") is not None})
            for entry in manifest["entries"]:
                encoded = (output / "http-compression" / entry["gzip"]).read_bytes()
                self.assertEqual(gzip.decompress(encoded), (output / entry["path"]).read_bytes())
                if os.name == "posix":
                    # The production image serves as another user than the one who prepared the directory.
                    self.assertEqual(stat.S_IMODE((output / "http-compression" / entry["gzip"]).stat().st_mode) & 0o444, 0o444)
            base = handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=output), runtime_config={}, web_root=output,
                               crash_report_config=CrashReportConfig(enabled=False, directory=Path(temp) / "reports"))
            handler = production_handler(base, babyz_nursery=load_babyz_nursery(output), compression=babyz_compression(output))
            with GameServer(("127.0.0.1", 0), handler) as server:
                thread = Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    url = f"http://127.0.0.1:{server.server_port}/babyz/"
                    for path, coded in (("", True), (f"assets/{files['.mjs'].name}", True), (f"assets/{files['.png'].name}", False)):
                        with urlopen(Request(url + path, headers={"Accept-Encoding": "gzip"}), timeout=5) as response:
                            body = response.read()
                            self.assertEqual(response.headers.get("Content-Encoding"), "gzip" if coded else None, path)
                        raw = (output / (path or "index.html")).read_bytes()
                        self.assertEqual(gzip.decompress(body) if coded else body, raw, path)
                finally:
                    server.shutdown()
                    thread.join()

    def test_a_rendered_song_becomes_a_flac_file_that_its_record_names(self):
        # The Family Room's records carry their songs as attribute values (babyz/songs.md#the-prepared-family-room).
        song = b"fLaC\0\0\0\x22"
        page = (f'<svg><g data-record="0" data-audio="data:audio/flac;base64,{b64encode(song).decode()}"></g>'
                f'<g data-record="1" data-audio="data:audio/flac;base64,{b64encode(song).decode()}"></g></svg>')
        with TemporaryDirectory() as temp:
            output = Path(temp) / "babyz"
            write_hosted_nursery(page, output)
            html = (output / "index.html").read_text(encoding="utf-8")
            asset, = (output / "assets").iterdir()
            self.assertEqual((asset.name, asset.read_bytes()), (f"{sha256(song).hexdigest()}.flac", song))
            self.assertEqual(html.count(f'data-audio="./assets/{asset.name}"'), 2)
            self.assertNotIn("data:audio/flac", html)

    def test_start_and_house_menu_styles_match_petz_reframed_menubar(self):
        from tools.babyz.hosted_nursery import START_PAGE_STYLE
        from tools.babyz.house_browser import HOUSE_STYLE
        for sheet in (START_PAGE_STYLE, HOUSE_STYLE):
            self.assertIn(":root { color-scheme:light }", sheet)
            self.assertIn("background:ButtonFace; color:ButtonText; border:0;", sheet)
            self.assertIn("border:1px solid ButtonShadow", sheet)
            toolbar_rule = next(line for line in sheet.split("}") if "#house-toolbar {" in line or "[data-idle-bar]) {" in line)
            self.assertNotIn("border-bottom", toolbar_rule)
            self.assertNotIn("#d4d0c8", toolbar_rule)
        self.assertIn("border:0; box-sizing:border-box", START_PAGE_STYLE)
        self.assertNotIn("border:2px solid #808080", START_PAGE_STYLE)
        self.assertIn("background:ButtonFace; border:2px solid ButtonShadow; border-top:0", HOUSE_STYLE)
        self.assertIn("html[data-reframed-desktop=true], html[data-reframed-desktop=true] body", START_PAGE_STYLE)
        self.assertIn("html[data-reframed-desktop=true] #babyz-start-host [data-game-view]", START_PAGE_STYLE)
        self.assertIn("html:not([data-reframed-desktop=true]) #babyz-start-host .house-menu > button { min-height:44px }",
                      START_PAGE_STYLE)
        self.assertIn("html[data-reframed-desktop=true] #babyz-house {", HOUSE_STYLE)
        self.assertIn("width:min(var(--room-width), 100vw); border:0", HOUSE_STYLE)
        self.assertIn("html:not([data-reframed-desktop=true]) .house-menu > button { min-height:44px }", HOUSE_STYLE)

    def test_start_page_splits_the_house_into_a_lightweight_shell_and_compressed_payload(self):
        from server.shared.babyz_house import HOUSE_MARKER, load_stock_house, referenced_assets
        icon = b64encode(b"\x89PNG\r\n\x1a\nicon").decode()
        picture = b64encode(b"\x89PNG\r\n\x1a\nroom").decode()
        start_src = b64encode(b"export const start = true;\n").decode()
        backup_src = b64encode(b"export const backup = true;\n").decode()
        imports = json.dumps({"imports": {
            "babyz-module/babyz/start-page.mjs": f"data:text/javascript;base64,{start_src}",
            "babyz-module/babyz/backup.mjs": f"data:text/javascript;base64,{backup_src}",
        }})
        body = (f'<!doctype html><html lang="en"><meta charset="utf-8"><script type="importmap">{imports}</script>'
                f'<title>Babyz Reframed</title><link rel="apple-touch-icon" href="data:image/png;base64,{icon}">'
                '<style>.scene { display:block }</style>'
                '<main id="babyz-house"><div id="house-controls" data-size="1024,768"></div>'
                f'<form id="babyz-stock-form"></form><section class="house-room"><img style="left:5px" src="data:image/png;base64,{picture}"></section>'
                '<script type="module">import "babyz-module/babyz/backup.mjs";</script></main>'
                '<script>window.foley = true;</script>'
                '<script type="module">window.roomInit = true;</script></html>')
        with TemporaryDirectory() as temp:
            output = Path(temp) / "house"
            write_hosted_nursery(body, output, start_page=True)
            index_bytes = (output / "index.html").read_bytes()
            html = index_bytes.decode("utf-8")
            self.assertIn('id="babyz-start"', html)
            self.assertIn('data-babyz-stock-house="true"', html)
            self.assertIn('data-room-size="1024,768"', html)
            self.assertNotIn('class="house-room"', html)
            self.assertNotIn('id="babyz-house"', html)
            payload_rel = re.search(r'data-payload="(\./assets/[a-f0-9]{64}\.json)"', html)[1]
            payload = json.loads((output / payload_rel).read_text(encoding="utf-8"))
            self.assertEqual(payload["format"], "babyz-house-payload-v1")
            self.assertEqual(len(payload["styles"]), 1)
            self.assertIn('class="house-room"', payload["html"])
            self.assertIn('data-nursery-style="0"', payload["html"])
            self.assertEqual([item["type"] for item in payload["scripts"]], ["classic", "module", "module"])
            disk_assets = {p.name for p in (output / "assets").iterdir()}
            self.assertEqual(referenced_assets(index_bytes), disk_assets)
            (output / HOUSE_MARKER).write_text(sha256(index_bytes).hexdigest(), encoding="ascii")
            routes = load_stock_house(output)
            self.assertIn("/babyz/assets/" + Path(payload_rel).name, routes)
            manifest = json.loads((output / "http-compression/http-compression.json").read_text(encoding="utf-8"))
            self.assertIn("assets/" + Path(payload_rel).name, [row["path"] for row in manifest["entries"]])

            saved = Path(temp) / "saved"
            write_hosted_nursery(body.replace('id="babyz-stock-form"', 'id="babyz-saved-baby"'), saved, start_page=True)
            saved_bytes = (saved / "index.html").read_bytes()
            (saved / HOUSE_MARKER).write_text(sha256(saved_bytes).hexdigest(), encoding="ascii")
            with self.assertRaises(ValueError):
                load_stock_house(saved)
