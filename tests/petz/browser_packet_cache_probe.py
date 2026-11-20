"""Bounded cold/warm packet-cache check on an already open browser page."""

from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
from urllib.parse import urlsplit


def scene_fixture():
    data = bytes(range(256)) * 1024 + b'\xa5'
    packet = json.dumps({'packets': {}, 'files': [
        {'path': 'probe.bin', 'encoded': {'$nativeBytes': [0, len(data)]}},
    ]}, separators=(',', ':')).encode()
    base = '/packet-cache-probe/'
    bodies = {}

    def entry(body, extension, mime):
        digest = sha256(body).hexdigest()
        filename = digest + extension
        bodies[base + filename] = (body, mime)
        return {'file': filename, 'sha256': digest, 'size': len(body)}

    return {'base': base, 'key': 'probe', 'packet': entry(packet, '.json', 'application/json'),
            'bytes': entry(data, '.bin', 'application/octet-stream')}, bodies


def check_packet_cache(page, origin):
    scene, bodies = scene_fixture()
    requests = Counter()
    loader = Path(__file__).resolve().parents[2] / 'web' / 'petz' / 'native-application-loader.js'
    page.route(origin + '/petz/native-application-loader.js',
               lambda route: route.fulfill(path=loader, content_type='text/javascript'))

    def serve(route):
        path = urlsplit(route.request.url).path
        if path not in bodies:
            return route.fulfill(status=404, body='')
        requests[path] += 1
        body, mime = bodies[path]
        return route.fulfill(body=body, content_type=mime, headers={'Cache-Control': 'no-store'})

    page.route(origin + scene['base'] + '**', serve)
    evidence = page.evaluate("""async scene => {
      const {loadNativeApplicationScene} = await import('/petz/native-application-loader.js');
      const sha = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
        byte => byte.toString(16).padStart(2, '0')).join('');
      const writes = [], original = window.Response, controller = new AbortController();
      let timer;
      const deadline = new Promise((_, reject) => {
        timer = setTimeout(() => {const error = Error('packet cache probe timed out'); controller.abort(error); reject(error);}, 20000);
      });
      try {
        window.Response = new Proxy(original, {construct(target, args) {
          const [body, options] = args;
          if (options?.headers?.['X-Petz-Verified-Sha256'] === scene.bytes.sha256)
            writes.push(typeof ReadableStream === 'function' && body instanceof ReadableStream ? 'stream' : 'buffered');
          return Reflect.construct(target, args);
        }});
        const load = async () => {
          const result = await loadNativeApplicationScene(scene, {signal: controller.signal});
          return sha(result.files[0].encoded);
        };
        return await Promise.race([deadline, (async () => {
          const cold = await load(), cache = await caches.open('petz-native-application-packets-v2');
          const saved = await cache.match(scene.base + scene.bytes.file);
          if (!saved) throw Error('verified packet missing after cold load');
          const stored = await saved.arrayBuffer(), warm = await load();
          return {cold, warm, stored: await sha(stored), size: stored.byteLength,
            mark: saved.headers.get('X-Petz-Verified-Sha256'), writes};
        })()]);
      } finally {clearTimeout(timer); window.Response = original;}
    }""", scene)
    expected = scene['bytes']
    assert all(evidence[key] == expected['sha256'] for key in ('cold', 'warm', 'stored', 'mark')), evidence
    assert evidence['size'] == expected['size'], evidence
    assert evidence['writes'] in (['stream'], ['stream', 'buffered'], ['buffered']), evidence
    assert requests == Counter({path: 1 for path in bodies}), requests
    print('PASS WebKit packet cache', json.dumps({**evidence, 'networkRequests': sum(requests.values())}))
