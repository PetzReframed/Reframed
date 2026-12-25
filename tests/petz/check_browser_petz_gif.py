"""Browser end-to-end check for Petz GIF Maker (/tools/petz-gif/).

Builds a test pet by role through the port's own adoption fixture, loads it in
/tools/petz-gif/, exercises animation switching, camera sway/spin, solid
background and shadow toggles, and verifies that Download GIF produces a valid
animated GIF89a file with multiple frames and the expected integer-scaled size.
"""
from __future__ import annotations

import json
import os
from pathlib import Path
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory
import threading
from types import SimpleNamespace

from playwright.sync_api import sync_playwright

if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # noqa: F401

from server.shared.crash_reports import CrashReportConfig
from server.shared.server import PetzHTTPServer, handler_for

ROOT = Path(__file__).resolve().parents[2]
BUNDLE = Path(os.environ.get('PETZ_ASSETS_DIR') or ROOT / 'build' / 'resources' / 'petz') / 'native-application'


def build_role_pet(directory: Path, role: str = 'maleCat') -> Path:
    """Build a test pet by role through the port's code (never a saved pet file)."""
    result = subprocess.run(
        ['node', str(ROOT / 'tests' / 'petz' / 'build-test-pets.mjs'), str(directory), role],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=True,
    )
    made = json.loads(result.stdout.strip().splitlines()[-1])[0]
    return Path(made['file'])


def count_gif_frames(data: bytes) -> tuple[int, int, int]:
    """Return (width, height, frame_count) for a GIF89a byte stream."""
    assert data[:6] == b'GIF89a', data[:16]
    width, height = struct.unpack_from('<HH', data, 6)
    packed = data[10]
    assert packed & 0x80
    table_size = 2 << (packed & 7)
    at = 13 + table_size * 3
    frames = 0
    while at < len(data):
        marker = data[at]
        at += 1
        if marker == 0x3b:
            break
        if marker == 0x21:
            at += 1  # extension label
            while data[at]:
                at += 1 + data[at]
            at += 1
        elif marker == 0x2c:
            frames += 1
            local_flags = data[at + 8]
            at += 9
            if local_flags & 0x80:
                at += (2 << (local_flags & 7)) * 3
            at += 1  # LZW min code size
            while data[at]:
                at += 1 + data[at]
            at += 1
        else:
            raise AssertionError(f'Unexpected GIF block marker: 0x{marker:02x}')
    assert at == len(data)
    return width, height, frames


