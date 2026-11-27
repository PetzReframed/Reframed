"""Exercise an installation-generated Nursery in an existing ready production image."""

import argparse
from contextlib import contextmanager
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from time import monotonic, sleep
from urllib.error import URLError
from urllib.request import urlopen

from tests.babyz.check_browser_authored_nursery import check_renamed_download, open_nursery_with_backdrop
from tools.babyz.nursery_browser import write_browser_preview


def docker(*args):
    return subprocess.run(["docker", *args], text=True, capture_output=True, check=True).stdout.strip()


@contextmanager
def installed_nursery(image, game_dir):
    with TemporaryDirectory() as directory:
        nursery = Path(directory).resolve() / "babyz"
        write_browser_preview(game_dir, nursery, hosted=True)
        # The image serves as uid 10001. The temporary parent stays private on
        # the host even when a restrictive umask was used to prepare the mount.
        for item in [nursery, *nursery.rglob("*")]:
            item.chmod(0o755 if item.is_dir() else 0o644)
        container = docker("run", "--detach", "--pull=never", "--publish", "127.0.0.1::8081",
                           "--mount", f"type=bind,source={nursery},target=/nursery,readonly",
                           "--env", "BABYZ_NURSERY_DIR=/nursery", image)
        try:
            endpoint = docker("port", container, "8081/tcp")
            if not endpoint.startswith("127.0.0.1:") or not endpoint[10:].isdigit():
                raise RuntimeError(f"Unexpected container port binding: {endpoint}")
            url = f"http://{endpoint}/babyz/"
            deadline = monotonic() + 120
            while True:
                try:
                    with urlopen(url, timeout=3) as response:
                        if response.status == 200 and response.geturl() == url:
                            break
                except (URLError, TimeoutError, ConnectionError):
                    pass
                if monotonic() >= deadline or docker("inspect", "-f", "{{.State.Running}}", container) != "true":
                    logs = subprocess.run(["docker", "logs", "--tail", "60", container], text=True,
                                          stdout=subprocess.PIPE, stderr=subprocess.STDOUT).stdout
                    raise RuntimeError("Production image did not serve the prepared Nursery.\n" + logs)
                sleep(0.5)
            yield url
        finally:
            docker("rm", "--force", "--volumes", container)


def check_browser(url):
    from playwright.sync_api import expect, sync_playwright

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(args=["--disable-gpu"])
        try:
            page = browser.new_page()
            errors, bad_assets = [], []
            page.on("pageerror", lambda error: errors.append(str(error)))

            def observe(response):
                if response.url.startswith(url + "assets/") and response.status >= 400:
                    bad_assets.append((response.status, response.url))

            page.on("response", observe)
            open_nursery_with_backdrop(page, url)
            left = page.get_by_role("checkbox", name="Left window")
            right = page.get_by_role("checkbox", name="Right window")
            expect(left).not_to_be_checked()
            left.press("Space")
            expect(left).to_be_checked()
            page.reload()
            expect(left).to_be_checked()
            expect(right).not_to_be_checked()
            check_renamed_download(page)
            assert not errors, errors
            assert not bad_assets, bad_assets
        finally:
            browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", required=True, type=Path)
    parser.add_argument("--image", required=True, help="An already-loaded ready production image")
    args = parser.parse_args()
    with installed_nursery(args.image, args.game_dir) as url:
        check_browser(url)


if __name__ == "__main__":
    main()
