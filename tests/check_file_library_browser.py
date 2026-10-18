"""Opt-in isolated Edge checks for local-only browser file storage; requires a running server."""

import argparse
import hashlib
import io
import json
import shutil
import zipfile
from pathlib import Path
from urllib.parse import urlsplit
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright

PROJECT = Path(__file__).resolve().parents[1]
PROTOTYPE_KEY = "petz-online.prototype.v1"
ORIGINAL_KEY = "petz-online.original-copy.v1"
PROBE = """
globalThis.libraryProbe = {
  time: 0, callbacks: [], db: null, failOpen: false, failRead: false,
  abortWrite: false, aborted: 0, failClose: false, holdRead: false, failReadAfterWrite: false,
  step(delta = 20) {
    this.time += delta;
    for (const callback of this.callbacks.splice(0)) callback(this.time);
  }
};
window.requestAnimationFrame = callback => {
  libraryProbe.callbacks.push(callback);
  return libraryProbe.callbacks.length;
};
const open = indexedDB.open.bind(indexedDB);
indexedDB.open = (...args) => {
  if (args[0] === 'petz-online.file-library.v1' && libraryProbe.failOpen)
    throw new DOMException('Injected storage unavailable', 'SecurityError');
  const request = open(...args);
  request.addEventListener('success', () => {
    if (args[0] === 'petz-online.file-library.v1') libraryProbe.db = request.result;
  });
  return request;
};
const transaction = IDBDatabase.prototype.transaction;
IDBDatabase.prototype.transaction = function(...args) {
  if (this.name === 'petz-online.file-library.v1' && libraryProbe.failRead &&
      (!args[1] || args[1] === 'readonly')) {
    libraryProbe.failRead = false;
    throw Error('Injected list read failure');
  }
  return transaction.apply(this, args);
};
for (const method of ['add', 'put', 'delete']) {
  const original = IDBObjectStore.prototype[method];
  IDBObjectStore.prototype[method] = function(...args) {
    const request = original.apply(this, args);
    if (this.transaction.db.name === 'petz-online.file-library.v1' && libraryProbe.failReadAfterWrite) {
      libraryProbe.failReadAfterWrite = false;
      request.addEventListener('success', () => { libraryProbe.failRead = true; });
    }
    if (this.transaction.db.name === 'petz-online.file-library.v1' && libraryProbe.abortWrite) {
      libraryProbe.abortWrite = false;
      request.addEventListener('success', () => {
        libraryProbe.aborted++;
        this.transaction.abort();
      });
    }
    return request;
  };
}
const close = IDBDatabase.prototype.close;
IDBDatabase.prototype.close = function() {
  const result = close.call(this);
  if (this.name === 'petz-online.file-library.v1' && libraryProbe.failClose) {
    libraryProbe.failClose = false;
    throw Error('Injected close failure');
  }
  return result;
};
const arrayBuffer = Blob.prototype.arrayBuffer;
Blob.prototype.arrayBuffer = async function() {
  if (libraryProbe.holdRead) {
    libraryProbe.holdRead = false;
    await new Promise(resolve => { libraryProbe.releaseRead = resolve; });
  }
  return arrayBuffer.call(this);
};
"""

AUDIO_PROBE = """
const OriginalAudioContext = AudioContext;
globalThis.libraryAudio = {context: null, starts: 0, stops: 0};
globalThis.AudioContext = class extends OriginalAudioContext {
  constructor(...args) { super(...args); libraryAudio.context = this; }
  createBufferSource() {
    const source = super.createBufferSource();
    const start = source.start, stop = source.stop, connect = source.connect;
    const gain = this.createGain();
    gain.gain.value = 0;
    gain.connect(this.destination);
    source.connect = () => connect.call(source, gain);
    source.start = (...args) => {
      libraryAudio.starts++;
      source.playbackRate.value = .01;
      return start.apply(source, args);
    };
    source.stop = (...args) => { libraryAudio.stops++; return stop.apply(source, args); };
    return source;
  }
};
"""


def advance(page, count=25, milliseconds=1000):
    page.evaluate("""({count, milliseconds}) => {
      for (let i = 0; i < count; i++) libraryProbe.step(milliseconds);
    }""", {"count": count, "milliseconds": milliseconds})


def slots(page):
    # Escape in-page before Playwright's UTF-8 transport replaces lone surrogates.
    return json.loads(page.evaluate("""keys => JSON.stringify(keys.map(key => localStorage.getItem(key)))""",
                                    [PROTOTYPE_KEY, ORIGINAL_KEY]))


def open_library(page):
    page.locator("#local-files").click()
    expect(page.locator("#file-library-dialog")).to_be_visible()
    expect(page.locator("#file-library-dialog")).to_have_attribute("aria-busy", "false")
    expect(page.locator("#file-library-import")).to_be_enabled(timeout=20000)
    expect(page.locator("#file-library-close")).to_be_focused()


def close_library(page):
    page.locator("#file-library-close").click()
    expect(page.locator("#file-library-dialog")).to_be_hidden()
    expect(page.locator("#local-files")).to_be_focused()


def row(page, source):
    digest = hashlib.sha256(source).hexdigest()
    return page.locator(f'#file-library-list [data-file-id="{digest}"]')


def store(page, source, name):
    page.locator("#file-library-file").set_input_files(
        {"name": name, "mimeType": "application/octet-stream", "buffer": source})
    page.locator("#file-library-import").click()
    expect(page.locator("#file-library-dialog")).to_have_attribute("aria-busy", "false")


def export_backup(page):
    with page.expect_download() as received:
        page.locator("#file-library-export").click()
    download = received.value
    assert download.suggested_filename == "petz-file-library.zip"
    source = Path(download.path()).read_bytes()
    download.delete()
    expect(page.locator("#file-library-status")).to_contain_text("Library ZIP download prepared")
    expect(page.locator("#file-library-dialog")).to_have_attribute("aria-busy", "false")
    return source


