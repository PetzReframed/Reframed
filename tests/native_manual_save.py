"""Use the real Save Petz control; never call the runtime save API. That is the save icon at the right end of the
game's menu bar (the touch bar's in phone mode), or File > Save Petz where the bar has no save icon a press can use."""
ICON='[data-port-command="save-now"]:visible'
def save_petz(page):
    icon=page.locator(ICON).first
    if icon.count() and icon.is_enabled():
        icon.click();return
    page.locator('[role=menubar] [data-ui-control="menu.file"]:visible').click()
    page.locator('[role=menubar] [role=menu]').first.wait_for()
    row=page.locator('[role=menubar] [role=menu] [data-port-command="save"]')
    if row.count():
        row.click();return
    page.keyboard.press('Escape');icon.click()  # a save or transfer under way: the icon, once it is enabled again
