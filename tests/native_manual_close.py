"""Request native File > Exit with trusted input; callers own confirmation/cleanup."""
import re

# The game window's own File menu. A native dialog with a menu of its own (the Playscene Editor: Goto, Advanced, File)
# shows a second File beside it, as in the original, so menu bars inside a dialog are left out.
GAME_FILE_MENU = '[role=menubar]:not([role=dialog] *) [data-ui-control="menu.file"]:visible'


def request_close(page, activate=None):
    """Click (or caller-provided touch) File and Exit; never confirm or call runtime APIs."""
    action = activate if activate is not None else lambda control: control.click()
    action(page.locator(GAME_FILE_MENU))
    action(page.get_by_role('menuitem', name=re.compile(r'^Exit(?:\s|$)', re.I)))
