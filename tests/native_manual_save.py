"""Use the real File > Save Petz command; never call the runtime save API."""
def save_petz(page):
    page.locator('[role=menubar] [data-ui-control="menu.file"]:visible').click()
    page.get_by_role('menuitem', name='Save Petz', exact=True).click()
