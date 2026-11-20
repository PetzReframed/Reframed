"""Run the script-runner browser suite, optionally including original resources."""

import argparse

from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000")
    parser.add_argument("--installed", action="store_true",
                        help="Include original-resource checks from the server's asset bundle")
    args = parser.parse_args()
    target = args.url.rstrip("/") + "/tests/scripts"
    if args.installed:
        target += "?installed=1"

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        context = browser.new_context()
        try:
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            failed_requests = []
            page.on("response", lambda response: failed_requests.append(
                f"{response.status} {response.url}") if response.status >= 400 else None)
            page.goto(target)
            try:
                page.wait_for_function(
                    "() => /^(PASS|FAIL): script runner$/.test(document.title)",
                    timeout=180000,
                )
            except Exception:
                print("Browser script suite did not finish:", page.title(), flush=True)
                print("\n".join(errors + failed_requests), flush=True)
                print(page.locator("#results").inner_text()[-4000:], flush=True)
                raise
            results = page.locator("#results").inner_text()
            failures = [line for line in results.splitlines() if line.startswith("FAIL")]
            print(results.splitlines()[-1])
            assert not errors, "\n".join(errors)
            assert page.title() == "PASS: script runner", "\n".join(failures)
        finally:
            context.close()
            browser.close()


if __name__ == "__main__":
    main()
