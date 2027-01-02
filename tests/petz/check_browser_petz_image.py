"""Browser end-to-end check for Image Maker (/tools/image-maker/).

Builds test pets by role through the port's own adoption fixture, loads them in
/tools/image-maker/, exercises animation switching, camera sway, GIF/PNG/JXL
downloads, uploading a custom background image, adding a second pet, dragging on
the preview canvas, and composing stock Petz, Oddballz, and Babyz characters,
Toyz, Babyz clothes, and cross-game rooms together on one mixed canvas when the
corresponding asset bundles are built.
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
import zlib

from playwright.sync_api import sync_playwright

if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # noqa: F401

from server.shared.crash_reports import CrashReportConfig
import server.shared.server as shared_server
from server.shared.server import PetzHTTPServer, handler_for

ROOT = Path(__file__).resolve().parents[2]
ASSETS_DIR = Path(os.environ.get('PETZ_ASSETS_DIR') or ROOT / 'build' / 'resources' / 'petz')
BUNDLE = ASSETS_DIR / 'native-application'
RESTORED_ROOMS = Path(os.environ.get('PETZ_RESTORED_ROOMS_DIR') or ROOT / 'resources' / 'restored-rooms')


def find_game_bundle(env_var: str, game: str) -> Path | None:
    candidates: list[Path] = []
    if os.environ.get(env_var):
        candidates.append(Path(os.environ[env_var]))
    candidates.append(ASSETS_DIR.parent / game / 'bundle')
    candidates.append(ROOT / 'build' / 'resources' / game / 'bundle')
    for candidate in candidates:
        if (candidate / 'manifest.json').is_file():
            return candidate
    return None


def build_role_pets(directory: Path, *roles: str) -> list[Path]:
    """Build test pets by role through the port's code (never saved pet files)."""
    result = subprocess.run(
        ['node', str(ROOT / 'tests' / 'petz' / 'build-test-pets.mjs'), str(directory), *roles],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=True,
    )
    made = json.loads(result.stdout.strip().splitlines()[-1])
    return [Path(row['file']) for row in made]


def make_test_png(width: int, height: int, rgb: tuple[int, int, int]) -> bytes:
    """Create a valid minimal RGB PNG for testing Upload own image."""
    def chunk(kind: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(kind + data) & 0xffffffff
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', crc)
    ihdr = struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0)
    row = b'\x00' + bytes(rgb) * width
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(row * height)) + chunk(b'IEND', b'')


