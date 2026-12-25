"""Check the custom website address beside the field and the Petz Player export buttons."""

from playwright.sync_api import sync_playwright

from tests.petz.check_browser_idle_file_transfer_menu import idle_file_transfer_server


def check_links(page, origin):
    page.goto(origin + '/tools/petz-player/')
    mode, url = page.locator('#linkMode'), page.locator('#linkUrl')
    hint, warning = page.locator('#linkHint'), page.locator('#exportLinkError')
    assert url.is_hidden() and hint.is_hidden() and warning.is_hidden()
    mode.select_option('custom')
    assert url.evaluate('e=>e.required') and url.get_attribute('aria-invalid') == 'true'
    assert hint.is_visible() and 'Enter a website address' in hint.inner_text()
    assert warning.is_visible() and 'No link' in warning.inner_text()
    url.fill('not a website')
    assert warning.is_visible() and 'https://' in hint.inner_text()
    url.fill('https://example.org/')
    assert hint.is_hidden() and warning.is_hidden() and url.get_attribute('aria-invalid') == 'false'
    url.fill('   ')
    assert hint.is_visible() and warning.is_visible()
    mode.select_option('')
    assert hint.is_hidden() and warning.is_hidden() and url.is_hidden()
    assert not url.evaluate('e=>e.required')


if __name__ == '__main__':
    with idle_file_transfer_server() as origin, sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            check_links(browser.new_page(), origin)
        finally:
            browser.close()