def run_check(out_dir: Path | None = None) -> None:
    if not (BUNDLE / 'manifest.json').is_file():
        raise SystemExit(f'Built native-application bundle required at {BUNDLE}')
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        pet_path = build_role_pet(root, 'maleCat')
        handler = handler_for(
            SimpleNamespace(breeds={}, scenes={}, resource_root=root),
            root / 'audio',
            root / 'textures',
            font_packet_path=root / 'fonts.json',
            application_bundle_root=BUNDLE,
            voice_root=root / 'voice',
            runtime_config={'hidden': [], 'disabled': []},
            crash_report_config=CrashReportConfig(enabled=False, directory=root / 'reports'),
        )

        class QuietHandler(handler):
            def log_message(self, *args): pass
            def log_request(self, *args): pass

        server = PetzHTTPServer(('127.0.0.1', 0), QuietHandler)
        thread = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': 0.02}, daemon=True)
        thread.start()
        origin = f'http://127.0.0.1:{server.server_port}'
        errors = []
        try:
            with sync_playwright() as playwright:
                try:
                    browser = playwright.chromium.launch(headless=True)
                except Exception:
                    if sys.platform != 'win32':
                        raise
                    browser = playwright.chromium.launch(channel='msedge', headless=True)
                try:
                    context = browser.new_context(accept_downloads=True)
                    page = context.new_page()
                    page.on('pageerror', lambda err: errors.append('pageerror: ' + str(err)))
                    page.on('console', lambda msg: errors.append('console.' + msg.type + ': ' + msg.text) if msg.type == 'error' else None)
                    page.goto(origin + '/tools/petz-gif/', wait_until='networkidle')
                    assert page.locator('#canvas').is_hidden()
                    assert page.locator('#playback').is_hidden()
                    assert page.locator('#download').is_disabled()
                    assert page.locator('#preset').is_disabled()
                    assert page.locator('#view').is_disabled()

                    # Load the built test pet and wait for the default preset preview.
                    page.locator('#pet').set_input_files(str(pet_path))
                    try:
                        page.locator('#canvas').wait_for(state='visible', timeout=30000)
                        page.wait_for_function("() => !document.getElementById('download').disabled", timeout=30000)
                    except Exception:
                        diag = page.evaluate("() => ({status: document.getElementById('status').textContent, notice: document.getElementById('notice').textContent, exportStatus: document.getElementById('export-status').textContent, dims: document.getElementById('dimensions').textContent, downloadDisabled: document.getElementById('download').disabled})")
                        print('DIAG:', diag, 'ERRORS:', errors, file=sys.stderr)
                        raise
                    first_dims = page.locator('#dimensions').inner_text()
                    assert 'frames' in first_dims and '×' in first_dims, first_dims

                    # Switch to Walk preset and enable Gentle sway + Ground shadow + Solid background.
                    page.locator('#preset').select_option('walk')
                    page.wait_for_function("() => !document.getElementById('download').disabled", timeout=20000)
                    assert page.locator('#in-place').is_checked()

                    page.locator('#motion').select_option('sway')
                    page.wait_for_function("() => !document.getElementById('download').disabled", timeout=20000)
                    page.locator('#background').select_option('solid')
                    page.wait_for_function("() => !document.getElementById('download').disabled", timeout=20000)
                    page.locator('#shadow').check()
                    page.wait_for_function("() => !document.getElementById('download').disabled", timeout=20000)

                    # Switch to Transparent + 2x scale and download a GIF.
                    page.locator('#background').select_option('transparent')
                    page.wait_for_function("() => !document.getElementById('download').disabled", timeout=20000)
                    native_w = page.evaluate("() => document.getElementById('canvas').width")
                    native_h = page.evaluate("() => document.getElementById('canvas').height")
                    assert native_w > 20 and native_h > 20, (native_w, native_h)

                    with page.expect_download(timeout=30000) as dl_info:
                        page.locator('#download').click()
                    download = dl_info.value
                    assert download.suggested_filename.endswith('.gif'), download.suggested_filename
                    gif_path = root / download.suggested_filename
                    download.save_as(str(gif_path))
                    gif_bytes = gif_path.read_bytes()
                    width, height, frames = count_gif_frames(gif_bytes)
                    assert (width, height) == (native_w * 2, native_h * 2), ((width, height), (native_w, native_h))
                    assert frames >= 40, frames
                    if out_dir is not None:
                        out_dir.mkdir(parents=True, exist_ok=True)
                        (out_dir / 'sample.gif').write_bytes(gif_bytes)
                        page.screenshot(path=str(out_dir / 'petz-gif-desktop.png'), full_page=True)

                    # Verify All clips browser + Standing loops filter.
                    page.locator('input[name="clipMode"][value="all"]').check()
                    page.wait_for_function("() => document.getElementById('clip-list').options.length > 100", timeout=10000)
                    all_count = page.evaluate("() => document.getElementById('clip-list').options.length")
                    page.locator('#standing-only').check()
                    page.wait_for_function(
                        "(n) => document.getElementById('clip-list').options.length > 0 && document.getElementById('clip-list').options.length < n",
                        arg=all_count,
                        timeout=15000,
                    )
                    assert not errors, errors
                    print(f'OK: downloaded {download.suggested_filename} ({width}x{height}, {frames} frames, {len(gif_bytes)} bytes)')
                finally:
                    browser.close()
        finally:
            server.shutdown()
            server.server_close()
            thread.join(5)


if __name__ == '__main__':
    out = Path(sys.argv[2]) if len(sys.argv) == 3 and sys.argv[1] == '--out' else None
    run_check(out)
