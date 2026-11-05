"""Test-only installed-species packet availability; production derives Run Mode.

Only the breed catalog, matching sound provider and virtual breed files change.
Original resource bytes and all runtime JavaScript remain unchanged. The normal
loader verifies fresh content-addressed JSON entries against a rewritten manifest.
"""
import copy
import hashlib
import json
from urllib.parse import urlparse
from urllib.request import urlopen


def filter_installation(packets, mode):
    if mode not in (0, 1, 2):
        raise ValueError('Expected Catz 0, Dogz 1 or Both 2')
    result = copy.deepcopy(packets)
    if mode == 2:
        return result
    species, folder = ('cat', 'catz') if mode == 0 else ('dog', 'dogz')
    opposite = 'dog' if species == 'cat' else 'cat'
    result['breeds'] = [p for p in result['breeds'] if p['breedId'].startswith(species + '-')]
    assert result['breeds'], 'Installation must retain at least one original breed'
    assert opposite in result['sounds'] and species in result['sounds'] and 'common' in result['sounds']
    del result['sounds'][opposite]
    omitted_folder = 'dogz' if folder == 'catz' else 'catz'
    def omitted(row):
        path = row['path'].replace('\\', '/').lower()
        return ('/resource/' + omitted_folder + '/') in path or path.endswith((
            '/' + omitted_folder + ' 5 rez.dll', '/' + omitted_folder + ' 5 snd.dll'))
    result['files'] = [p for p in result['files'] if not omitted(p)]
    return result


class SpeciesInstallation:
    """Install before page.goto; set_mode affects the next ordinary reload only."""
    def __init__(self, context, origin, mode):
        self.origin = origin.rstrip('/')
        self.mode = mode
        self._original = None
        self._prepared = {}
        self._bodies = {}
        self._events = []
        self.set_mode(mode)
        context.route(self.origin + '/api/native-application/**', self._route)

    def set_mode(self, mode):
        if mode not in (0, 1, 2):
            raise ValueError('Expected Catz 0, Dogz 1 or Both 2')
        self.mode = mode

    def _read(self, name, entry=None):
        with urlopen(self.origin + '/api/native-application/' + name, timeout=60) as response:
            body = response.read()
        if entry is not None:
            assert len(body) == entry['size']
            assert hashlib.sha256(body).hexdigest() == entry['sha256']
        return json.loads(body)

    def _prepare(self):
        if self.mode in self._prepared:
            return self._prepared[self.mode]
        if self._original is None:
            manifest = self._read('manifest.json')
            entries = {e['key']: e for e in manifest['entries']}
            packets = {k: self._read(entries[k]['file'], entries[k]) for k in ('breeds', 'sounds', 'files')}
            self._original = manifest, packets
        original, packets = self._original
        filtered = filter_installation(packets, self.mode)
        manifest = copy.deepcopy(original)
        hashes = {}
        for entry in manifest['entries']:
            key = entry['key']
            if key not in filtered:
                continue
            body = json.dumps(filtered[key], separators=(',', ':'), ensure_ascii=True).encode()
            digest = hashlib.sha256(body).hexdigest()
            entry.update(file=digest + '.json', size=len(body), sha256=digest)
            self._bodies[entry['file']] = body
            hashes[key] = digest
        proof = {'mode': self.mode, 'packetHashes': hashes,
                 'breedIds': [p['breedId'] for p in filtered['breeds']],
                 'dataModules': sorted({m['container'] for p in filtered['breeds'] for m in p['modules'] if m['container'].endswith('.dll')} |
                                       {m['container'] for p in filtered['sounds'].values() for m in p['modules']}),
                 'removedFiles': [p['path'] for p in packets['files'] if p not in filtered['files']]}
        value = json.dumps(manifest, separators=(',', ':')).encode(), proof
        self._prepared[self.mode] = value
        return value

    def _route(self, route):
        name = urlparse(route.request.url).path.rsplit('/', 1)[-1]
        if name == 'manifest.json':
            body, proof = self._prepare()
            self._events.append({'request': 'manifest.json', **proof})
        elif name in self._bodies:
            body = self._bodies[name]
            self._events.append({'request': name, 'size': len(body)})
        else:
            route.continue_()
            return
        route.fulfill(status=200, content_type='application/json', body=body,
                      headers={'Cache-Control': 'no-store'})

    def diagnostics(self):
        return copy.deepcopy(self._events)