def choose_backup(page, source):
    page.locator("#file-library-restore-file").set_input_files(
        {"name": "library-backup.zip", "mimeType": "application/zip", "buffer": source})


def restore_backup(page, source):
    choose_backup(page, source)
    page.locator("#file-library-restore").click()
    expect(page.locator("#file-library-dialog")).to_have_attribute("aria-busy", "false")


def library_metadata(page):
    return page.evaluate("""() => new Promise((resolve, reject) => {
      const tx = libraryProbe.db.transaction('files');
      const request = tx.objectStore('files').getAll();
      tx.oncomplete = () => resolve(request.result.map(({id, name, kind, size, importedAt}) =>
        ({id, name, kind, size, importedAt})).sort((a, b) => a.id.localeCompare(b.id)));
      tx.onabort = () => reject(tx.error);
    })""")


def assert_local_requests(requests, origin):
    for request in requests:
        target = urlsplit(request.url)
        if target.scheme == "blob":
            continue
        assert request.method == "GET", (request.method, request.url)
        assert (target.scheme, target.netloc) == origin, request.url
        assert "/api/custom" not in target.path and "/api/individual" not in target.path, request.url


def assert_contained(page):
    assert page.evaluate("""() => {
      const room = document.querySelector('.playroom').getBoundingClientRect();
      const dialog = document.getElementById('file-library-dialog').getBoundingClientRect();
      const inside = [...document.querySelectorAll('#file-library-dialog button, #file-library-dialog input')]
        .filter(element => element.getClientRects().length)
        .every(element => {
          const rect = element.getBoundingClientRect();
          return rect.left >= dialog.left && rect.right <= dialog.right;
        });
      return inside && dialog.left >= room.left && dialog.right <= room.right &&
        dialog.top >= room.top && dialog.bottom <= room.bottom &&
        document.documentElement.scrollWidth <= innerWidth;
    }"""), "File library overflowed its playroom or viewport"


def check_workflow(browser, root, width, fixtures):
    context = browser.new_context(viewport={"width": width, "height": 1000}, accept_downloads=True)
    context.add_init_script(PROBE)
    page = context.new_page()
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(request))
    page.goto(root)
    expect(page.locator("#local-files")).to_be_enabled(timeout=20000)
    page.evaluate("(key) => localStorage.setItem(key, 'untouched-original-slot')", ORIGINAL_KEY)
    advance(page, 1, 0)
    baseline = slots(page)
    canvas = page.locator("#world")
    pixels = canvas.evaluate("canvas => canvas.toDataURL()")
    open_library(page)
    expect(page.locator("#file-library-empty")).to_be_visible()
    expect(page.locator("#file-library-description")).to_contain_text("not your currently playable pet")
    expect(page.locator("#file-library-backup-description")).to_contain_text("active pet or legacy gameplay saves")
    expect(page.locator("#file-library-storage-refresh")).to_be_enabled()
    expect(page.locator("#file-library-storage-estimate")).to_contain_text("Approximate site storage:")
    persisted = page.evaluate("() => navigator.storage.persisted()")
    expect(page.locator("#file-library-storage-persistence")).to_contain_text(
        "Persistent storage is enabled" if persisted else "best-effort")
    assert_contained(page)
    assert page.locator("aside").evaluate("element => element.inert")
    assert page.locator(".topbar").evaluate("element => element.inert")
    page.locator("#file-library-close").press("Shift+Tab")
    expect(page.locator("#file-library-restore")).to_be_focused()
    page.keyboard.press("Tab")
    expect(page.locator("#file-library-close")).to_be_focused()
    page.evaluate("() => document.getElementById('world').focus()")
    assert page.evaluate("() => document.getElementById('file-library-dialog').contains(document.activeElement)")
    page.evaluate("""() => {
      document.getElementById('feed').click();
      document.getElementById('carry').click();
      document.getElementById('world').dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight'}));
      document.getElementById('adopt-form').dispatchEvent(new Event('submit', {cancelable: true}));
    }""")
    advance(page)
    assert slots(page) == baseline
    assert canvas.evaluate("canvas => canvas.toDataURL()") == pixels, "Underlying animation did not freeze"
    expect(page.locator("#replacement-dialog")).to_be_hidden()

    requests.clear()
    for name, source in fixtures:
        store(page, source, name)
        expect(page.locator("#file-library-error")).to_be_hidden()
        expect(row(page, source)).to_contain_text(name)
        with page.expect_download() as received:
            row(page, source).locator("[data-library-download]").click()
        download = received.value
        assert download.suggested_filename == name
        assert Path(download.path()).read_bytes() == source, f"{name}: download bytes changed"
        download.delete()
        assert_contained(page)
        assert slots(page) == baseline, "Import or download touched a playable slot"
    expect(page.locator("#file-library-list li")).to_have_count(len(fixtures))
    source = fixtures[0][1]
    store(page, source, "renamed-copy.pet")
    expect(page.locator("#file-library-status")).to_contain_text("No duplicate copy was added")
    expect(page.locator("#file-library-list li")).to_have_count(len(fixtures))
    expect(row(page, source)).to_contain_text(fixtures[0][0])
    network_requests = [request for request in requests if not request.url.startswith("blob:")]
    assert not network_requests, [(request.method, request.url) for request in network_requests]

    store(page, b"not a pet file", "invalid.pet")
    expect(page.locator("#file-library-error")).to_be_visible()
    expect(page.locator("#file-library-list li")).to_have_count(len(fixtures))
    remove = row(page, source).locator("[data-library-remove]")
    remove.click()
    expect(page.locator("#file-library-remove-message")).to_contain_text("original disk file")
    expect(page.locator("#file-library-remove-cancel")).to_be_focused()
    page.keyboard.press("Escape")
    expect(remove).to_be_focused()
    expect(page.locator("#file-library-confirmation")).to_be_hidden()
    expect(row(page, source)).to_be_visible()
    remove.click()
    page.locator("#file-library-remove-confirm").click()
    expect(row(page, source)).to_have_count(0)
    expect(page.locator("#file-library-status")).to_contain_text("Original disk files are unaffected")
    long_name = "long-local-file-name-" * 8 + ".pet"
    store(page, source, long_name)
    expect(row(page, source)).to_contain_text(long_name)
    assert_contained(page)
    row(page, source).locator("[data-library-remove]").click()
    page.locator("#file-library-remove-confirm").click()
    expect(row(page, source)).to_have_count(0)
    assert slots(page) == baseline
    close_library(page)
    assert not page.locator("aside").evaluate("element => element.inert")

    page.locator("#game-pause").click()
    expect(page.locator("#game-pause")).to_have_text("Resume")
    open_library(page)
    expect(page.locator("#file-library-list li")).to_have_count(len(fixtures) - 1)
    page.keyboard.press("Escape")
    expect(page.locator("#file-library-dialog")).to_be_hidden()
    expect(page.locator("#local-files")).to_be_focused()
    expect(page.locator("#game-pause")).to_have_text("Resume")
    assert slots(page) == baseline
    page.locator("#game-pause").click()
    page.reload()
    expect(page.locator("#local-files")).to_be_enabled(timeout=20000)
    open_library(page)
    expect(row(page, fixtures[1][1])).to_be_visible()
    expect(row(page, source)).to_have_count(0)
    expect(page.locator("#file-library-list li")).to_have_count(len(fixtures) - 1)
    close_library(page)
    assert slots(page) == baseline

    page.locator("#name").fill("Do not replace")
    page.locator("#adopt").click()
    expect(page.locator("#replacement-dialog")).to_be_visible()
    page.locator("#local-files").dispatch_event("click")
    expect(page.locator("#file-library-dialog")).to_be_hidden()
    page.keyboard.press("Escape")
    expect(page.locator("#adopt")).to_be_focused()
    assert slots(page) == baseline
    open_library(page)
    page.locator("#file-library-close").press("Shift+Tab")
    assert page.evaluate("() => document.getElementById('file-library-dialog').contains(document.activeElement)")
    assert_contained(page)
    close_library(page)
    assert_local_requests(requests, (urlsplit(root).scheme, urlsplit(root).netloc))
    assert not errors, errors
    context.close()
    print(f"PASS {width}px: storage/download/duplicate/delete/reload, containment, keyboard, frozen game and slots")


