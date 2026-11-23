"""Bundle v2 gives the runtime what bundle v1 gave: every packet value, string and resource byte (walks both).

The synthetic test writes one payload with a frozen v1 writer (one byte table in parts, references [offset, size])
and with the current exporter (one byte file per module, references [file name, offset, size]) and compares what
a loader restores from each. The real test does the same walk over two published bundles: a v1 bundle kept from
before the change (PETZ_BUNDLE_V1_DIR, default local/bundle-v2/v1) and the built v2 bundle (PETZ_BUNDLE_V2_DIR,
default the asset directory's native-application); it is skipped when either is absent.

Two things changed after v1 and are compared as what they are. The pictures of TEXT_IN_V1's packets were base64 text
in the strings and are byte references since 2026-11-14: their bytes must be the bytes of that text. A v1 bundle kept
before the Windows-1252 font packets (2026-11-13) holds the fonts of the older conversion: the v2 `fonts` packet must
then be the font packet its build took (native-application-fonts.json beside the bundle). The `ui` packet has grown
at its end since the v1 bundle was kept (its format names the row count): the v1 rows must be its first rows,
unchanged, and each row after them the bytes of the SHA-256 it states.
"""
import base64
from hashlib import sha256
import json
import os
from pathlib import Path
import tempfile
import unittest

from server.petz.asset_root import ASSET_ROOT
from server.petz import native_application_bundle
from server.petz.native_application_bundle import BYTE_KEYS, byte_files, canonical_bytes, export_application_bundle
from server.petz.native_font_transport import load_native_font_packet

ROOT = Path(__file__).resolve().parents[2]
enc = lambda data: base64.b64encode(data).decode()
# Packets whose `encoded` pictures v1 carried as base64 text in the strings; BYTE_KEYS has them since 2026-11-14 and
# the loader hands their readers the bytes of that text.
TEXT_IN_V1 = frozenset({'ui', 'splash', 'media', 'palette', 'bunnyLooks'})


def export_v1(payload, destination, part_size=700):
    """The v1 transport as it was published: shared strings, one de-duplicated byte table cut in parts."""
    strings, blob, offsets = {}, bytearray(), {}

    def compact(value, binary=False, key=None):
        data = canonical_bytes(value) if binary and key == 'encoded' and isinstance(value, str) and len(value) >= 256 else None
        if data is not None:
            identity = sha256(data).hexdigest()
            if identity not in offsets:
                offsets[identity] = len(blob)
                blob.extend(data)
            return {'$nativeBytes': [offsets[identity], len(data)]}
        if isinstance(value, str) and len(value) >= 256:
            identity = sha256(value.encode('utf-8')).hexdigest()
            strings[identity] = value
            return {'$nativeString': identity}
        if isinstance(value, list):
            return [compact(item, binary) for item in value]
        if isinstance(value, dict):
            return {name: compact(item, binary, name) for name, item in value.items()}
        return value

    def publish(value, extension='.json'):
        data = value if extension == '.bin' else json.dumps(value, separators=(',', ':'), ensure_ascii=True).encode('utf-8')
        digest = sha256(data).hexdigest()
        (destination / (digest + extension)).write_bytes(data)
        return {'file': digest + extension, 'size': len(data), 'sha256': digest}

    entries = [{'key': key, **publish(compact(value, key in BYTE_KEYS - TEXT_IN_V1))} for key, value in payload.items()]
    manifest = {'format': 'petz-native-application-v1', 'strings': publish(strings), 'entries': entries,
                'bytes': {'size': len(blob), 'parts': [publish(bytes(blob[at:at + part_size]), '.bin') for at in range(0, len(blob), part_size)]}}
    (destination / 'manifest.json').write_text(json.dumps(manifest))
    return manifest


