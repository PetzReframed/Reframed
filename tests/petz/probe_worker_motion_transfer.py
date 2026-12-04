"""Measure worker-to-page motion transport with stock JS and a real Chromium ImageBitmap.

python -m tests.petz.probe_worker_motion_transfer [worker-motion-volume.json] --out transfer.json
"""
import argparse
import json
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

from tests.petz.probe_pose_idle_visibility import Handler
from tests.shared.browser_launch_guard import guarded


def run_geometry_probe(script_name, description, generated_frames=None):
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument('census', nargs='?', type=Path)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    if args.census:
        census = json.loads(args.census.read_text(encoding='utf-8'))
        patches = census['patches']
        if census.get('error') or not 1 <= len(patches) <= 24:
            parser.error('Expected a complete motion census with 1–24 frames.')
        frames = [dict(patch=f['patch'], viewport=f['viewport'],
                       layers=[[l['rect'], l['z'], l['dx'], l['dy']] for l in f['layers']]) for f in patches]
    elif generated_frames is not None:
        frames = generated_frames()
    else:
        layers = []
        for i in range(260):
            x, y = 3*i, i % 123
            w, h = (1, 5) if i < 255 else (90, 130)
            layers.append([[x, y, x+w, y+h], i+1, 0, -4])
        frames = [dict(patch=[0, 0, 1020, 718], viewport=[0, 0, 1020, 718], layers=layers)]*24
    script = Path(__file__).with_name(script_name).read_text(encoding='utf-8')
    with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = pw.chromium.launch(**guarded('chromium', {'headless': True}))
            try:
                page = browser.new_page()
                page.goto(f'http://127.0.0.1:{server.server_port}/')
                result = page.evaluate(script, frames)
                result.update(chromium=browser.version, source=args.census.name if args.census else
                              'generated populated yard geometry' if generated_frames else 'generated rainy geometry')
            finally:
                browser.close()
        finally:
            server.shutdown()
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(result, indent=2), encoding='utf-8')
    print(json.dumps(result['summary'], indent=2))


if __name__ == '__main__':
    run_geometry_probe('probe_worker_motion_transfer.js', __doc__)
