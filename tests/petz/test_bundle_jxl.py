"""JPEG XL forms of the application bundle's byte files (tools/petz/bundle_jxl.py, written by the bundle's export,
server/petz/native_application_bundle.py; docs formats/jpeg-xl-pictures.md, "Shipped pictures"). A small tree and payload of the
test's own: the pictures are packed with the vendored encoder (tools/petz/picture_jxl.mjs), every byte file that holds one is
published only as its form (even where the form is not smaller), each form is rebuilt in Node through the browser's
code before the manifest names it, and readers rebuild it in memory. Needs Node.js, no original asset."""
import base64
import hashlib
import json
import os
from pathlib import Path
import shutil
import struct
import tempfile
import unittest
from unittest.mock import patch

from server.petz import runtime_assets as runtime
from server.petz.assets import AssetError
from server.petz.native_application_bundle import byte_file, export_application_bundle, manifest_files, read_reference

sha = lambda data: hashlib.sha256(data).hexdigest()
enc = lambda data: base64.b64encode(data).decode('ascii')


def bmp24(width, height):
    """A 24-bit BMP file of a smooth picture (a room's background in small)."""
    stride = (width * 3 + 3) & ~3
    head = b'BM' + struct.pack('<IHHI', 54 + stride * height, 0, 0, 54) + struct.pack('<IiiHHIIiiII', 40, width, height, 1, 24, 0, stride * height, 0, 0, 0, 0)
    rows = b''.join(bytes(value for x in range(width) for value in ((x * 2 + y) & 255, (y * 3) & 255, (x + y * 2) & 255)).ljust(stride, b'\0') for y in range(height))
    return head + rows


def bmp8(width, height):
    """An 8-bit BMP file with a 256-colour table (a small icon); its DIB is bmp8(...)[14:]."""
    stride = (width + 3) & ~3
    table = b''.join(bytes((k, (k * 3) & 255, 255 - k, 0)) for k in range(256))
    head = b'BM' + struct.pack('<IHHI', 54 + 1024 + stride * height, 0, 0, 54 + 1024) + struct.pack('<IiiHHIIiiII', 40, width, height, 1, 8, 0, stride * height, 0, 0, 0, 0)
    return head + table + b''.join(bytes((x * 7 + y) & 255 for x in range(width)).ljust(stride, b'\0') for y in range(height))


class ResourceRangesTests(unittest.TestCase):
    def test_one_module_scan_collects_both_formats_and_preserves_packet_references(self):
        from tests.petz.fixtures.resource_pe import resource_pe
        from tools.petz.assets import pe
        from tools.petz.bundle_jxl import resource_ranges

        data, rows = resource_pe({(2, 1): b'dib', ('BMP', 1): b'bmp', ('SPR', 1): b'sprite',
                                  ('WAV', 2): b'sound', ('BHD', 1): b'ball count', ('BDT', 1): b'animation',
                                  ('TEXT', 1): b'not a candidate'})
        prefix = b'packet'
        files = {'room': prefix + data}
        refs = {'room': {(0, len(prefix))}}
        modules = {'Room.env': ['room', len(prefix), len(data), sha(data)]}
        with patch.object(pe, 'read_pe', wraps=pe.read_pe) as parse:
            pictures, formats = resource_ranges(files, refs, modules)
        parse.assert_called_once_with(data)
        expected = {kind: (len(prefix) + offset, size) for kind, _, offset, size, _, _ in rows}
        self.assertEqual(pictures['room'], refs['room'] | {expected['2'], expected['BMP']})
        self.assertEqual(formats['room'], refs['room'] | {expected[k] for k in ('SPR', 'WAV', 'BHD', 'BDT')})
        self.assertEqual(refs, {'room': {(0, len(prefix))}})