def check_backups(browser, root, fixtures):
    contexts, errors, requests = [], [], []

    def new_library(width):
        context = browser.new_context(viewport={"width": width, "height": 1000}, accept_downloads=True)
        contexts.append(context)
        context.add_init_script(PROBE)
        page = context.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("request", lambda request: requests.append(request))
        page.goto(root)
        expect(page.locator("#local-files")).to_be_enabled(timeout=20000)
        page.evaluate("(key) => localStorage.setItem(key, 'untouched-legacy-slot')", ORIGINAL_KEY)
        advance(page, 1, 0)
        baseline = slots(page)
        pixels = page.locator("#world").evaluate("canvas => canvas.toDataURL()")
        open_library(page)
        return page, baseline, pixels

    try:
        source, source_slots, source_pixels = new_library(1280)
        archived = [fixtures[index] for index in (0, 2, 3)]
        for name, content in archived:
            store(source, content, name)
        metadata = library_metadata(source)
        requests.clear()
        backup = export_backup(source)
        assert not [request.url for request in requests if not request.url.startswith("blob:")]
        with zipfile.ZipFile(io.BytesIO(backup)) as archive:
            manifest = json.loads(archive.read("manifest.json"))
            assert manifest == {"format": "petz-file-library", "version": 1, "files": metadata}
            expected_paths = {"manifest.json"} | {f"files/{entry['id']}" for entry in metadata}
            assert set(archive.namelist()) == expected_paths, "Backup included data outside the library"
            for _, content in archived:
                assert archive.read(f"files/{hashlib.sha256(content).hexdigest()}") == content
            corrupt = io.BytesIO()
            damaged_path = f"files/{metadata[-1]['id']}"
            with zipfile.ZipFile(corrupt, "w", compression=zipfile.ZIP_DEFLATED) as damaged:
                for path in archive.namelist():
                    content = archive.read(path)
                    if path == damaged_path:
                        content = content[:-1] + bytes([content[-1] ^ 1])
                    damaged.writestr(path, content)
        advance(source)
        assert slots(source) == source_slots
        assert source.locator("#world").evaluate("canvas => canvas.toDataURL()") == source_pixels
        assert_contained(source)
        close_library(source)

        clean, clean_slots, clean_pixels = new_library(320)
        expect(clean.locator("#file-library-empty")).to_be_visible()
        restore_backup(clean, backup)
        expect(clean.locator("#file-library-status")).to_contain_text("3 added, 0 already stored (3 backup files)")
        expect(clean.locator("#file-library-confirmation")).to_be_hidden()
        expect(clean.locator("#replacement-dialog")).to_be_hidden()
        assert library_metadata(clean) == metadata, "Clean restore changed library metadata"
        for name, content in archived:
            with clean.expect_download() as received:
                row(clean, content).locator("[data-library-download]").click()
            download = received.value
            assert download.suggested_filename == name
            assert Path(download.path()).read_bytes() == content, "Restored bytes differ"
            download.delete()
        advance(clean)
        assert clean.locator("#world").evaluate("canvas => canvas.toDataURL()") == clean_pixels
        assert slots(clean) == clean_slots
        assert_contained(clean)
        close_library(clean)
        clean.reload()
        expect(clean.locator("#local-files")).to_be_enabled(timeout=20000)
        open_library(clean)
        assert library_metadata(clean) == metadata, "Restore was not persistent"
        close_library(clean)

        merge, merge_slots, merge_pixels = new_library(375)
        store(merge, fixtures[2][1], "kept-existing-name.cat")
        store(merge, fixtures[1][1], archived[0][0])
        before = library_metadata(merge)
        before_list = merge.locator("#file-library-list").inner_text()
        for invalid in (b"not a ZIP", corrupt.getvalue()):
            restore_backup(merge, invalid)
            expect(merge.locator("#file-library-error")).to_be_visible()
            assert merge.locator("#file-library-error").inner_text()
            assert library_metadata(merge) == before
            assert merge.locator("#file-library-list").inner_text() == before_list
            expect(merge.locator("#file-library-status")).to_be_empty()

        merge.evaluate("() => { libraryProbe.abortWrite = true; }")
        restore_backup(merge, backup)
        expect(merge.locator("#file-library-error")).to_be_visible()
        assert merge.evaluate("() => libraryProbe.aborted") == 1
        assert library_metadata(merge) == before, "Aborted restore partially committed"
        assert merge.locator("#file-library-list").inner_text() == before_list

        for interrupt in ("close", "versionchange"):
            merge.evaluate("() => { libraryProbe.holdRead = true; }")
            choose_backup(merge, backup)
            merge.locator("#file-library-restore").click()
            merge.wait_for_function("() => Boolean(libraryProbe.releaseRead)")
            expect(merge.locator("#file-library-dialog")).to_have_attribute("aria-busy", "true")
            expect(merge.locator("#file-library-status")).to_have_text("Restoring library ZIP...")
            for selector in ("#file-library-export", "#file-library-restore", "#file-library-refresh",
                             "#file-library-file", "#file-library-restore-file"):
                expect(merge.locator(selector)).to_be_disabled()
            expect(merge.locator("#file-library-close")).to_be_enabled()
            if interrupt == "close":
                merge.keyboard.press("Escape")
                expect(merge.locator("#file-library-dialog")).to_be_hidden()
                expect(merge.locator("#local-files")).to_be_focused()
                open_library(merge)
            else:
                merge.evaluate("""() => libraryProbe.db.dispatchEvent(
                  new IDBVersionChangeEvent('versionchange', {oldVersion: 1, newVersion: 2}))""")
            merge.evaluate("() => { libraryProbe.releaseRead(); delete libraryProbe.releaseRead; }")
            if interrupt == "versionchange":
                expect(merge.locator("#file-library-error")).to_contain_text("version changed")
                close_library(merge)
                open_library(merge)
            merge.locator("#file-library-refresh").click()
            expect(merge.locator("#file-library-status")).to_have_text("Browser file list refreshed.")
            assert library_metadata(merge) == before
            expect(merge.locator("#file-library-error")).to_be_hidden()

        merge.evaluate("() => { libraryProbe.failReadAfterWrite = true; }")
        restore_backup(merge, backup)
        expect(merge.locator("#file-library-error")).to_contain_text("2 added, 1 already stored (3 backup files)")
        expect(merge.locator("#file-library-error")).to_contain_text("List refresh failed")
        assert merge.locator("#file-library-list").inner_text() == before_list
        merge.locator("#file-library-refresh").click()
        expect(merge.locator("#file-library-error")).to_be_hidden()
        expect(merge.locator("#file-library-list li")).to_have_count(4)
        expected = sorted(before + [entry for entry in metadata if entry["id"] not in
                                   {existing["id"] for existing in before}], key=lambda entry: entry["id"])
        assert library_metadata(merge) == expected, "Merge replaced existing metadata or same-name variant"
        restore_backup(merge, backup)
        expect(merge.locator("#file-library-status")).to_contain_text("0 added, 3 already stored (3 backup files)")
        assert library_metadata(merge) == expected
        expect(row(merge, fixtures[2][1])).to_contain_text("kept-existing-name.cat")
        expect(row(merge, fixtures[0][1])).to_contain_text(archived[0][0])
        expect(row(merge, fixtures[1][1])).to_contain_text(archived[0][0])
        merge.evaluate("() => { libraryProbe.failRead = true; }")
        merge.locator("#file-library-export").click()
        expect(merge.locator("#file-library-error")).to_contain_text("Injected list read failure")
        assert library_metadata(merge) == expected
        export_backup(merge)
        expect(merge.locator("#file-library-error")).to_be_hidden()
        advance(merge)
        assert merge.locator("#world").evaluate("canvas => canvas.toDataURL()") == merge_pixels
        assert slots(merge) == merge_slots
        assert_contained(merge)
        close_library(merge)
        assert_local_requests(requests, (urlsplit(root).scheme, urlsplit(root).netloc))
        assert not errors, errors
    finally:
        for context in contexts:
            context.close()
    print("PASS: standard ZIP/clean restore bytes+metadata/merge/corruption/abort/close/versionchange/error recovery")