class Bundle:
    """A published bundle of either format, read as a loader reads it."""
    def __init__(self, root):
        self.root = Path(root)
        self.manifest = json.loads((self.root / 'manifest.json').read_bytes())
        self.strings = json.loads((self.root / self.manifest['strings']['file']).read_bytes())
        self.v2 = self.manifest['format'] == 'petz-native-application-v2'
        rows = byte_files(self.manifest)
        for row in [self.manifest['strings'], *self.manifest['entries'], *(row.get('jxl', row) for row in rows)]:
            data = (self.root / row['file']).read_bytes()
            assert (len(data), sha256(data).hexdigest()) == (row['size'], row['sha256']), row['file']
        if self.v2:
            # A byte file published only as its JPEG XL form is rebuilt in memory (checked against its row).
            self.files = {row['name']: memoryview(native_application_bundle.byte_file(self.root, row)) for row in rows}
        else:
            self.table = memoryview(b''.join((self.root / row['file']).read_bytes() for row in rows))

    def packet(self, key):
        entry = next(entry for entry in self.manifest['entries'] if entry['key'] == key)
        return json.loads((self.root / entry['file']).read_bytes())

    def bytes(self, reference):
        if self.v2:
            name, offset, size = reference[:3]
            assert len(reference) == 3 or reference[3:] == [1]
            data = self.files[name]
        else:
            (offset, size), data = reference, self.table
        assert 0 <= offset < offset + size <= len(data), reference
        return data[offset:offset + size]


def differences(old, new, a, b, where, found, proven, parent=None):
    """Walk two restored packets side by side; found collects the places that differ (at most a few).

    proven collects, per byte reference, the array each loader makes for it: v1 one array per range of the table;
    v2 one per content for a marked reference (the SHA-256 beside it and its size), else one per range of a file."""
    if len(found) >= 10:
        return
    if isinstance(a, dict) and '$nativeBytes' in a:
        if not (isinstance(b, dict) and list(b) == ['$nativeBytes']) or old.bytes(a['$nativeBytes']) != new.bytes(b['$nativeBytes']):
            found.append(where + ': bytes differ')
            return
        ref = b['$nativeBytes']
        marked = len(ref) == 4 and isinstance(parent, dict) and isinstance(parent.get('sha256'), str)
        proven.append((tuple(a['$nativeBytes']), ('#' + parent['sha256'], ref[2]) if marked else tuple(ref[:3])))
    elif isinstance(a, dict) and '$nativeString' in a:
        text = old.strings[a['$nativeString']]
        if parent is not None and isinstance(b, dict) and list(b) == ['$nativeBytes'] and where.partition('.')[0] in TEXT_IN_V1:
            if canonical_bytes(text) != new.bytes(b['$nativeBytes']):  # an `encoded` picture: v1 text, v2 bytes
                found.append(where + ': bytes differ from the v1 text')
        elif not isinstance(b, dict) or '$nativeString' not in b or text != new.strings[b['$nativeString']]:
            found.append(where + ': string differs')
    elif isinstance(a, dict):
        if not isinstance(b, dict) or list(a) != list(b):
            found.append(where + ': keys differ')
            return
        for key in a:
            differences(old, new, a[key], b[key], f'{where}.{key}', found, proven, b if key == 'encoded' else None)
            # The fourth element of a v2 reference promises that the 'sha256' beside it is the bytes' SHA-256.
            if key == 'encoded' and isinstance(b[key], dict) and len(b[key].get('$nativeBytes', [])) == 4:
                if sha256(new.bytes(b[key]['$nativeBytes'])).hexdigest() != b.get('sha256'):
                    found.append(f'{where}.{key}: proof flag without the matching sha256')
    elif isinstance(a, list):
        if not isinstance(b, list) or len(a) != len(b):
            found.append(where + ': lists differ')
            return
        for index, (x, y) in enumerate(zip(a, b)):
            differences(old, new, x, y, f'{where}[{index}]', found, proven)
    elif type(a) is not type(b) or a != b:
        found.append(where + ': value differs')


def game_files(packet):
    """The `files` packet without the head rows the v2 exporter adds for loading on demand (compare)."""
    root = getattr(native_application_bundle, 'HEADS_ROOT', None)
    return [row for row in packet if not (root and str(row.get('path', '')).startswith(root))]


def restored(bundle, value):
    """A packet value as a loader restores it from the strings (for a packet without byte references)."""
    if isinstance(value, dict):
        return bundle.strings[value['$nativeString']] if '$nativeString' in value else {key: restored(bundle, item) for key, item in value.items()}
    return [restored(bundle, item) for item in value] if isinstance(value, list) else value


