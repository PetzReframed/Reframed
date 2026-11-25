"""Circus has no authored AreaHelp tip; unexpected native dialogs stay untouched."""

def dismiss_tip(page,record):
    dialogs=page.locator('[data-native-error-dialog="true"]:visible')
    assert dialogs.count()==0,'Unexpected Circus native dialog; left untouched'
    return False



def select_toys(panel):
    tab=panel.get_by_role('tab',name='Toys',exact=True)
    tab.click(timeout=5000)
    assert tab.get_attribute('aria-selected')=='true','Public Toys tab did not select'

def close_owned_panels(page,owned,record):
    for kind in ('cheat','debug'):
        if kind not in owned:continue
        panel=page.locator(f'[data-browser-options="{kind}"]:visible')
        count=panel.count()
        if not count:owned.discard(kind);continue
        assert count==1,'Ambiguous owned panel'
        button=panel.get_by_role('button',name='Close window',exact=True)
        assert button.count()==1,'Expected owned panel public Close'
        button.click(timeout=5000);panel.wait_for(state='hidden',timeout=5000)
        owned.discard(kind);record({'panel':kind,'input':'public Close'})