def check_failures(browser, root, fixtures):
    context = browser.new_context()
    context.add_init_script(PROBE)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(root)
    expect(page.locator("#local-files")).to_be_enabled(timeout=20000)
    page.evaluate("() => { libraryProbe.failOpen = true; }")
    page.locator("#local-files").click()
    expect(page.locator("#file-library-error")).to_contain_text("Injected storage unavailable")
    expect(page.locator("#file-library-file")).to_be_disabled()
    page.evaluate("() => { libraryProbe.failOpen = false; }")
    page.locator("#file-library-refresh").click()
    expect(page.locator("#file-library-import")).to_be_enabled()
    expect(page.locator("#file-library-empty")).to_be_visible()
    name, source = fixtures[0]
    store(page, source, name)
    expect(row(page, source)).to_be_visible()
    baseline = slots(page)

    page.evaluate("() => { libraryProbe.abortWrite = true; }")
    store(page, fixtures[1][1], fixtures[1][0])
    expect(page.locator("#file-library-error")).to_be_visible()
    expect(page.locator("#file-library-list li")).to_have_count(1)
    assert page.evaluate("() => libraryProbe.aborted") == 1
    page.locator("#file-library-refresh").click()
    expect(page.locator("#file-library-status")).to_have_text("Browser file list refreshed.")
    expect(page.locator("#file-library-list li")).to_have_count(1)

    row(page, source).locator("[data-library-remove]").click()
    page.evaluate("() => { libraryProbe.abortWrite = true; }")
    page.locator("#file-library-remove-confirm").click()
    expect(page.locator("#file-library-error")).to_be_visible()
    expect(row(page, source)).to_be_visible()
    assert page.evaluate("() => libraryProbe.aborted") == 2
    close_library(page)
    open_library(page)
    expect(row(page, source)).to_be_visible()

    page.evaluate("() => { libraryProbe.failRead = true; }")
    page.locator("#file-library-refresh").click()
    expect(page.locator("#file-library-error")).to_contain_text("Injected list read failure")
    expect(row(page, source)).to_be_visible()
    page.locator("#file-library-refresh").click()
    expect(page.locator("#file-library-error")).to_be_hidden()

    page.evaluate("() => { libraryProbe.failRead = true; }")
    store(page, fixtures[1][1], fixtures[1][0])
    expect(page.locator("#file-library-error")).to_contain_text(f"Stored {fixtures[1][0]}")
    expect(page.locator("#file-library-error")).to_contain_text("List refresh failed")
    expect(page.locator("#file-library-list li")).to_have_count(1)
    page.locator("#file-library-refresh").click()
    expect(page.locator("#file-library-list li")).to_have_count(2)
    row(page, fixtures[1][1]).locator("[data-library-remove]").click()
    page.locator("#file-library-remove-confirm").click()
    expect(page.locator("#file-library-list li")).to_have_count(1)

    page.evaluate("""() => libraryProbe.db.dispatchEvent(
      new IDBVersionChangeEvent('versionchange', {oldVersion: 1, newVersion: 2}))""")
    row(page, source).locator("[data-library-download]").click()
    expect(page.locator("#file-library-error")).to_be_visible()
    expect(row(page, source)).to_be_visible()
    close_library(page)
    open_library(page)
    expect(row(page, source)).to_be_visible()

    page.evaluate("() => { libraryProbe.holdRead = true; }")
    page.locator("#file-library-file").set_input_files(
        {"name": fixtures[1][0], "mimeType": "application/octet-stream", "buffer": fixtures[1][1]})
    page.locator("#file-library-import").click()
    page.wait_for_function("() => Boolean(libraryProbe.releaseRead)")
    expect(page.locator("#file-library-import")).to_be_disabled()
    close_library(page)
    open_library(page)
    page.evaluate("() => libraryProbe.releaseRead()")
    page.locator("#file-library-refresh").click()
    expect(page.locator("#file-library-status")).to_have_text("Browser file list refreshed.")
    expect(page.locator("#file-library-list li")).to_have_count(1)
    expect(page.locator("#file-library-error")).to_be_hidden()
    page.evaluate("() => { libraryProbe.failClose = true; }")
    close_library(page)
    expect(page.locator("#error")).to_contain_text("Injected close failure")
    open_library(page)
    expect(row(page, source)).to_be_visible()
    close_library(page)
    assert slots(page) == baseline
    assert not errors, errors
    context.close()
    print("PASS: open/read/transaction-abort/download/versionchange/close errors and late-operation isolation")