def read_png_dimensions(data: bytes) -> tuple[int, int]:
    assert data[:8] == b'\x89PNG\r\n\x1a\n', data[:16]
    assert data[12:16] == b'IHDR', data[12:16]
    return struct.unpack_from('>II', data, 16)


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
    oddballz_bundle = find_game_bundle('ODDBALLZ_BUNDLE_DIR', 'oddballz')
    babyz_bundle = find_game_bundle('BABYZ_BUNDLE_DIR', 'babyz')
    chooser_on = oddballz_bundle is not None or babyz_bundle is not None
    has_restored = (RESTORED_ROOMS / 'rooms.json').is_file()
    if has_restored:
        shared_server.RESTORED_ROOM_ROOT = RESTORED_ROOMS
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        cat_path, dog_path = build_role_pets(root, 'maleCat', 'maleDog')
        bg_path = root / 'yard.png'
        bg_path.write_bytes(make_test_png(360, 260, (120, 185, 110)))
        handler = handler_for(
            SimpleNamespace(breeds={}, scenes={}, resource_root=root),
            root / 'audio',
            root / 'textures',
            font_packet_path=root / 'fonts.json',
            application_bundle_root=BUNDLE,
            voice_root=root / 'voice',
            runtime_config={'hidden': [], 'disabled': []},
            crash_report_config=CrashReportConfig(enabled=False, directory=root / 'reports'),
            game_chooser=chooser_on,
            oddballz_bundle_root=oddballz_bundle,
            babyz_bundle_root=babyz_bundle,
            babyz_enabled=bool(babyz_bundle),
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
                    page.goto(origin + '/tools/image-maker/', wait_until='networkidle')
                    assert page.locator('h1').inner_text() == 'Image Maker'
                    assert page.locator('#canvas').is_hidden()
                    assert page.locator('#playback').is_hidden()
                    assert page.locator('#download').is_disabled()
                    assert page.locator('#preset').is_disabled()
                    assert page.locator('#view').is_disabled()
                    assert page.locator('#babyz-clothes').count() == 0
                    if chooser_on:
                        page.wait_for_function(
                            "() => document.getElementById('scene-items-title')?.textContent === 'Scene items'",
                            timeout=10000,
                        )
                        assert page.locator('#status').inner_text() == 'No item selected'
                    else:
                        assert page.locator('#scene-items-title').inner_text() == 'Your pets'
                        assert page.locator('#status').inner_text() == 'No pet selected'
                    assert page.locator('input[name="scale"][value="1"]').is_checked()
                    assert page.locator('input[name="engineSpeed"][value="4"]').is_checked()
                    assert page.locator('#speed-preset').input_value() == 'petz4'
                    assert page.locator('#delay-value').inner_text() == '18.2 fps (54.9 ms)'

                    # Load the first built test pet and wait for default preset preview.
                    page.locator('#pet').set_input_files(str(cat_path))
                    page.locator('#canvas').wait_for(state='visible', timeout=30000)
                    page.wait_for_function("() => !document.getElementById('download').disabled", timeout=30000)
                    first_dims = page.locator('#dimensions').inner_text()
                    assert 'frames' in first_dims and '×' in first_dims, first_dims

                    # Switch to Walk preset + Gentle sway + Ground shadow + Transparent, then download GIF.
                    page.locator('#preset').select_option('walk')
                    page.wait_for_function("() => !document.getElementById('download').disabled", timeout=20000)
                    assert page.locator('#in-place').is_checked()
                    page.locator('#motion').select_option('sway')
                    page.wait_for_function("() => !document.getElementById('download').disabled", timeout=20000)
                    page.locator('#shadow').check()

                    native_w = page.evaluate("() => document.getElementById('canvas').width")
                    native_h = page.evaluate("() => document.getElementById('canvas').height")
                    assert native_w > 20 and native_h > 20, (native_w, native_h)

                    with page.expect_download(timeout=30000) as dl_gif:
                        page.locator('#download').click()
                    gif_dl = dl_gif.value
                    assert gif_dl.suggested_filename.endswith('.gif'), gif_dl.suggested_filename
                    gif_path = root / gif_dl.suggested_filename
                    gif_dl.save_as(str(gif_path))
                    width, height, frames = count_gif_frames(gif_path.read_bytes())
                    assert (width, height) == (native_w, native_h), ((width, height), (native_w, native_h))
                    assert frames >= 40, frames

                    # Download PNG of the current frame at default 1x scale, then verify 2x scaling.
                    page.locator('input[name="format"][value="png"]').check()
                    assert page.locator('#download').inner_text() == 'Download PNG'
                    with page.expect_download(timeout=30000) as dl_png:
                        page.locator('#download').click()
                    png_dl = dl_png.value
                    assert png_dl.suggested_filename.endswith('.png'), png_dl.suggested_filename
                    png_path = root / png_dl.suggested_filename
                    png_dl.save_as(str(png_path))
                    assert read_png_dimensions(png_path.read_bytes()) == (native_w, native_h)

                    page.locator('input[name="scale"][value="2"]').check()
                    with page.expect_download(timeout=30000) as dl_png2:
                        page.locator('#download').click()
                    png2_path = root / 'scaled-2x.png'
                    dl_png2.value.save_as(str(png2_path))
                    assert read_png_dimensions(png2_path.read_bytes()) == (native_w * 2, native_h * 2)
                    page.locator('input[name="scale"][value="1"]').check()

                    # Download JPEG XL of the current frame.
                    page.locator('input[name="format"][value="jxl"]').check()
                    assert page.locator('#download').inner_text() == 'Download JPEG XL'
                    with page.expect_download(timeout=30000) as dl_jxl:
                        page.locator('#download').click()
                    jxl_dl = dl_jxl.value
                    assert jxl_dl.suggested_filename.endswith('.jxl'), jxl_dl.suggested_filename
                    jxl_path = root / jxl_dl.suggested_filename
                    jxl_dl.save_as(str(jxl_path))
                    jxl_bytes = jxl_path.read_bytes()
                    assert jxl_bytes[:12] == b'\x00\x00\x00\x0cJXL \r\n\x87\n', jxl_bytes[:16]
                    assert b'C8F2A91E001' in gif_path.read_bytes()
                    assert b'pxDa' in png_path.read_bytes()
                    assert b'uuid' in jxl_bytes

                    # Switch Background to Upload own image, upload 360x260 background, and add a second pet.
                    page.locator('#background').select_option('image')
                    page.locator('#bg-image').set_input_files(str(bg_path))
                    page.wait_for_function("() => document.getElementById('canvas').width === 360 && document.getElementById('canvas').height === 260", timeout=15000)

                    page.locator('#pet').set_input_files(str(dog_path))
                    page.wait_for_function(
                        "() => document.querySelectorAll('#pet-list li').length === 2 && !document.getElementById('download').disabled",
                        timeout=30000,
                    )
                    assert page.locator('#placement').is_visible()
                    assert page.locator('#playback-pet').is_visible()
                    assert page.locator('#toggle-play-all').is_visible()
                    page.locator('#next-frame').click()
                    assert page.locator('#toggle-play').inner_text() == 'Play'
                    assert page.locator('#toggle-play-all').inner_text() == 'Pause all'
                    page.locator('#pet-list .pet-select').first.click()
                    assert page.locator('#toggle-play').inner_text() == 'Pause'
                    page.locator('#pet-list .pet-select').nth(1).click()
                    page.locator('#toggle-play').click()

                    # Drag the active pet directly on the canvas and verify its X/Y coordinates move.
                    page.locator('#canvas').scroll_into_view_if_needed()
                    before_x = int(page.locator('#pet-x').input_value())
                    before_y = int(page.locator('#pet-y').input_value())
                    box = page.locator('#canvas').bounding_box()
                    scale_x = box['width'] / 360.0
                    scale_y = box['height'] / 260.0
                    start_x = box['x'] + before_x * scale_x
                    start_y = box['y'] + (before_y - 30) * scale_y
                    page.mouse.move(start_x, start_y)
                    page.mouse.down()
                    page.mouse.move(start_x - 45 * scale_x, start_y - 25 * scale_y, steps=6)
                    page.mouse.up()
                    after_x = int(page.locator('#pet-x').input_value())
                    after_y = int(page.locator('#pet-y').input_value())
                    assert after_x < before_x - 20 and after_y < before_y - 10, ((before_x, before_y), (after_x, after_y), box)

                    # Export the multi-pet scene on the uploaded background image as PNG and verify exact background dimensions.
                    page.locator('input[name="format"][value="png"]').check()
                    with page.expect_download(timeout=30000) as dl_scene:
                        page.locator('#download').click()
                    scene_dl = dl_scene.value
                    scene_path = root / ('scene-' + scene_dl.suggested_filename)
                    scene_dl.save_as(str(scene_path))
                    assert read_png_dimensions(scene_path.read_bytes()) == (360, 260)

                    # Rapid Camera & pose updates coalesce cleanly and reach the final angles.
                    page.locator('#view').select_option('right')
                    page.locator('#motion').select_option('sway')
                    page.locator('#angles summary').click()
                    page.locator('#yaw').fill('-45')
                    page.locator('#yaw').dispatch_event('input')
                    page.locator('#pitch').fill('25')
                    page.locator('#pitch').dispatch_event('input')
                    page.locator('#pitch').dispatch_event('change')
                    page.wait_for_function(
                        "() => !document.getElementById('download').disabled && !document.getElementById('dimensions').textContent.includes('Updating')",
                        timeout=30000,
                    )
                    assert page.locator('#yaw-value').inner_text() == '-45°'
                    assert page.locator('#pitch-value').inner_text() == '25°'

                    # Open Clothes, verify all bundled Reframed items load, dress pet and verify pixels change.
                    before_cloth_png = page.locator('#canvas').screenshot()
                    page.locator('#clothes summary').click()
                    page.wait_for_function(
                        "() => document.querySelectorAll('#cloth-list .cloth-item').length >= 190",
                        timeout=30000,
                    )
                    page.locator('#cloth-category').select_option('hats')
                    page.locator('#cloth-list .cloth-item').first.click()
                    page.wait_for_function(
                        "() => document.querySelectorAll('#worn-clothes .worn-chip').length === 1 && !document.getElementById('download').disabled",
                        timeout=20000,
                    )
                    after_cloth_png = page.locator('#canvas').screenshot()
                    assert after_cloth_png != before_cloth_png
                    page.locator('#clear-clothes').click()
                    page.wait_for_function(
                        "() => document.querySelectorAll('#worn-clothes .worn-chip').length === 0 && !document.getElementById('download').disabled",
                        timeout=20000,
                    )
                    # Verify cat flat garments with drawn outlines and negative outline colors render cleanly.
                    page.locator('#pet-list .pet-select').first.click()
                    page.locator('#cloth-category').select_option('all')
                    page.locator('#cloth-search').fill('Elf Pants')
                    page.locator('#cloth-search').dispatch_event('input')
                    page.locator('#cloth-list .cloth-item').first.click()
                    page.wait_for_function(
                        "() => document.querySelectorAll('#worn-clothes .worn-chip').length === 1 && !document.getElementById('download').disabled && !document.getElementById('status').classList.contains('error')",
                        timeout=20000,
                    )
                    page.locator('#clear-clothes').click()
                    page.wait_for_function(
                        "() => document.querySelectorAll('#worn-clothes .worn-chip').length === 0 && !document.getElementById('download').disabled",
                        timeout=20000,
                    )
                    page.locator('#cloth-search').fill('')
                    page.locator('#cloth-search').dispatch_event('input')
                    page.locator('#clothes summary').click()

                    # Verify Playpen wallpaper loads and renders cleanly.
                    page.locator('#background').select_option('tile')
                    page.wait_for_function(
                        "() => document.getElementById('wallpaper').options.length > 1 && !document.getElementById('download').disabled",
                        timeout=30000,
                    )

                    # Verify Petz 5 classic playscene (1024x768), Night variant, Circus fixture switcher, and Playscene GIF download.
                    page.locator('#background').select_option('playscene')
                    page.wait_for_function(
                        "() => document.getElementById('canvas').width === 1024 && document.getElementById('canvas').height === 768 && !document.getElementById('download').disabled",
                        timeout=45000,
                    )
                    room_labels = page.evaluate("() => [...document.getElementById('playscene').options].map(o => o.textContent)")
                    assert 'Snow' in room_labels and 'Snow Intro' in room_labels and 'Circus Intro' in room_labels, room_labels
                    assert not any('Training' in label for label in room_labels), room_labels

                    page.locator('#playscene').select_option('petz5:circus')
                    page.wait_for_function(
                        "() => !document.getElementById('playscene-fixture-row').hidden && !document.getElementById('download').disabled && document.getElementById('bg-status').textContent === ''",
                        timeout=30000,
                    )
                    circus_band = page.locator('#canvas').screenshot()
                    page.locator('#playscene-fixture').select_option('machine')
                    page.wait_for_function(
                        "() => !document.getElementById('download').disabled && document.getElementById('bg-status').textContent === ''",
                        timeout=30000,
                    )
                    circus_machine = page.locator('#canvas').screenshot()
                    assert circus_band != circus_machine

                    page.locator('#playscene').select_option('petz5:family')
                    page.wait_for_function(
                        "() => !document.getElementById('download').disabled && document.getElementById('bg-status').textContent === ''",
                        timeout=30000,
                    )
                    page.locator('#playscene-variant').select_option('night')
                    page.wait_for_function(
                        "() => !document.getElementById('download').disabled && document.getElementById('bg-status').textContent === ''",
                        timeout=30000,
                    )
                    if has_restored:
                        page.locator('#playscene').select_option('petz4:Gypsy Circus')
                        page.wait_for_function(
                            "() => !document.getElementById('playscene-fixture-row').hidden && !document.getElementById('download').disabled && document.getElementById('bg-status').textContent === ''",
                            timeout=45000,
                        )
                        page.locator('#playscene').select_option('petz4:Family Room')
                        page.wait_for_function(
                            "() => document.getElementById('canvas').width === 1024 && document.getElementById('canvas').height === 768 && !document.getElementById('download').disabled && document.getElementById('bg-status').textContent === ''",
                            timeout=45000,
                        )
                    page.locator('input[name="format"][value="gif"]').check()
                    with page.expect_download(timeout=45000) as dl_room_gif:
                        page.locator('#download').click()
                    room_gif_dl = dl_room_gif.value
                    room_gif_path = root / ('room-' + room_gif_dl.suggested_filename)
                    room_gif_dl.save_as(str(room_gif_path))
                    rw, rh, rframes = count_gif_frames(room_gif_path.read_bytes())
                    assert (rw, rh) == (1024, 768), (rw, rh)
                    assert rframes >= 16, rframes

                    if out_dir is not None:
                        out_dir.mkdir(parents=True, exist_ok=True)
                        (out_dir / 'scene.png').write_bytes(scene_path.read_bytes())
                        (out_dir / 'sample.jxl').write_bytes(jxl_bytes)
                        page.screenshot(path=str(out_dir / 'petz-image-desktop.png'), full_page=True)

                    # Verify All clips browser + Standing loops filter still works cleanly.
                    page.locator('input[name="clipMode"][value="all"]').check()
                    page.wait_for_function("() => document.getElementById('clip-list').options.length > 100", timeout=10000)
                    all_count = page.evaluate("() => document.getElementById('clip-list').options.length")
                    page.locator('#standing-only').check()
                    page.wait_for_function(
                        "(n) => document.getElementById('clip-list').options.length > 0 && document.getElementById('clip-list').options.length < n",
                        arg=all_count,
                        timeout=15000,
                    )

                    # Verify Cut frame, Undo cut, and Restore all controls work immediately without re-rendering errors.
                    before_cut_text = page.locator('#frame-counter').inner_text()
                    page.locator('#cut-frame').click()
                    after_cut_text = page.locator('#frame-counter').inner_text()
                    assert '(1 cut)' in after_cut_text and after_cut_text != before_cut_text, (before_cut_text, after_cut_text)
                    assert page.locator('#undo-cut').is_visible()
                    page.locator('#undo-cut').click()
                    assert '(1 cut)' not in page.locator('#frame-counter').inner_text()
                    page.locator('#cut-frame').click()
                    assert page.locator('#restore-cuts').is_visible()
                    page.locator('#restore-cuts').click()
                    assert '(1 cut)' not in page.locator('#frame-counter').inner_text()

                    # Verify 2-pet linked interaction mode links the loaded cat and dog, resets spacing across actions,
                    # supports solo playback of 2-pet clips, keeps clips when unlinked into All clips, and relinks cleanly.
                    page.locator('input[name="clipMode"][value="paired"]').check()
                    page.wait_for_function(
                        "() => !document.getElementById('paired-picker').hidden && !document.getElementById('download').disabled && !document.getElementById('dimensions').textContent.includes('Updating')",
                        timeout=30000,
                    )
                    assert page.locator('#paired-action').input_value() == 'wrestle-tumble'
                    assert 'Initiator' in page.locator('#paired-hint').inner_text()
                    partner_val = page.locator('#paired-partner').input_value()
                    assert partner_val, 'Expected linked partner id'
                    page.locator('#paired-swap').click()
                    page.wait_for_function(
                        "() => document.getElementById('paired-hint').textContent.includes('Responder') && !document.getElementById('download').disabled && !document.getElementById('dimensions').textContent.includes('Updating')",
                        timeout=30000,
                    )
                    page.locator('#paired-spacing').fill('40')
                    page.locator('#paired-spacing').dispatch_event('input')
                    assert page.locator('#paired-spacing-value').inner_text() == '+40 px'
                    page.locator('#paired-action').select_option('groom')
                    page.wait_for_function(
                        "() => document.getElementById('paired-action').value === 'groom' && !document.getElementById('download').disabled && !document.getElementById('dimensions').textContent.includes('Updating')",
                        timeout=30000,
                    )
                    assert page.locator('#paired-spacing').input_value() == '0'
                    assert page.locator('#paired-spacing-value').inner_text() == '0 px'
                    # Switch partner to Alone (no partner) to play the 2-pet clip solo, then relink to the partner.
                    page.locator('#paired-partner').select_option('')
                    page.wait_for_function(
                        "() => document.getElementById('paired-hint').textContent.includes('Playing solo') && document.getElementById('paired-spacing-row').hidden && !document.getElementById('download').disabled",
                        timeout=30000,
                    )
                    page.locator('#paired-partner').select_option(partner_val)
                    page.wait_for_function(
                        "() => document.getElementById('paired-hint').textContent.includes('with ') && !document.getElementById('paired-spacing-row').hidden && !document.getElementById('download').disabled && !document.getElementById('dimensions').textContent.includes('Updating')",
                        timeout=30000,
                    )
                    # Unlink keeps the clip in All clips so it stays playable alone, and switching back relinks cleanly.
                    page.locator('#paired-unlink').click()
                    page.wait_for_function(
                        "() => document.getElementById('paired-picker').hidden && document.querySelector('input[name=\"clipMode\"][value=\"all\"]').checked && !document.getElementById('download').disabled",
                        timeout=20000,
                    )
                    page.locator('input[name="clipMode"][value="paired"]').check()
                    page.wait_for_function(
                        "() => document.getElementById('paired-hint').textContent.includes('with ') && !document.getElementById('download').disabled && !document.getElementById('dimensions').textContent.includes('Updating')",
                        timeout=30000,
                    )
                    page.locator('#paired-unlink').click()
                    page.wait_for_function("() => document.getElementById('paired-picker').hidden && !document.getElementById('download').disabled", timeout=20000)

                    # Verify multi-step GIF chains: add a second step with different action, repeat and end hold,
                    # confirm total frame count expands, round-trip via Export/Import pose JSON, and export chained GIF.
                    page.locator('#background').select_option('transparent')
                    page.locator('#pet-list .pet-remove').nth(1).click()
                    page.wait_for_function(
                        "() => document.querySelectorAll('#pet-list li').length === 1 && !document.getElementById('download').disabled",
                        timeout=20000,
                    )
                    page.locator('input[name="clipMode"][value="preset"]').check()
                    page.locator('#preset').select_option('sit')
                    page.wait_for_function(
                        "() => !document.getElementById('download').disabled && !document.getElementById('dimensions').textContent.includes('Updating')",
                        timeout=20000,
                    )
                    step1_frames = page.evaluate("""() => {
                        const m = document.getElementById('dimensions').textContent.match(/(\\d+)\\s+frames/);
                        return m ? Number(m[1]) : 0;
                    }""")
                    assert step1_frames >= 1, step1_frames
                    page.locator('#chain-add-step').click()
                    page.wait_for_function(
                        "() => document.querySelectorAll('#chain-step-list li').length === 2 && !document.getElementById('download').disabled && !document.getElementById('dimensions').textContent.includes('Updating')",
                        timeout=25000,
                    )
                    page.locator('#preset').select_option('walk')
                    page.wait_for_function(
                        "() => !document.getElementById('download').disabled && !document.getElementById('dimensions').textContent.includes('Updating')",
                        timeout=25000,
                    )
                    page.locator('#chain-settings summary').click()
                    page.locator('#step-repeat').fill('2')
                    page.locator('#step-repeat').dispatch_event('change')
                    page.locator('#step-hold-end').fill('5')
                    page.locator('#step-hold-end').dispatch_event('change')
                    chained_frames = page.evaluate("""() => {
                        const m = document.getElementById('dimensions').textContent.match(/(\\d+)\\s+frames/);
                        return m ? Number(m[1]) : 0;
                    }""")
                    assert chained_frames > step1_frames + 20, (step1_frames, chained_frames)
                    assert 'Step ' in page.locator('#frame-counter').inner_text()

                    # Verify Engine Petz 4 / Petz 5 toggle updates playback readout, Speed preset, and Pose JSON round-trip.
                    page.locator('input[name="engineSpeed"][value="5"]').check()
                    assert page.locator('#delay-value').inner_text() == '20 fps (50 ms)'
                    assert page.locator('#speed-preset').input_value() == '5'
                    page.locator('input[name="engineSpeed"][value="4"]').check()
                    assert page.locator('#delay-value').inner_text() == '18.2 fps (54.9 ms)'
                    assert page.locator('#speed-preset').input_value() == 'petz4'

                    page.locator('input[name="format"][value="gif"]').check()
                    with page.expect_download(timeout=30000) as dl_chain_gif:
                        page.locator('#download').click()
                    chain_gif_dl = dl_chain_gif.value
                    assert '-chain-2steps.gif' in chain_gif_dl.suggested_filename, chain_gif_dl.suggested_filename
                    chain_gif_path = root / chain_gif_dl.suggested_filename
                    chain_gif_dl.save_as(str(chain_gif_path))
                    _, _, encoded_chain_frames = count_gif_frames(chain_gif_path.read_bytes())
                    assert encoded_chain_frames == chained_frames, (encoded_chain_frames, chained_frames)

                    # Verify saving an animation setup to the Saved animations list, default ZIP backup/import,
                    # opening the File Manager modal, and switching the Export / import setting to Pose JSON (.json).
                    assert page.locator('#setup-archive-format').input_value() == 'zip'
                    page.locator('#save-setup-name').fill('Two Step Chain')
                    page.locator('#save-setup-btn').click()
                    page.wait_for_function(
                        "() => document.getElementById('saved-setups-count').textContent === '1 saved' && document.querySelectorAll('#saved-setups-list .saved-setup-item').length === 1",
                        timeout=20000,
                    )
                    with page.expect_download(timeout=20000) as dl_zip_backup:
                        page.locator('#export-pose-json').click()
                    zip_dl = dl_zip_backup.value
                    assert zip_dl.suggested_filename.endswith('.zip'), zip_dl.suggested_filename
                    zip_backup_path = root / zip_dl.suggested_filename
                    zip_dl.save_as(str(zip_backup_path))

                    page.locator('#open-setups-manager').click()
                    page.wait_for_function(
                        "() => Boolean(document.querySelector('[data-browser-options=\"local-files\"] [data-local-files-row=\"Two Step Chain.json\"]'))",
                        timeout=20000,
                    )
                    page.keyboard.press('Escape')
                    page.wait_for_function(
                        "() => !document.querySelector('[data-browser-options=\"local-files\"]')",
                        timeout=10000,
                    )

                    page.locator('#delete-saved-setup').click()
                    page.wait_for_function(
                        "() => document.getElementById('saved-setups-count').textContent === '0 saved'",
                        timeout=15000,
                    )
                    page.locator('input[name="engineSpeed"][value="5"]').check()
                    assert page.locator('#delay-value').inner_text() == '20 fps (50 ms)'
                    page.locator('#chain-clear').click()
                    page.wait_for_function("() => document.getElementById('chain-step-list').hidden && !document.getElementById('download').disabled", timeout=20000)
                    page.locator('#view').select_option('back')
                    page.wait_for_function("() => !document.getElementById('download').disabled", timeout=20000)

                    page.locator('#import-pose-json').set_input_files(str(zip_backup_path))
                    page.wait_for_function(
                        "() => document.getElementById('saved-setups-count').textContent === '1 saved' && document.querySelectorAll('#chain-step-list li').length === 2 && !document.getElementById('download').disabled && !document.getElementById('dimensions').textContent.includes('Updating')",
                        timeout=30000,
                    )
                    assert page.locator('input[name="engineSpeed"][value="4"]').is_checked()
                    assert page.locator('#delay-value').inner_text() == '18.2 fps (54.9 ms)'

                    # Switch Export / import setting to individual Pose JSON (.json) and verify round-trip.
                    page.locator('#setup-archive-format').select_option('json')
                    with page.expect_download(timeout=20000) as dl_pose:
                        page.locator('#export-pose-json').click()
                    pose_dl = dl_pose.value
                    assert pose_dl.suggested_filename.endswith('-pose.json'), pose_dl.suggested_filename
                    pose_path = root / pose_dl.suggested_filename
                    pose_dl.save_as(str(pose_path))
                    pose_text = pose_path.read_text(encoding='utf-8')
                    assert '"reframed.image-maker.pose.v1"' in pose_text and '"chain"' in pose_text, pose_text[:180]
                    page.locator('input[name="engineSpeed"][value="5"]').check()
                    assert page.locator('#delay-value').inner_text() == '20 fps (50 ms)'
                    page.locator('#chain-clear').click()
                    page.wait_for_function("() => document.getElementById('chain-step-list').hidden && !document.getElementById('download').disabled", timeout=20000)
                    page.locator('#import-pose-json').set_input_files(str(pose_path))
                    page.wait_for_function(
                        "() => document.getElementById('pose-json-status').textContent.includes('Applied ') && document.querySelectorAll('#chain-step-list li').length === 2 && !document.getElementById('download').disabled && !document.getElementById('dimensions').textContent.includes('Updating')",
                        timeout=30000,
                    )
                    assert page.locator('input[name="engineSpeed"][value="4"]').is_checked()
                    assert page.locator('#delay-value').inner_text() == '18.2 fps (54.9 ms)'
                    page.locator('#duplicate-pet').click()
                    page.wait_for_function(
                        "() => document.querySelectorAll('#pet-list li').length === 2 && document.querySelectorAll('#chain-step-list li').length === 2 && !document.getElementById('download').disabled && !document.getElementById('dimensions').textContent.includes('Updating')",
                        timeout=30000,
                    )

                    # Verify phone viewport layout: Export pose JSON and Import pose JSON... match width and height
                    # without horizontal page overflow, then restore the default desktop viewport.
                    orig_viewport = page.viewport_size or {'width': 1280, 'height': 720}
                    page.set_viewport_size({'width': 390, 'height': 844})
                    pose_metrics = page.evaluate("""() => {
                        const exp = document.getElementById('export-pose-json').getBoundingClientRect();
                        const imp = document.querySelector('.pose-json-actions .button').getBoundingClientRect();
                        const doc = document.documentElement;
                        return {
                            expW: exp.width, expH: exp.height, expTop: exp.top,
                            impW: imp.width, impH: imp.height, impTop: imp.top,
                            scrollW: doc.scrollWidth, clientW: doc.clientWidth,
                        };
                    }""")
                    assert abs(pose_metrics['expW'] - pose_metrics['impW']) < 0.5, pose_metrics
                    assert abs(pose_metrics['expH'] - pose_metrics['impH']) < 0.5, pose_metrics
                    assert abs(pose_metrics['expTop'] - pose_metrics['impTop']) < 0.5, pose_metrics
                    assert pose_metrics['scrollW'] <= pose_metrics['clientW'], pose_metrics
                    page.set_viewport_size(orig_viewport)

                    # Compose a mixed scene from the built-in catalog: Petz stock breed + Petz toy,
                    # plus Oddballz creature/toy and clothed Babyz baby when their bundles are present.
                    page.locator('#clear-pets').click()
                    page.wait_for_function("() => document.querySelectorAll('#pet-list li').length === 0", timeout=10000)
                    page.locator('#catalog summary').click()
                    page.wait_for_function(
                        "() => !document.getElementById('catalog-item').disabled && document.getElementById('catalog-item').options.length > 5",
                        timeout=30000,
                    )
                    page.locator('#catalog-seed').fill('7')
                    page.locator('#add-catalog').click()
                    expected_tabs = 1
                    page.wait_for_function(
                        "(n) => document.querySelectorAll('#pet-list li').length === n && !document.getElementById('download').disabled",
                        arg=expected_tabs,
                        timeout=30000,
                    )
                    assert page.locator('#hex').is_visible()
                    assert page.locator('#clothes').is_visible()
                    assert page.locator('#connected-toy-panel').is_visible()

                    # Connect a recommended toy to an item-needing Petz animation clip and verify pose JSON round-trip.
                    pet_title = page.evaluate("() => document.querySelector('#pet-list .pet-select')?.title || ''")
                    is_cat_tab = '(cat)' in pet_title.lower()
                    item_clip = '313' if is_cat_tab else '371'
                    page.locator('input[name="clipMode"][value="all"]').check()
                    page.locator('#clip-list').select_option(item_clip)
                    page.wait_for_function(
                        "() => !document.getElementById('download').disabled && document.getElementById('connected-toy-panel').classList.contains('has-hint')",
                        timeout=30000,
                    )
                    bare_clip_sig = page.evaluate(
                        """() => {
                            const c = document.getElementById('canvas');
                            const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
                            let h = 2166136261 >>> 0;
                            for (let i = 0; i < d.length; i += 16) h = Math.imul(h ^ d[i], 16777619) >>> 0;
                            return `${c.width}x${c.height}:${h}`;
                        }"""
                    )
                    page.locator('#connected-toy-panel summary').click()
                    page.wait_for_function(
                        "() => document.getElementById('connected-toy-select').options.length > 5 && !document.getElementById('connected-toy-quick').disabled",
                        timeout=30000,
                    )
                    page.locator('#connected-toy-quick').click()
                    page.wait_for_function(
                        "() => !document.getElementById('download').disabled && !document.getElementById('connected-toy-options').hidden && document.getElementById('connected-toy-select').value !== ''",
                        timeout=30000,
                    )
                    connected_toy_val = page.evaluate("() => document.getElementById('connected-toy-select').value")
                    assert connected_toy_val
                    connected_clip_sig = page.evaluate(
                        """() => {
                            const c = document.getElementById('canvas');
                            const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
                            let h = 2166136261 >>> 0;
                            for (let i = 0; i < d.length; i += 16) h = Math.imul(h ^ d[i], 16777619) >>> 0;
                            return `${c.width}x${c.height}:${h}`;
                        }"""
                    )
                    assert connected_clip_sig != bare_clip_sig, (connected_clip_sig, bare_clip_sig)

                    with page.expect_download(timeout=15000) as dl_conn_pose:
                        page.locator('#export-pose-json').click()
                    conn_pose_path = root / ('conn-' + dl_conn_pose.value.suggested_filename)
                    dl_conn_pose.value.save_as(str(conn_pose_path))
                    conn_pose_obj = json.loads(conn_pose_path.read_text(encoding='utf-8'))
                    assert conn_pose_obj['animationPreset']['connectedToy']['toyId'] == connected_toy_val

                    page.locator('#connected-toy-clear').click()
                    page.wait_for_function(
                        "() => document.getElementById('connected-toy-select').value === '' && !document.getElementById('download').disabled",
                        timeout=30000,
                    )
                    page.locator('#import-pose-json').set_input_files(str(conn_pose_path))
                    page.wait_for_function(
                        "(expected) => document.getElementById('connected-toy-select').value === expected && !document.getElementById('download').disabled",
                        arg=connected_toy_val,
                        timeout=30000,
                    )
                    page.locator('#connected-toy-clear').click()
                    page.locator('input[name="clipMode"][value="preset"]').check()
                    page.wait_for_function("() => !document.getElementById('download').disabled", timeout=30000)

                    page.locator('#catalog-kind').select_option('toy')
                    page.wait_for_function(
                        "() => !document.getElementById('catalog-item').disabled && document.getElementById('catalog-item').options.length > 5",
                        timeout=30000,
                    )
                    page.locator('#add-catalog').click()
                    expected_tabs += 1
                    page.wait_for_function(
                        """(n) => {
                            const tabs = [...document.querySelectorAll('#pet-list .pet-tab-name')];
                            return tabs.length === n &&
                                tabs.every(el => !el.textContent.endsWith('…') && !el.textContent.includes('(!)')) &&
                                !document.getElementById('download').disabled;
                        }""",
                        arg=expected_tabs,
                        timeout=30000,
                    )
                    assert page.locator('#hex').is_visible()
                    assert page.locator('#item-palette').is_visible()
                    assert page.locator('#hex-breed-row').is_hidden()
                    assert page.locator('#hex-palette-row').is_hidden()
                    assert page.locator('#hex-palette-select-row').is_hidden()
                    assert page.locator('#hex-textures-row').is_hidden()
                    assert page.locator('#clothes').is_hidden()
                    assert page.locator('#connected-toy-panel').is_hidden()

                    if page.locator('#catalog-item option[value="rez3d:DIRT"]').count() > 0:
                        page.locator('#catalog-item').select_option('rez3d:DIRT')
                        page.locator('#add-catalog').click()
                        expected_tabs += 1
                        page.wait_for_function(
                            """(n) => {
                                const tabs = [...document.querySelectorAll('#pet-list .pet-tab-name')];
                                return tabs.length === n &&
                                    tabs.every(el => !el.textContent.endsWith('…') && !el.textContent.includes('(!)')) &&
                                    !document.getElementById('download').disabled;
                            }""",
                            arg=expected_tabs,
                            timeout=30000,
                        )
                        assert page.locator('#clothes').is_hidden()
                        assert page.locator('#connected-toy-panel').is_hidden()

                    if oddballz_bundle is not None:
                        page.locator('#catalog-game').select_option('oddballz')
                        page.locator('#catalog-kind').select_option('character')
                        page.wait_for_function(
                            "() => !document.getElementById('catalog-item').disabled && document.getElementById('catalog-item').options.length >= 7",
                            timeout=30000,
                        )
                        page.locator('#add-catalog').click()
                        expected_tabs += 1
                        page.wait_for_function(
                            "(n) => document.querySelectorAll('#pet-list li').length === n && !document.getElementById('download').disabled",
                            arg=expected_tabs,
                            timeout=30000,
                        )
                        assert page.locator('#item-palette').is_hidden()
                        assert page.locator('#clothes').is_hidden()
                        assert page.locator('#paired-mode-label').is_hidden()
                        assert page.locator('#pet-scale-label').inner_text() == 'Creature size'
                        assert page.locator('#hex').is_visible()
                        assert page.locator('#hex-breed-row').is_hidden()
                        assert page.locator('#hex-palette-row').is_visible()
                        assert page.locator('#hex-palette-select-row').is_visible()
                        assert page.locator('#hex-textures-row').is_visible()

                        page.locator('#catalog-kind').select_option('toy')
                        page.wait_for_function(
                            "() => !document.getElementById('catalog-item').disabled && document.getElementById('catalog-item').options.length >= 3",
                            timeout=30000,
                        )
                        page.locator('#add-catalog').click()
                        expected_tabs += 1
                        page.wait_for_function(
                            "(n) => document.querySelectorAll('#pet-list li').length === n && !document.getElementById('download').disabled",
                            arg=expected_tabs,
                            timeout=30000,
                        )
                        assert page.locator('#item-palette').is_visible()

                        page.locator('#background').select_option('playscene')
                        page.locator('#playscene').select_option('oddballz:PLAIN')
                        page.wait_for_function(
                            "() => document.getElementById('canvas').width >= 375 && !document.getElementById('download').disabled && document.getElementById('bg-status').textContent === ''",
                            timeout=30000,
                        )

                    if babyz_bundle is not None:
                        page.locator('#catalog-game').select_option('babyz')
                        page.locator('#catalog-kind').select_option('character')
                        page.wait_for_function(
                            "() => !document.getElementById('catalog-item').disabled && document.getElementById('catalog-item').options.length >= 16",
                            timeout=30000,
                        )
                        page.locator('#add-catalog').click()
                        expected_tabs += 1
                        page.wait_for_function(
                            "(n) => document.querySelectorAll('#pet-list li').length === n && !document.getElementById('download').disabled",
                            arg=expected_tabs,
                            timeout=45000,
                        )
                        assert page.locator('#clothes').is_visible()
                        assert page.locator('#body-paint').is_visible()
                        assert page.locator('#body-paint-scope').inner_text() == 'Default colors'
                        assert page.locator('#paired-mode-label').is_hidden()
                        assert page.locator('#pet-scale-label').inner_text() == 'Baby size'
                        assert page.locator('#item-palette').is_hidden()
                        assert page.locator('#hex').is_visible()
                        assert page.locator('#hex-breed-row').is_hidden()
                        assert page.locator('#hex-palette-row').is_visible()
                        assert page.locator('#hex-palette-select-row').is_visible()
                        assert page.locator('#hex-textures-row').is_visible()

                        # Open unified Clothes drawer on Babyz and wear a hat and a onesie simultaneously.
                        page.locator('#clothes summary').click()
                        page.wait_for_function(
                            "() => document.querySelectorAll('#cloth-list .cloth-item').length >= 120 && !document.getElementById('cloth-cat-onesies').hidden",
                            timeout=30000,
                        )
                        page.locator('#cloth-category').select_option('hats')
                        page.wait_for_function(
                            "() => document.querySelectorAll('#cloth-list .cloth-item').length >= 5",
                            timeout=10000,
                        )
                        page.locator('#cloth-list .cloth-item').first.click()
                        page.wait_for_function(
                            "() => document.querySelectorAll('#worn-clothes .worn-chip').length === 1 && !document.getElementById('download').disabled",
                            timeout=45000,
                        )
                        page.locator('#cloth-category').select_option('onesies')
                        page.wait_for_function(
                            "() => document.querySelectorAll('#cloth-list .cloth-item').length >= 5",
                            timeout=10000,
                        )
                        page.locator('#cloth-list .cloth-item').first.click()
                        page.wait_for_function(
                            "() => document.querySelectorAll('#worn-clothes .worn-chip').length === 2 && document.getElementById('clothes-scope').textContent === '2 worn' && !document.getElementById('download').disabled",
                            timeout=45000,
                        )

                        # Verify Babyz Body paint recolors body parts cleanly.
                        page.locator('#body-paint summary').click()
                        page.locator('#paint-all-select').select_option('14')
                        page.wait_for_function(
                            "() => document.getElementById('body-paint-scope').textContent === 'All parts painted' && !document.getElementById('download').disabled",
                            timeout=45000,
                        )

                        # Verify All clips lists all 422 Babyz animation clips.
                        page.locator('input[name="clipMode"][value="all"]').check()
                        page.wait_for_function(
                            "() => document.getElementById('clip-list').options.length === 422 && !document.getElementById('download').disabled",
                            timeout=30000,
                        )

                        page.locator('#background').select_option('playscene')
                        page.locator('#playscene').select_option('babyz:playroom')
                        page.wait_for_function(
                            "() => document.getElementById('canvas').width === 1024 && document.getElementById('canvas').height === 768 && !document.getElementById('download').disabled && document.getElementById('bg-status').textContent === ''",
                            timeout=45000,
                        )

                    # Export the mixed-canvas scene as PNG.
                    mixed_w = page.evaluate("() => document.getElementById('canvas').width")
                    mixed_h = page.evaluate("() => document.getElementById('canvas').height")
                    page.locator('input[name="format"][value="png"]').check()
                    with page.expect_download(timeout=30000) as dl_mixed:
                        page.locator('#download').click()
                    mixed_dl = dl_mixed.value
                    mixed_path = root / ('mixed-' + mixed_dl.suggested_filename)
                    mixed_dl.save_as(str(mixed_path))
                    assert read_png_dimensions(mixed_path.read_bytes()) == (mixed_w, mixed_h)

                    # Verify last-used GIF speed selection persists across reloads, and falls back to Petz 4 when cleared.
                    page.locator('input[name="engineSpeed"][value="5"]').check()
                    page.reload(wait_until='networkidle')
                    assert page.locator('input[name="engineSpeed"][value="5"]').is_checked()
                    assert page.locator('#speed-preset').input_value() == '5'
                    assert page.locator('#delay-value').inner_text() == '20 fps (50 ms)'

                    page.locator('#delay').fill('8')
                    page.locator('#delay').dispatch_event('input')
                    assert page.locator('#speed-preset').input_value() == 'custom'
                    assert page.locator('#delay-value').inner_text() == '12.5 fps (80 ms)'
                    page.reload(wait_until='networkidle')
                    assert not page.locator('input[name="engineSpeed"][value="4"]').is_checked()
                    assert not page.locator('input[name="engineSpeed"][value="5"]').is_checked()
                    assert page.locator('#delay').input_value() == '8'
                    assert page.locator('#speed-preset').input_value() == 'custom'
                    assert page.locator('#delay-value').inner_text() == '12.5 fps (80 ms)'

                    page.locator('#speed-preset').select_option('petz4')
                    page.reload(wait_until='networkidle')
                    assert page.locator('input[name="engineSpeed"][value="4"]').is_checked()
                    assert page.locator('#speed-preset').input_value() == 'petz4'
                    assert page.locator('#delay-value').inner_text() == '18.2 fps (54.9 ms)'

                    page.evaluate("() => localStorage.removeItem('reframed.image-maker.timing')")
                    page.reload(wait_until='networkidle')
                    assert page.locator('input[name="engineSpeed"][value="4"]').is_checked()
                    assert page.locator('#speed-preset').input_value() == 'petz4'
                    assert page.locator('#delay-value').inner_text() == '18.2 fps (54.9 ms)'

                    assert not errors, errors
                    print(
                        f'OK: verified GIF ({width}x{height}, {frames}f), PNG, JXL ({len(jxl_bytes)}B), '
                        f'2-pet drag ({before_x},{before_y} -> {after_x},{after_y}), '
                        f'and {expected_tabs}-item mixed canvas ({mixed_w}x{mixed_h})'
                    )
                finally:
                    browser.close()
        finally:
            server.shutdown()
            server.server_close()
            thread.join(5)


if __name__ == '__main__':
    out = Path(sys.argv[2]) if len(sys.argv) == 3 and sys.argv[1] == '--out' else None
    run_check(out)
