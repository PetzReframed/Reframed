"""Request native File > Exit with trusted input; callers own confirmation/cleanup."""
import re


def request_close(page, activate=None):
    """Click (or caller-provided touch) File and Exit; never confirm or call runtime APIs."""
    action = activate if activate is not None else lambda control: control.click()
    action(page.locator('[role=menubar] [data-ui-control="menu.file"]:visible'))
    action(page.get_by_role('menuitem', name=re.compile(r'^Exit(?:\s|$)', re.I)))