def export_legacy_recovery(page, kind, slot):
    with page.expect_download() as received:
        page.locator(f"#file-library-legacy-{kind}").click()
    download = received.value
    expected_name = "original-copy" if kind == "original" else "prototype"
    assert download.suggested_filename == f"petz-{expected_name}-recovery.json"
    text = Path(download.path()).read_bytes().decode("utf-8")
    download.delete()
    envelope = json.loads(text)
    assert set(envelope) == {"format", "version", "slot", "raw"}
    assert envelope["format"] == "petz-legacy-save-recovery" and envelope["version"] == 1
    assert envelope["slot"] == slot
    assert page.evaluate("""text => {
      const recovery = JSON.parse(text);
      return recovery.raw === localStorage.getItem(recovery.slot);
    }""", text), "Recovery changed the exact stored text"
    expect(page.locator("#file-library-legacy-status")).to_contain_text("recovery download prepared")
    expect(page.locator("#file-library-legacy-error")).to_be_hidden()
    return envelope


def check_legacy_recovery(browser, root):
    context = browser.new_context(viewport={"width": 320, "height": 1000})
    context.add_init_script(PROBE)
    page = context.new_page()
    errors, requests, downloads = [], [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(request))
    page.on("download", lambda download: downloads.append(download.suggested_filename))
    page.goto(root)
    expect(page.locator("#local-files")).to_be_enabled(timeout=20000)
    page.evaluate(r"""key => localStorage.setItem(key, ' \r\n{"broken": "\ud800X\udfff\u0000" trailing')""",
                  ORIGINAL_KEY)
    baseline = slots(page)
    open_library(page)
    requests.clear()
    assert_contained(page)
    assert export_legacy_recovery(page, "original", ORIGINAL_KEY)["raw"] == baseline[1]
    prototype = export_legacy_recovery(page, "prototype", PROTOTYPE_KEY)
    assert json.loads(prototype["raw"])["version"] == 1
    assert slots(page) == baseline
    page.evaluate("key => localStorage.setItem(key, '')", PROTOTYPE_KEY)
    assert export_legacy_recovery(page, "prototype", PROTOTYPE_KEY)["raw"] == ""
    page.evaluate("key => localStorage.removeItem(key)", PROTOTYPE_KEY)
    count = len(downloads)
    page.locator("#file-library-legacy-prototype").click()
    expect(page.locator("#file-library-legacy-error")).to_contain_text("No Prototype save exists")
    assert len(downloads) == count
    assert slots(page)[0] is None

    page.evaluate("""key => {
      globalThis.legacyGetItem = Storage.prototype.getItem;
      Storage.prototype.getItem = function(name) {
        if (name === key) throw new DOMException('Injected recovery read denied', 'SecurityError');
        return legacyGetItem.call(this, name);
      };
    }""", ORIGINAL_KEY)
    page.locator("#file-library-legacy-original").click()
    expect(page.locator("#file-library-legacy-error")).to_contain_text("Injected recovery read denied")
    assert len(downloads) == count
    page.evaluate("() => { Storage.prototype.getItem = legacyGetItem; }")
    page.evaluate("""() => {
      globalThis.legacyCreateURL = URL.createObjectURL;
      URL.createObjectURL = () => { throw Error('Injected recovery download failure'); };
    }""")
    page.locator("#file-library-legacy-original").click()
    expect(page.locator("#file-library-legacy-error")).to_contain_text("Injected recovery download failure")
    assert len(downloads) == count
    page.evaluate("() => { URL.createObjectURL = legacyCreateURL; }")
    export_legacy_recovery(page, "original", ORIGINAL_KEY)
    close_library(page)

    page.evaluate("() => { libraryProbe.failOpen = true; }")
    page.locator("#local-files").click()
    expect(page.locator("#file-library-error")).to_contain_text("Injected storage unavailable")
    expect(page.locator("#file-library-import")).to_be_disabled()
    export_legacy_recovery(page, "original", ORIGINAL_KEY)
    expect(page.locator("#file-library-error")).to_contain_text("Injected storage unavailable")
    assert slots(page) == [None, baseline[1]]
    assert_contained(page)
    close_library(page)
    assert_local_requests(requests, (urlsplit(root).scheme, urlsplit(root).netloc))
    assert not errors, errors
    context.close()

    for path, endpoint in (("", "catalog"), ("/original", "catalog"), ("", "breeds/*")):
        context = browser.new_context(viewport={"width": 375, "height": 1000})
        context.add_init_script(PROBE + """
        localStorage.setItem('petz-online.original-copy.v1', '{"missingResources": true}');
        localStorage.setItem('petz-online.prototype.v1', 'invalid prototype save');
        """)
        page = context.new_page()
        errors, requests = [], []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("request", lambda request: requests.append(request))
        page.route(f"**/api/{endpoint}", lambda route: route.fulfill(
            status=503, content_type="application/json", body='{"error":"Injected startup failure"}'))
        page.goto(root + path)
        expect(page.locator("#connection")).to_have_text("Could not load local assets")
        expect(page.locator("#local-files")).to_be_enabled()
        baseline = slots(page)
        requests.clear()
        for _ in range(2):
            open_library(page)
            export_legacy_recovery(page, "original", ORIGINAL_KEY)
            export_legacy_recovery(page, "prototype", PROTOTYPE_KEY)
            assert_contained(page)
            close_library(page)
            expect(page.locator("#feed")).to_be_disabled()
            expect(page.locator("#game-pause")).to_be_disabled()
            expect(page.locator("#local-files")).to_be_enabled()
            if path:
                expect(page.locator("#original-import-submit")).to_be_disabled()
        advance(page)
        assert slots(page) == baseline
        assert_local_requests(requests, (urlsplit(root).scheme, urlsplit(root).netloc))
        assert not errors, errors
        context.close()
    print("PASS: lossless legacy recovery including malformed/empty/missing slots, read/download failures, unavailable IndexedDB/assets and retained gameplay gating")


