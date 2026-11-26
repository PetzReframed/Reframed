"""Run the authored Petz file library and backup transactions in headless Chromium."""

import json
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from types import SimpleNamespace
from unittest.mock import patch
from urllib.parse import urlsplit

from playwright.sync_api import TimeoutError as PlaywrightTimeoutError, sync_playwright

from server.petz.mods import ModsConfig
from server.petz.rehoming import RehomingConfig
from server.shared.crash_reports import CrashReportConfig
from server.shared.server import PetzHTTPServer, handler_for


PAGE = "/tests/petz/backup-transactions"
EXPECTED_CASES = {"browser file library: ": 13, "browser file backup: ": 15}
MODULE_ROUTES = frozenset({
    "/favicon.ico",
    "/tests/petz/browser-file-backup.test.js",
    "/tests/petz/browser-file-library.test.js",
    "/tests/petz/test-pets.js",
    "/petz/browser-file-library.js",
    "/petz/breed-file.js",
    "/petz/byte-patches.js",
    "/petz/goal-selection.js",
    "/petz/native-goals.js",
    "/petz/pet-save.js",
    "/shared/browser-file-backup.js",
    "/vendor/fflate.js",
})

START = """() => {
  const report = window.fileTransactions = { finished: false, error: null, cases: [] };
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const equal = (actual, expected) => {
    const received = JSON.stringify(actual), wanted = JSON.stringify(expected);
    assert(received === wanted, `${received} != ${wanted}`);
  };
  const test = async (name, run) => {
    const result = { name, status: 'running' };
    report.cases.push(result);
    try {
      await run();
      result.status = 'passed';
    } catch (error) {
      result.status = 'failed';
      result.error = error.stack ?? String(error);
    }
  };
  Promise.all([
    import('/tests/petz/browser-file-library.test.js'),
    import('/tests/petz/browser-file-backup.test.js'),
  ]).then(async ([{ default: runLibrary }, { runBrowserFileBackupTransactionTests }]) => {
    // Some cases temporarily replace IndexedDB methods on browser prototypes.
    await runLibrary(test, equal, assert);
    await runBrowserFileBackupTransactionTests(test, equal, assert);
  }).catch(error => { report.error = error.stack ?? String(error); })
    .finally(() => {
      report.finished = true;
      document.documentElement.dataset.fileTransactions = 'finished';
    });
}"""


def check(origin):
    errors = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, args=["--disable-gpu"], timeout=15000)
        try:
            page = browser.new_page(service_workers="block")
            page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(origin + "/")
                       else route.abort())
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("requestfailed", lambda request: errors.append(f"{request.url}: {request.failure}"))
            page.on("response", lambda response: errors.append(f"HTTP {response.status}: {response.url}")
                    if response.status >= 400 else None)
            page.goto(origin + PAGE, timeout=15000)
            page.evaluate(START)
            try:
                page.locator('html[data-file-transactions="finished"]').wait_for(state="attached", timeout=45000)
            except PlaywrightTimeoutError as error:
                report = page.evaluate("window.fileTransactions")
                raise AssertionError(f"File transactions timed out: {report!r}; browser errors: {errors!r}") from error
            report = page.evaluate("window.fileTransactions")
        finally:
            browser.close()

    cases = report["cases"]
    names = {case["name"] for case in cases}
    counts = {prefix: sum(name.startswith(prefix) for name in names) for prefix in EXPECTED_CASES}
    problems = [case for case in cases if case["status"] != "passed"]
    if (report["error"] or errors or problems or counts != EXPECTED_CASES or
            len(cases) != sum(EXPECTED_CASES.values())):
        raise AssertionError(json.dumps({"expectedCases": EXPECTED_CASES, "caseCounts": counts,
                                         "browserErrors": errors, **report}, indent=2))
    print(json.dumps({"passed": len(cases), "cases": [case["name"] for case in cases]}))


def main():
    with TemporaryDirectory() as directory:
        root = Path(directory)
        # The existing handler only receives registered source-module requests.
        with patch("server.shared.server.report_build_id", return_value="backup-transactions"):
            source_handler = handler_for(
                SimpleNamespace(), root / "audio", root / "textures", font_packet_path=root / "fonts.json",
                voice_root=root / "voice", kept_voice_root=root / "voice", game_chooser=False,
                runtime_config={}, public_url="", oddballz_max_creatures=1, mods_config=ModsConfig(),
                crash_report_config=CrashReportConfig(directory=root / "reports"),
                rehoming_config=RehomingConfig(directory=root / "rehoming"),
            )

        class BackupHandler(source_handler):
            def do_GET(self):
                path = urlsplit(self.path).path
                if path == PAGE:
                    self.send_data(200, b"<!doctype html><title>Petz file library and backup transactions</title>",
                                   "text/html; charset=utf-8")
                elif path in MODULE_ROUTES:
                    super().do_GET()
                else:
                    self.send_error(404)

        with PetzHTTPServer(("127.0.0.1", 0), BackupHandler) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                check(f"http://127.0.0.1:{server.server_port}")
            finally:
                server.shutdown()
                thread.join()


if __name__ == "__main__":
    main()
