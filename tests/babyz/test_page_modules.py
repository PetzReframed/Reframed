"""The import map of a prepared Babyz page and its hosted files (tools/babyz/page_modules.py, babyz/storage.md)."""
from base64 import b64decode
from hashlib import sha256
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
import unittest

from tools.babyz.hosted_nursery import write_hosted_nursery
from tools.babyz.kitchen_fridge import fridge_scripts
from tools.babyz.page_modules import (BUTTERFLY_MODULE, HOUSE_MODULES, ROOM_MODULES, SPECIFIER, SPEECH_MODULE,
                                      import_map, inline_module,
                                      module_script, module_sources)

ENTRY = """import {b} from "./b.mjs";
import words from '../c/words.json' with {type: 'json'};
export const later = () => import("./later.mjs");
export const elsewhere = () => import('./elsewhere.mjs');
"""


class PageModuleTests(unittest.TestCase):
    def setUp(self):
        self.temp = TemporaryDirectory()
        self.root = Path(self.temp.name) / "web"
        self.write("a/entry.mjs", ENTRY)
        self.write("a/b.mjs", "export const b = 1;\n")
        self.write("a/later.mjs", "export * from './b.mjs';\n")
        self.write("c/words.json", '{"text": "from \'./b.mjs\'"}')

    def tearDown(self):
        self.temp.cleanup()

    def write(self, name, text):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
        return path

    def test_the_graph_follows_static_imports_and_names_each_module_by_a_bare_name(self):
        sources = module_sources([self.root / "a/entry.mjs", self.root / "a/later.mjs"], self.root)
        self.assertEqual(sorted(sources), ["babyz-module/a/b.mjs", "babyz-module/a/entry.mjs", "babyz-module/a/later.mjs",
                                           "babyz-module/c/words.json"])
        media, entry = sources["babyz-module/a/entry.mjs"]
        self.assertEqual(media, "text/javascript")
        # A dynamic import is renamed when it names a module of the graph and is left as it is otherwise.
        self.assertEqual(entry, ENTRY.replace("./b.mjs", "babyz-module/a/b.mjs")
                         .replace("../c/words.json", "babyz-module/c/words.json")
                         .replace("./later.mjs", "babyz-module/a/later.mjs"))
        self.assertIn("import('./elsewhere.mjs')", entry)
        self.assertEqual(sources["babyz-module/a/later.mjs"][1], "export * from 'babyz-module/a/b.mjs';\n")
        self.assertEqual(sources["babyz-module/c/words.json"], ("application/json", '{"text": "from \'./b.mjs\'"}'))
        # A dynamic import alone does not bring its module into the graph.
        self.assertNotIn("babyz-module/a/later.mjs", module_sources([self.root / "a/entry.mjs"], self.root))

    def test_a_module_outside_the_root_or_of_another_kind_is_refused(self):
        self.write("a/outside.mjs", 'import "../../beyond.mjs";\n')
        self.write("../beyond.mjs", "")
        with self.assertRaises(ValueError):
            module_sources([self.root / "a/outside.mjs"], self.root)
        self.write("a/style.mjs", 'import "./sheet.css";\n')
        self.write("a/sheet.css", "")
        with self.assertRaisesRegex(ValueError, "Not a page module"):
            module_sources([self.root / "a/style.mjs"], self.root)

    def test_the_import_map_holds_each_module_as_a_data_url(self):
        html = import_map([self.root / "a/entry.mjs"], self.root)
        imports = json.loads(re.fullmatch(r'<script type="importmap">(.*)</script>', html)[1])["imports"]
        sources = module_sources([self.root / "a/entry.mjs"], self.root)
        self.assertEqual(sorted(imports), sorted(sources))
        for name, url in imports.items():
            media, encoded = re.fullmatch(r"data:([a-z/]+);base64,(.*)", url).groups()
            self.assertEqual((media, b64decode(encoded).decode("utf-8")), sources[name])
        self.assertEqual(module_script(self.root / "a/entry.mjs", self.root),
                         '<script type="module">import "babyz-module/a/entry.mjs";</script>')

    def test_the_hosted_page_names_hashed_files_for_the_modules(self):
        entries = [self.root / "a/entry.mjs", self.root / "a/later.mjs"]
        page = import_map(entries, self.root) + "<main></main>" + module_script(entries[0], self.root)
        with TemporaryDirectory() as temp:
            output = Path(temp) / "babyz"
            write_hosted_nursery(page, output)
            html = (output / "index.html").read_text(encoding="utf-8")
            files = {path.name: path.read_text(encoding="utf-8") for path in (output / "assets").iterdir()}
        listing = json.loads(re.search(r'<script type="application/json" data-page-modules>(.*?)</script>', html)[1])
        loader = re.search(r'<script type="module" src="\./assets/([0-9a-f]{64}\.mjs)"></script>', html)[1]
        self.assertNotIn("importmap", html)
        self.assertEqual(sorted(listing), sorted(f"./assets/{name}" for name in files if name != loader))
        for name, text in files.items():
            self.assertEqual(name.split(".")[0], sha256(text.encode("utf-8")).hexdigest())
        by_source = {}
        for name, text in files.items():
            by_source[text] = name
        b = by_source["export const b = 1;\n"]
        later = by_source[f"export * from './{b}';\n"]
        words = by_source['{"text": "from \'./b.mjs\'"}']
        self.assertTrue(words.endswith(".json"))
        entry = by_source[ENTRY.replace("./b.mjs", f"./{b}").replace("../c/words.json", f"./{words}")
                          .replace("./later.mjs", f"./{later}")]
        self.assertEqual(files[loader], f'import "./{entry}";')

    def test_only_the_hosted_stock_house_loads_the_backup_module_before_first_use(self):
        storage = self.write("babyz/storage-page.mjs", 'export const load = () => import("./backup.mjs");')
        backup = self.write("babyz/backup.mjs", 'export const zip = true;')
        digest = sha256(backup.read_bytes()).hexdigest()
        script = f'<script async type="module" src="./assets/{digest}.mjs"></script>'
        for stock in (False, True):
            form = '<form id="babyz-stock-form"></form>' if stock else ""
            page = import_map([storage, backup], self.root) + form + module_script(storage, self.root)
            with self.subTest(stock=stock), TemporaryDirectory() as temp:
                output = Path(temp) / "babyz"
                write_hosted_nursery(page, output)
                html = (output / "index.html").read_text(encoding="utf-8")
                self.assertEqual(html.count(script), int(stock))
                # The button imports the same URL as the independent startup script.
                source = f'export const load = () => import("./{digest}.mjs");'
                self.assertIn(source, [path.read_text(encoding="utf-8") for path in (output / "assets").iterdir()])

    def test_modules_that_import_one_another_cannot_be_named_by_their_content(self):
        self.write("a/one.mjs", 'import "./two.mjs";\n')
        self.write("a/two.mjs", 'import "./one.mjs";\n')
        with TemporaryDirectory() as temp, self.assertRaisesRegex(ValueError, "cycle"):
            write_hosted_nursery(import_map([self.root / "a/one.mjs"], self.root), Path(temp) / "babyz")

    def test_the_room_modules_reach_the_shared_backup_code_only_through_bare_names(self):
        sources = module_sources(ROOM_MODULES)
        for name in ("babyz/save-copy.mjs", "babyz/storage-page.mjs", "babyz/backup.mjs", "babyz/storage.mjs",
                     "babyz/record-library.mjs", "babyz/record-audio.mjs", "babyz/record-score.mjs",
                     "babyz/care-fields.mjs", "shared/browser-backup-core.js", "shared/browser-file-backup.js",
                     "vendor/fflate.js", "babyz/photos.mjs", "babyz/camera.mjs", "babyz/camera-plan.mjs",
                     "babyz/book.mjs", "babyz/book-plan.mjs", "babyz/local-files.mjs", "babyz/local-files-plan.mjs"):
            self.assertIn("babyz-module/" + name, sources)
        self.assertIn('import("babyz-module/babyz/backup.mjs")', sources["babyz-module/babyz/storage-page.mjs"][1])
        # The photos load the shared gallery from the game's server, beside its codec's files
        # (babyz/photos-and-baby-book.md).
        self.assertIn('import("/shared/" + name)', sources["babyz-module/babyz/photos.mjs"][1])
        for name, (media, text) in sources.items():
            if media == "text/javascript":
                with self.subTest(name=name):
                    # What stays relative is a dynamic import outside the graph, which the Babyz pages never reach.
                    self.assertTrue(all("(" in match[1] for match in SPECIFIER.finditer(text)))

    def test_playback_can_import_speech_in_standalone_and_house_pages(self):
        name = "babyz-module/babyz/speech.mjs"
        script = inline_module(SPEECH_MODULE.with_name("entry-playback.mjs"))
        self.assertIn(f'from "{name}"', script)
        for modules in ((SPEECH_MODULE,), ROOM_MODULES, HOUSE_MODULES):
            self.assertIn(name, module_sources(modules))

    def test_feeding_controls_can_import_crib_and_pickup_tips_in_room_and_house_pages(self):
        for module in ("crib-toys.mjs", "closet.mjs"):
            name = f"babyz-module/babyz/{module}"
            self.assertIn(f'from "{name}"', fridge_scripts({}))
            for script in ("milk-bottle.mjs", "spoon.mjs"):
                self.assertIn(f'from "{name}"', inline_module(SPEECH_MODULE.with_name(script)))
            for modules in (ROOM_MODULES, HOUSE_MODULES):
                self.assertIn(name, module_sources(modules))

    def test_the_butterflies_reach_the_bubbles_walks_through_a_bare_name(self):
        # The house page's map carries the Attic's butterflies, which take their random walks from the bubbles'
        # module (babyz/toys.md#the-flowers-and-the-butterflies).
        self.assertIn(BUTTERFLY_MODULE, HOUSE_MODULES)
        sources = module_sources((BUTTERFLY_MODULE,))
        self.assertEqual(set(sources), {"babyz-module/babyz/butterflies.mjs", "babyz-module/babyz/bubbles.mjs"})
        self.assertIn('from "babyz-module/babyz/bubbles.mjs";', sources["babyz-module/babyz/butterflies.mjs"][1])


if __name__ == "__main__":
    unittest.main()