def check_storage_info(browser, root, fixtures):
    context = browser.new_context(viewport={"width": 320, "height": 1000}, locale="en-US")
    context.add_init_script(PROBE + """
    globalThis.storageProbe = {
      usage: 2048, quota: 16777216, persisted: false, granted: false, calls: 0,
      estimateError: false, statusError: false, requestError: false, hold: false,
      api: {
        async estimate() {
          if (storageProbe.estimateError) throw Error('Injected estimate failure');
          if (storageProbe.holdEstimate) {
            storageProbe.holdEstimate = false;
            return await new Promise(resolve => { storageProbe.releaseEstimate = resolve; });
          }
          return {usage: storageProbe.usage, quota: storageProbe.quota};
        },
        async persisted() {
          if (storageProbe.statusError) throw Error('Injected status failure');
          return storageProbe.persisted;
        },
        async persist() {
          storageProbe.calls++;
          storageProbe.activated = navigator.userActivation.isActive;
          if (storageProbe.requestError) throw Error('Injected permission failure');
          if (storageProbe.hold) {
            storageProbe.hold = false;
            return await new Promise(resolve => { storageProbe.release = resolve; });
          }
          return storageProbe.granted;
        }
      }
    };
    Object.defineProperty(navigator, 'storage', {configurable: true, value: storageProbe.api});
    """)
    page = context.new_page()
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(request))
    page.goto(root)
    expect(page.locator("#local-files")).to_be_enabled(timeout=20000)
    advance(page, 1, 0)
    baseline = slots(page)
    open_library(page)
    refresh_button = page.locator("#file-library-storage-refresh")
    persist_button = page.locator("#file-library-persist")
    estimate = page.locator("#file-library-storage-estimate")
    protection = page.locator("#file-library-storage-persistence")

    def refresh():
        refresh_button.click()
        expect(refresh_button).to_be_enabled()

    expect(estimate).to_have_text("Approximate site storage: 2,048 bytes used; 16,777,216 bytes quota.")
    expect(protection).to_contain_text("best-effort")
    expect(persist_button).to_be_enabled()
    assert page.evaluate("() => storageProbe.calls") == 0, "Opening must not request persistence"
    assert_contained(page)
    requests.clear()
    source_name, source = fixtures[0]
    store(page, source, source_name)
    records = library_metadata(page)
    persist_button.click()
    expect(protection).to_contain_text("was not granted")
    expect(persist_button).to_be_enabled()
    assert page.evaluate("() => storageProbe.activated"), "Persistence must retain user activation"
    assert page.evaluate("() => storageProbe.calls") == 1
    expect(page.locator("#file-library-import")).to_be_enabled()

    page.evaluate("() => { storageProbe.granted = true; storageProbe.estimateError = true; }")
    persist_button.click()
    expect(protection).to_contain_text("Persistent storage is enabled")
    expect(estimate).to_contain_text("Injected estimate failure")
    expect(persist_button).to_be_disabled()
    page.evaluate("() => { storageProbe.persisted = true; storageProbe.estimateError = false; }")
    refresh()
    expect(protection).to_contain_text("Persistent storage is enabled")
    assert page.evaluate("() => storageProbe.calls") == 2, "Refresh must only query persistence"

    page.evaluate("() => { storageProbe.persisted = false; storageProbe.requestError = true; }")
    refresh()
    persist_button.click()
    expect(protection).to_contain_text("request failed: Injected permission failure")
    expect(persist_button).to_be_enabled()
    expect(estimate).to_contain_text("2,048 bytes used")
    page.evaluate("() => { storageProbe.requestError = false; storageProbe.statusError = true; }")
    refresh()
    expect(protection).to_contain_text("status unavailable: Injected status failure")
    expect(page.locator("#file-library-import")).to_be_enabled()

    page.evaluate("() => { storageProbe.statusError = false; storageProbe.persisted = 'yes'; }")
    refresh()
    expect(protection).to_contain_text("valid persistence result")
    page.evaluate("() => { storageProbe.persisted = false; storageProbe.granted = 'yes'; }")
    persist_button.click()
    expect(protection).to_contain_text("request failed")
    expect(protection).to_contain_text("valid persistence result")
    for value in ("undefined", "-1", "NaN", "Infinity", "'2048'"):
        page.evaluate(f"() => {{ storageProbe.usage = {value}; }}")
        refresh()
        expect(estimate).to_contain_text("did not report valid usage and quota")
    page.evaluate("() => { storageProbe.usage = 2048; storageProbe.quota = -1; }")
    refresh()
    expect(estimate).to_contain_text("did not report valid usage and quota")
    page.evaluate("() => { storageProbe.usage = 0; storageProbe.quota = 0; }")
    refresh()
    expect(estimate).to_have_text("Approximate site storage: 0 bytes used; 0 bytes quota.")
    page.evaluate("() => { storageProbe.usage = 2048; storageProbe.quota = 1024; }")
    refresh()
    expect(estimate).to_contain_text("2,048 bytes used; 1,024 bytes quota")
    expect(page.locator("#file-library-import")).to_be_enabled()

    page.evaluate("() => Object.defineProperty(navigator, 'storage', {configurable: true, value: undefined})")
    refresh()
    expect(estimate).to_contain_text("not available")
    expect(protection).to_contain_text("not available")
    expect(persist_button).to_be_disabled()
    expect(page.locator("#file-library-export")).to_be_enabled()
    page.evaluate("""() => Object.defineProperty(navigator, 'storage', {
      configurable: true, value: {estimate: storageProbe.api.estimate, persisted: storageProbe.api.persisted}
    })""")
    refresh()
    expect(protection).to_contain_text("not supported")
    expect(persist_button).to_be_disabled()
    page.evaluate("""() => Object.defineProperty(navigator, 'storage', {
      configurable: true, value: {persist: storageProbe.api.persist}
    })""")
    refresh()
    expect(protection).to_contain_text("not available")
    expect(persist_button).to_be_enabled()
    page.evaluate("() => { storageProbe.granted = false; }")
    persist_button.click()
    expect(protection).to_contain_text("was not granted")
    expect(estimate).to_contain_text("not available")

    page.evaluate("""() => {
      Object.defineProperty(navigator, 'storage', {configurable: true, value: storageProbe.api});
      storageProbe.hold = true;
    }""")
    refresh()
    persist_button.click()
    page.wait_for_function("() => Boolean(storageProbe.release)")
    expect(protection).to_have_text("Requesting persistent storage...")
    expect(refresh_button).to_be_disabled()
    expect(persist_button).to_be_disabled()
    calls = page.evaluate("() => storageProbe.calls")
    page.evaluate("() => document.getElementById('file-library-persist').dispatchEvent(new Event('click'))")
    assert page.evaluate("() => storageProbe.calls") == calls
    backup = export_backup(page)
    with zipfile.ZipFile(io.BytesIO(backup)) as archive:
        assert archive.read(f"files/{hashlib.sha256(source).hexdigest()}") == source
    close_library(page)
    open_library(page)
    expect(protection).to_contain_text("best-effort")
    page.evaluate("() => storageProbe.release(true)")
    expect(refresh_button).to_be_enabled()
    expect(persist_button).to_be_enabled()
    expect(protection).to_contain_text("best-effort")
    page.evaluate("() => { storageProbe.holdEstimate = true; }")
    refresh_button.click()
    page.wait_for_function("() => Boolean(storageProbe.releaseEstimate)")
    expect(refresh_button).to_be_disabled()
    expect(page.locator("#file-library-import")).to_be_enabled()
    close_library(page)
    open_library(page)
    expect(estimate).to_contain_text("2,048 bytes used; 1,024 bytes quota")
    page.evaluate("() => storageProbe.releaseEstimate({usage: 123, quota: 999})")
    expect(estimate).to_contain_text("2,048 bytes used; 1,024 bytes quota")
    assert library_metadata(page) == records
    assert slots(page) == baseline
    assert_contained(page)
    close_library(page)
    assert_local_requests(requests, (urlsplit(root).scheme, urlsplit(root).netloc))
    assert not errors, errors
    context.close()
    print("PASS: storage estimates/persistence grant/denial/errors/unsupported APIs/user activation/late results; files and slots unchanged")