@unittest.skipUnless(shutil.which('node'), 'needs Node.js')
class BundleJxlTests(unittest.TestCase):
    def setUp(self):
        environment = patch.dict(os.environ, {"PETZ_JXL_ENCODER": "vendored"})  # the test's pictures: the vendored encoder, asked for
        environment.start()
        self.addCleanup(environment.stop)

    def fixture(self, root):
        """A tree with a room module (a BMP resource and an RT_BITMAP icon) and a loose wallpaper, and a payload whose
        room rows go to the byte file '@breeds' (with a text row between the pictures), the wallpaper to 'Wallpaper' and
        a sound to 'Songz'."""
        from tools.petz.assets.pictures import compact, pack
        background, icon, loose = bmp24(160, 120), bmp8(25, 25), bmp8(24, 24)
        (back_recipe, back_jxl), (icon_recipe, icon_jxl), (loose_recipe, loose_jxl) = pack([background, icon, loose])
        table, tree = {}, root / 'tree'
        (tree / 'rooms/Test/bitmaps').mkdir(parents=True)
        (tree / 'wallpaper').mkdir()
        (tree / 'rooms/Test/bitmaps/BG.jxl').write_bytes(back_jxl)
        (tree / 'rooms/Test/bitmaps/100.jxl').write_bytes(icon_jxl)
        (tree / 'wallpaper/W.jxl').write_bytes(loose_jxl)
        dib = icon[14:]
        entries = [{'type': 'BMP', 'name': 'BG', 'size': len(background), 'sha256': sha(background), 'file': 'bitmaps/BG.jxl', 'picture': compact(back_recipe, table)},
                   {'type': 2, 'name': 100, 'size': len(dib), 'sha256': sha(dib), 'file': 'bitmaps/100.jxl', 'picture': compact(icon_recipe, table)}]
        (tree / 'rooms/Test/module.json').write_text(json.dumps({'entries': entries}), encoding='utf-8')
        index = {'modules': [{'tree': 'rooms/Test'}], 'files': [{'tree': 'wallpaper/W.jxl', 'size': len(loose), 'sha256': sha(loose), 'picture': compact(loose_recipe, table)}],
                 'pictures': {'format': 'petz-picture-jxl-v1', 'palettes': table}}
        (tree / 'index.json').write_text(json.dumps(index), encoding='utf-8')
        text, song = bytes(range(256)) * 2, bytes(255 - (i % 256) for i in range(700))
        row = lambda kind, name, data: {'type': kind, 'name': name, 'sha256': sha(data), 'size': len(data), 'encoded': enc(data)}
        payload = {'breeds': {'modules': [{'container': 'Area/Test.env', 'resources': [row('BMP', 'BG', background), row('TXT', 'X', text), row('2', '100', dib)]}]},
                   'files': [{'path': 'C:/Petz/Resource/Wallpaper/W.bmp', 'encoded': enc(loose)}, {'path': 'C:/Petz/Resource/Songz/a.wav', 'encoded': enc(song)}]}
        return tree, payload, background, dib, loose, text

    def test_every_byte_file_with_pictures_is_published_only_as_its_form(self):
        from tools.petz import bundle_jxl
        with tempfile.TemporaryDirectory() as temp:
            tree, payload, background, dib, loose, text = self.fixture(Path(temp))
            plain, bundle = Path(temp) / 'plain', Path(temp) / 'bundle'
            plain.mkdir(); bundle.mkdir()
            before = {row['name']: row for row in export_application_bundle(payload, plain)['bytes']['files']}
            manifest = export_application_bundle(payload, bundle, pictures=bundle_jxl.tree_pictures(tree))
            rows = {row['name']: row for row in manifest['bytes']['files']}
            self.assertEqual(set(rows), {'@breeds', 'Wallpaper', 'Songz', '@heads'})  # '@heads': the room's text row copied
            for name in ('Songz', '@heads'):
                self.assertEqual(rows[name], before[name], 'a byte file without pictures is as it was')
            for name in ('@breeds', 'Wallpaper'):
                row = rows[name]
                self.assertEqual(set(row), {'name', 'size', 'sha256', 'jxl'}, 'a form row names no plain file')
                self.assertEqual((row['size'], row['sha256']), (before[name]['size'], before[name]['sha256']), 'the identity of the byte file it rebuilds')
                self.assertFalse((bundle / before[name]['file']).exists(), 'the plain byte file is never written')
                form = (bundle / row['jxl']['file']).read_bytes()
                self.assertEqual((len(form), sha(form)), (row['jxl']['size'], row['jxl']['sha256']))
                self.assertEqual(byte_file(bundle, row), (plain / before[name]['file']).read_bytes(), 'rebuilt in memory, exactly')
            self.assertGreater(rows['Wallpaper']['jxl']['size'], 0)
            # The layout: two places, the other bytes in order, then the packages (the icon's recipe cut to its DIB).
            data, form = (plain / before['@breeds']['file']).read_bytes(), (bundle / rows['@breeds']['jxl']['file']).read_bytes()
            at, icon_at = data.index(background), data.index(dib)
            n, k = struct.unpack_from('<II', form, 8)
            self.assertEqual((form[:8], n, k), (b'PZJF\x01\0\0\0', 2, 2))
            self.assertEqual([struct.unpack_from('<III', form, 16 + 12 * i) for i in range(n)], [(at, len(background), 0), (icon_at, len(dib), 1)])
            rest = 16 + 12 * n + 4 * k
            self.assertEqual(form[rest:rest + len(data) - len(background) - len(dib)], data[:at] + data[at + len(background):icon_at] + data[icon_at + len(dib):])
            lengths = struct.unpack_from('<' + 'I' * k, form, 16 + 12 * n)
            start = rest + len(data) - len(background) - len(dib) + lengths[0]
            self.assertEqual(form[start:start + 8], b'PZJX\x01\0\0\0')
            recipe = json.loads(form[start + 12:start + 12 + struct.unpack_from('<I', form, start + 8)[0]])
            self.assertEqual((recipe['size'], recipe['sha256']), (len(dib), sha(dib)), "the icon's package rebuilds its DIB, not the .bmp file")
            # Readers: every listed file is on disk; a reference into a form row reads the rebuilt bytes.
            listed = {row['file'] for row in manifest_files(manifest)}
            self.assertEqual(listed, {path.name for path in bundle.iterdir()} - {'manifest.json'})
            packet = json.loads((bundle / next(e for e in manifest['entries'] if e['key'] == 'breeds')['file']).read_text(encoding='utf-8'))
            references = [r['encoded']['$nativeBytes'] for r in packet['modules'][0]['resources']]
            self.assertEqual([read_reference(bundle, manifest, ref) for ref in references], [background, text, dib])
            # A form that does not give its file back stops the export: here a tree whose picture no longer matches.
            (tree / 'rooms/Test/bitmaps/BG.jxl').write_bytes((tree / 'wallpaper/W.jxl').read_bytes())
            other = Path(temp) / 'other'; other.mkdir()
            with self.assertRaisesRegex(AssetError, 'does not rebuild'):
                export_application_bundle(payload, other, pictures=bundle_jxl.tree_pictures(tree))
            self.assertFalse((other / 'manifest.json').exists(), 'no manifest names a form that failed')

    def test_sprites_pcm_sounds_and_animations_travel_as_packages_in_version_2_forms(self):
        """Loose files of the test's own beside the fixture's: a wandering 16-bit sound, a sprite of one smooth 24-bit
        frame and an animation of small steps (with its BHD, which gives the ball count), each clearly smaller as its
        package after brotli. Their byte files become version 2 forms that rebuild exactly; the others stay as they were."""
        from tools.petz import bundle_jxl
        with tempfile.TemporaryDirectory() as temp:
            tree, payload, *_ = self.fixture(Path(temp))
            state = [7]

            def step(span):
                state[0] = (state[0] * 1103515245 + 12345) & 0xffffffff
                return (state[0] >> 8) % span

            level, samples = 0, []
            for _ in range(4000):
                level = max(-30000, min(30000, level + step(17) - 8))
                samples.append(level)
            pcm = struct.pack('<4000h', *samples)
            wav = b'RIFF' + struct.pack('<I', 36 + len(pcm)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, 22050, 44100, 2, 16) + b'data' + struct.pack('<I', len(pcm)) + pcm
            lines = b''.join(bytes((64,)) + bytes(v for x in range(64) for v in ((x * 3 + y) & 255, (x * 3 + y * 2 + 5) & 255, (x + y * 3) & 255)) for y in range(64))
            frame = struct.pack('<I', 4 + len(lines)) + lines
            sprite = struct.pack('<II', 1, 0) + b'\0' + struct.pack('<II', 0, 1) + struct.pack('<8xHHI4xI', 64, 64, 0, 2) + struct.pack('<I', len(frame)) + frame
            balls, values, body = 20, [step(65536) for _ in range(100)], b'test\0'
            for _ in range(60):
                values = [(value + step(7) - 3) & 65535 for value in values]
                body += bytes(14) + struct.pack('<100H', *values) + struct.pack('<h', 0)
            bdt = struct.pack('<IH', 6 + len(body), 15) + body
            bhd = struct.pack('<4H', 40, 0, 15, balls) + bytes(192)
            payload['files'] += [{'path': 'C:/Petz/Resource/Songz/b.wav', 'encoded': enc(wav)}, {'path': 'C:/Petz/Resource/Spritez/s.spr', 'encoded': enc(sprite)},
                                 {'path': 'C:/Petz/Resource/Animz/T.bhd', 'encoded': enc(bhd)}, {'path': 'C:/Petz/Resource/Animz/T0.bdt', 'encoded': enc(bdt)}]
            plain, bundle = Path(temp) / 'plain', Path(temp) / 'bundle'
            plain.mkdir(); bundle.mkdir()
            before = {row['name']: row for row in export_application_bundle(payload, plain)['bytes']['files']}
            manifest = export_application_bundle(payload, bundle, pictures=bundle_jxl.tree_pictures(tree))
            rows = {row['name']: row for row in manifest['bytes']['files']}
            self.assertEqual(set(rows), set(before))
            for name, kind, magic, original in (('Songz', 2, b'PZSF', wav), ('Spritez', 1, b'PZSP', sprite), ('Animz', 3, b'PZAN', bdt)):
                row, data = rows[name], (plain / before[name]['file']).read_bytes()
                self.assertEqual(set(row), {'name', 'size', 'sha256', 'jxl'}, name)
                self.assertEqual((row['size'], row['sha256']), (len(data), sha(data)), name)
                form = (bundle / row['jxl']['file']).read_bytes()
                self.assertEqual(form[:16], b'PZJF\x02\0\0\0' + struct.pack('<II', 1, 1), name)
                self.assertEqual(struct.unpack_from('<III', form, 16), (data.index(original), len(original), 0), name)
                length = struct.unpack_from('<I', form, 28)[0]
                self.assertEqual(form[32], kind, name)
                self.assertEqual(form[33:33 + len(data) - len(original)], data[:data.index(original)] + data[data.index(original) + len(original):], name)
                self.assertEqual((form[-length:][:4], len(form)), (magic, 33 + len(data) - len(original) + length), name)
                self.assertEqual(byte_file(bundle, row), data, 'rebuilt in memory, exactly')
            self.assertEqual(rows['@heads'], before['@heads'], 'nothing to convert: a plain file as before')
            for name in ('@breeds', 'Wallpaper'):
                self.assertEqual((bundle / rows[name]['jxl']['file']).read_bytes()[:8], b'PZJF\x01\0\0\0', 'pictures only: version 1')
            self.assertEqual({row['file'] for row in manifest_files(manifest)}, {path.name for path in bundle.iterdir()} - {'manifest.json'})

    def test_the_help_packet_sends_the_trees_pictures_of_its_bitmaps(self):
        from tools.petz import bundle_jxl
        from tools.petz.assets.pictures import compact, pack, unpack
        with tempfile.TemporaryDirectory() as temp:
            tree = Path(temp) / 'tree'
            (tree / 'help/pictures').mkdir(parents=True)
            shown, missing = bmp8(15, 16), bmp8(11, 10)
            (recipe, jxl), = pack([shown])
            table = {}
            (tree / 'help/pictures/bm0.jxl').write_bytes(jxl)
            row = {'tree': 'help/Petz5.hlp', 'install': 'Petz5.hlp', 'size': 1, 'sha256': 'x',
                   'pictures': [{'name': 'bm0', 'file': 'help/pictures/bm0.jxl', 'size': len(shown), 'sha256': sha(shown), 'picture': compact(recipe, table)}]}
            index = {'modules': [], 'files': [row], 'pictures': {'format': 'petz-picture-jxl-v1', 'palettes': table}}
            (tree / 'index.json').write_text(json.dumps(index), encoding='utf-8')
            packet = {'format': 'petz-help-v1', 'title': 'T', 'bitmaps': [{'name': 'bm0', 'width': 15, 'height': 16, 'mime': 'image/bmp', 'data': enc(shown)}]}
            sent = json.loads(bundle_jxl.help_pictures(json.dumps(packet, separators=(',', ':')).encode(), tree))
            item = sent['bitmaps'][0]
            self.assertEqual(list(item), ['name', 'width', 'height', 'mime', 'jxl'], 'no BMP is sent')
            blob = base64.b64decode(item['jxl'])
            self.assertEqual(blob[:8], b'PZJX\x01\0\0\0')
            length = struct.unpack_from('<I', blob, 8)[0]
            got = json.loads(blob[12:12 + length])
            self.assertEqual(unpack([(blob[12 + length:], got)]), [shown], 'the package rebuilds the exact BMP')
            packet['bitmaps'].append({'name': 'bm1', 'width': 11, 'height': 10, 'mime': 'image/bmp', 'data': enc(missing)})
            with self.assertRaisesRegex(bundle_jxl.FormError, 'bm1 is not among the tree'):
                bundle_jxl.help_pictures(json.dumps(packet).encode(), tree)

    def test_the_export_copies_the_forms_and_no_plain_copy(self):
        from tools.petz import bundle_jxl
        with tempfile.TemporaryDirectory() as temp:
            tree, payload, *_ = self.fixture(Path(temp))
            source = Path(temp) / 'assets'
            (source / 'native-application').mkdir(parents=True)
            manifest = export_application_bundle(payload, source / 'native-application', pictures=bundle_jxl.tree_pictures(tree))
            (source / 'help').mkdir(); (source / runtime.HELP).write_bytes(b'{"help":"fixture"}')
            vocab = [{'module': 'Petz 5 Rez.dll', 'resource': 'VOICEREC_GLOBAL', 'bytes': base64.b64encode(b'fixture').decode()}]
            (source / runtime.VOCABULARY).write_bytes(runtime.canonical({'resources': vocab}))
            built = {p.relative_to(source).as_posix(): sha(p.read_bytes()) for p in source.rglob('*') if p.is_file()}
            (source / 'build.json').write_text(json.dumps({'format': 'petz-build-v2', 'files': built}), encoding='utf-8')
            exported = runtime.export_runtime_assets(source, Path(temp) / 'out')
            listed = {item['path'] for item in exported.manifest['files']}
            forms = [row for row in manifest['bytes']['files'] if 'jxl' in row]
            self.assertEqual(len(forms), 2)
            for row in forms:
                self.assertIn('native-application/' + row['jxl']['file'], listed)
            self.assertEqual({path.name for path in exported.application_bundle_root.iterdir()},
                             {'manifest.json', *(row['file'] for row in manifest_files(manifest))}, 'nothing else, no plain copy')
            # The production server's start check and the sidecars' inventory take a form row's form as its file.
            from deploy.server import verify_bundle
            from tools.shared.prepare_http_compression import bundle_inventory
            verify_bundle(exported.root)
            self.assertEqual(set(bundle_inventory(exported.application_bundle_root.resolve())[0]), {row['file'] for row in manifest_files(manifest)})
            form = exported.application_bundle_root / forms[0]['jxl']['file']
            form.write_bytes(form.read_bytes()[:-1] + b'\0')
            with self.assertRaisesRegex(ValueError, 'integrity'):
                runtime.load_runtime_assets(exported.root)


if __name__ == '__main__':
    unittest.main()
