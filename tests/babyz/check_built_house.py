"""Open the rebuilt stock house through the container and visit each room."""

import argparse
from urllib.parse import urljoin

from tests.shared import browser_launch_guard  # noqa: F401 (also guard direct script launches)
from playwright.sync_api import expect, sync_playwright


def check(url):
    house = urljoin(url, "/babyz/")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            page = browser.new_page()
            page.set_default_timeout(15000)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("response", lambda response: errors.append(f"{response.status} {response.url}")
                    if response.url.startswith(house) and response.status >= 400 else None)
            page.goto(house, timeout=60000)
            heading = page.locator("#house-room")
            expect(heading).to_have_text("Playroom")
            for room in ("Nursery", "Kitchen", "Clothes Closet", "Back Yard", "Attic", "Family Room", "Playroom"):
                page.locator("#house-nav-button").press("Enter")
                page.locator(f'#house-nav button[data-room="{room}"]').press("Enter")
                expect(heading).to_have_text(room)
                expect(page.locator(f'section.house-room[data-room="{room}"]')).to_be_visible()
            if errors:
                raise RuntimeError(f"Babyz house failed to load: {errors[:5]}")
        finally:
            browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", required=True)
    check(parser.parse_args().url)