def compare(test, old, new, apart=()):
    test.assertEqual([entry['key'] for entry in old.manifest['entries']], [entry['key'] for entry in new.manifest['entries']])
    found, arrays, heads, resources = [], [], [], {}
    root = getattr(native_application_bundle, 'HEADS_ROOT', None)
    raw = lambda value: new.bytes(value['$nativeBytes']) if isinstance(value, dict) else base64.b64decode(value)

    def index(value):
        if isinstance(value, list):
            for item in value: index(item)
        elif isinstance(value, dict):
            if isinstance(value.get('container'), str) and isinstance(value.get('resources'), list):
                for row in value['resources']:
                    if isinstance(row, dict): resources.setdefault((value['container'], row.get('type'), row.get('name')), row.get('encoded'))
            for item in value.values(): index(item)
    for entry in old.manifest['entries']:
        if entry['key'] in apart: continue  # the caller compares these packets with something else
        packet = new.packet(entry['key']); index(packet)
        if entry['key'] == 'files' and root:
            # Head rows (load on demand): resource rows published a second time as files of the start set. They are
            # additions for the asset store, not files of the game: what v1 carried must be the rest, unchanged.
            heads = [row for row in packet if str(row.get('path', '')).startswith(root)]
            packet = game_files(packet)
            files = {row['path']: row['encoded'] for row in packet}
        before = old.packet(entry['key'])
        if entry['key'] == 'ui' and isinstance(packet.get('resources'), list) and len(packet['resources']) > len(before['resources']):
            # The ui packet grows only at its end and its format names the row count: rows added after the v1 bundle
            # was kept must be their own sha256, and the rest is what v1 carried.
            for row in packet['resources'][len(before['resources']):]:
                test.assertEqual(sha256(raw(row['encoded'])).hexdigest(), row['sha256'], row['name'])
            packet = {**packet, 'format': before['format'], 'resources': packet['resources'][:len(before['resources'])]}
        differences(old, new, before, packet, entry['key'], found, arrays)
    test.assertEqual(found, [])
    for row in heads:
        container, kind, name = row['path'][len(root):].split('|')
        head = raw(row['encoded'])
        if (kind, name) == ('FILE', 'HEAD'):  # the first bytes of a room's own file
            test.assertEqual(head, raw(files[root.removesuffix('@heads/') + container.replace('>', '/')])[:len(head)], row['path'])
        else:
            test.assertEqual(head, raw(resources[container.replace('>', '/'), kind, name]), row['path'])
    # Readers keep what they decode per array, so the arrays must be shared as before: a v2 array never joins what
    # were two v1 arrays, and a v1 array becomes several v2 arrays only where whole files equal each other or a
    # resource of a module (the v1 table shared them; a file's array goes to the filesystem, which mounts each file
    # with bytes of its own either way, a resource's to its reader): all marked references of one content stay one.
    was, now = {}, {}
    for before, after in arrays:
        was.setdefault(after, set()).add(before); now.setdefault(before, set()).add(after)
    test.assertEqual([after for after, ranges in was.items() if len(ranges) > 1], [])
    split = [ranges for ranges in now.values() if len(ranges) > 1]
    test.assertTrue(all(sum(key[0].startswith('#') for key in ranges) <= 1 for ranges in split), split[:3])  # marked ones stay one
    return len(arrays), len(now), len(was)