def check_audio(browser, root):
    context = browser.new_context()
    context.add_init_script(PROBE + AUDIO_PROBE)
    page = context.new_page()
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(request))
    page.goto(root + "/original")
    expect(page.locator("#original-sample-load")).to_be_enabled(timeout=20000)
    page.locator("#original-sample").select_option("chip")
    page.locator("#original-sample-load").click()
    expect(page.locator("#pet-name")).to_have_text("Chip", timeout=20000)
    page.locator("#original-action").fill("133")
    page.locator("#original-action-audio").check()
    page.locator("#original-action-run").click()
    expect(page.locator("#original-action-run")).to_be_enabled(timeout=30000)
    expect(page.locator("#original-action-status")).to_contain_text("Action 133:")
    page.wait_for_function("() => libraryAudio.context?.state === 'running' && libraryAudio.starts > 0")
    advance(page, 1, 0)
    baseline = slots(page)
    canvas = page.locator("#world")
    pixels = canvas.evaluate("canvas => canvas.toDataURL()")
    status = page.locator("#original-action-status").inner_text()
    starts = page.evaluate("() => libraryAudio.starts")
    stops = page.evaluate("() => libraryAudio.stops")
    requests.clear()
    open_library(page)
    page.wait_for_function("() => libraryAudio.context.state === 'suspended'")
    audio_time = page.evaluate("() => libraryAudio.context.currentTime")
    export_legacy_recovery(page, "original", ORIGINAL_KEY)
    backup = export_backup(page)
    restore_backup(page, backup)
    expect(page.locator("#file-library-status")).to_contain_text("0 added, 0 already stored (0 backup files)")
    restore_backup(page, b"not a ZIP")
    expect(page.locator("#file-library-error")).to_be_visible()
    advance(page)
    assert page.evaluate("() => libraryAudio.context.currentTime") == audio_time
    assert canvas.evaluate("canvas => canvas.toDataURL()") == pixels
    assert slots(page) == baseline
    expect(page.locator("#original-action-status")).to_have_text(status)
    close_library(page)
    page.wait_for_function("() => libraryAudio.context.state === 'running'")
    assert page.evaluate("() => libraryAudio.starts") == starts
    assert page.evaluate("() => libraryAudio.stops") == stops
    expect(page.locator("#original-action-status")).to_have_text(status)
    page.locator("#game-pause").click()
    expect(page.locator("#game-pause")).to_have_text("Resume")
    page.wait_for_function("() => libraryAudio.context.state === 'suspended'")
    open_library(page)
    backup = export_backup(page)
    restore_backup(page, backup)
    close_library(page)
    expect(page.locator("#game-pause")).to_have_text("Resume")
    assert page.evaluate("() => libraryAudio.context.state") == "suspended"
    assert page.evaluate("() => libraryAudio.stops") == stops
    assert slots(page) == baseline
    assert_local_requests(requests, (urlsplit(root).scheme, urlsplit(root).netloc))
    assert not errors, errors
    context.close()
    print("PASS: running original audio/action freezes and resumes; manually paused audio remains paused")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000")
    parser.add_argument("--cat-file", type=Path,
                        default=PROJECT / "assets" / "source" / "Resource" / "Catz" / "Alley Cat.cat")
    parser.add_argument("--dog-file", type=Path,
                        default=PROJECT / "assets" / "source" / "Resource" / "Dogz" / "Bulldog.dog")
    args = parser.parse_args()
    paths = [PROJECT / "local" / "pet-samples" / name for name in ("Chip.pet", "Jester.pet")]
    paths.extend([args.cat_file, args.dog_file])
    fixtures = [(path.name, path.read_bytes()) for path in paths]
    original_hashes = {path: hashlib.sha256(path.read_bytes()).hexdigest() for path in paths}
    downloads = PROJECT / "local" / f".file-library-check-{uuid4().hex}"
    downloads.mkdir(parents=True)
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel="msedge", headless=True, downloads_path=str(downloads))
            try:
                for width in (320, 375, 1280):
                    check_workflow(browser, args.url.rstrip("/"), width, fixtures)
                check_backups(browser, args.url.rstrip("/"), fixtures)
                check_failures(browser, args.url.rstrip("/"), fixtures)
                check_storage_info(browser, args.url.rstrip("/"), fixtures)
                check_legacy_recovery(browser, args.url.rstrip("/"))
                check_audio(browser, args.url.rstrip("/"))
            finally:
                browser.close()
        for path, digest in original_hashes.items():
            assert hashlib.sha256(path.read_bytes()).hexdigest() == digest, f"Source file changed: {path}"
    finally:
        shutil.rmtree(downloads)


if __name__ == "__main__":
    main()