class EquivalenceTests(unittest.TestCase):
    def test_v2_restores_what_v1_restored(self):
        room, cat, shared = bytes(range(256)) * 9, bytes(reversed(range(256))) * 5, b'shared art ' * 90
        song, derived, text = b'a song ' * 80, b'converted sprite ' * 40, 'long text ' * 60

        def module(container, data, ranges, **marks):
            return {'container': container, 'size': len(data), 'sha256': sha256(data).hexdigest(), **marks, 'resources': [
                {'offset': at, 'size': size, 'sha256': sha256(data[at:at + size]).hexdigest(), 'encoded': enc(data[at:at + size])}
                for at, size in ranges]}

        converted = module('Area/Room.env', room, [(40, 300)])
        converted['resources'].append({'offset': 0, 'size': len(derived), 'sha256': sha256(derived).hexdigest(),
                                       'encoded': enc(derived), 'conversion': 'flh101-flm-to-spr-v1'})
        payload = {
            'breeds': [{'breedId': 'cat-1', 'modules': [module('Catz/Tabby.cat', cat, [(10, 400), (500, 300)]),
                                                         module('Catz 5 Rez.dll', shared, [(0, 600), (11, 330)])],
                        'breedModule': {'encoded': enc(cat)}, 'note': text}],
            'family': {'modules': [converted, module('Petz 5 Rez.dll', shared, [(0, 600)])], 'about': text},
            'kitchen': {'modules': [module('Area/Room.env', room, [(40, 300), (1000, 700)])]},
            'files': [{'path': 'C:/Petz/Resource/Area/Room.env', 'encoded': enc(room)},
                      {'path': 'C:/Petz/Resource/Catz/Tabby.cat', 'encoded': enc(cat)},
                      {'path': 'C:/Petz/Resource/Songz/Song.wav', 'encoded': enc(song)},
                      {'path': 'C:/Petz/Resource/TranslationKit.txt', 'encoded': enc(b'kit ' * 100)}],
            'ui': {'encoded': enc(shared), 'small': enc(b'tiny')},  # text in v1, bytes in v2
            'icon': {'encoded': enc(shared)},  # text in both
            'commands': [1, 'two', None, {'three': 3.5}],
        }
        with tempfile.TemporaryDirectory() as first, tempfile.TemporaryDirectory() as second:
            export_v1(payload, Path(first))
            manifest = export_application_bundle(payload, Path(second))
            self.assertEqual(manifest['format'], 'petz-native-application-v2')
            self.assertEqual([row['name'] for row in manifest['bytes']['files']],
                             ['Catz/Tabby.cat', 'Area/Room.env', 'Catz 5 Rez.dll', '@family', 'Petz 5 Rez.dll#core', 'Songz', '@files', '@ui'])  # rooms and breeds: one file each
            self.assertEqual([list(Bundle(root).packet(key)['encoded']) for key in ('ui', 'icon') for root in (first, second)],
                             [['$nativeString'], ['$nativeBytes'], ['$nativeString'], ['$nativeString']])
            self.assertEqual(compare(self, Bundle(first), Bundle(second)), (14, 11, 11))
            # The walk notices a single changed byte.
            row = next(row for row in manifest['bytes']['files'] if row['name'] == 'Songz')
            damaged = bytearray((Path(second) / row['file']).read_bytes()); damaged[5] ^= 1
            broken = Bundle(second); broken.files['Songz'] = memoryview(bytes(damaged))
            found = []
            differences(Bundle(first), broken, Bundle(first).packet('files'), game_files(broken.packet('files')), 'files', found, [])
            self.assertEqual(found, ['files[2].encoded: bytes differ'])
            # Also in a picture that was text in v1; in any other packet, text that became bytes is a difference.
            broken.files['@ui'] = memoryview(bytes(reversed(broken.files['@ui'])))
            found = []
            differences(Bundle(first), broken, Bundle(first).packet('ui'), broken.packet('ui'), 'ui', found, [])
            differences(Bundle(first), broken, Bundle(first).packet('ui'), broken.packet('ui'), 'icon', found, [])
            self.assertEqual(found, ['ui.encoded: bytes differ from the v1 text', 'icon.encoded: string differs'])

    def test_published_v2_bundle_restores_what_the_published_v1_bundle_restored(self):
        old = Path(os.environ.get('PETZ_BUNDLE_V1_DIR') or ROOT / 'local' / 'bundle-v2' / 'v1')
        new = Path(os.environ.get('PETZ_BUNDLE_V2_DIR') or ASSET_ROOT / 'native-application')
        if not (old / 'manifest.json').is_file() or not (new / 'manifest.json').is_file():
            self.skipTest('needs a kept v1 bundle (PETZ_BUNDLE_V1_DIR) and a built v2 bundle (PETZ_BUNDLE_V2_DIR)')
        a, b = Bundle(old), Bundle(new)
        if a.v2 or not b.v2:
            self.skipTest('needs a v1 bundle and a v2 bundle')
        apart = ()
        if a.packet('fonts').get('codePage') != b.packet('fonts').get('codePage'):
            # The v1 bundle was kept before the Windows-1252 font packets (docs formats/asset-layout.md, Fonts): the fonts it
            # holds are the older conversion's. The font packet is the build's input, the same text in both formats.
            apart = ('fonts',)
            fonts = load_native_font_packet(new.parent / 'native-application-fonts.json')
            self.assertTrue(json.dumps(restored(b, b.packet('fonts'))) == json.dumps(fonts), 'fonts: not the font packet of the build')
        references, before, after = compare(self, a, b, apart)
        self.assertGreater(references, 1000)
        print(f'{before} v1 arrays, {after} v2 arrays')
        # Every byte of every v2 byte file is reachable: nothing travels that no packet names.
        print(f'{references} byte references identical; v1 table {len(a.table)} bytes, v2 files {sum(map(len, b.files.values()))} bytes in {len(b.files)} files')


if __name__ == '__main__':
    unittest.main()
