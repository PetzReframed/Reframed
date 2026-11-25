"""Only Wild West's exact authored mini-game tip may be dismissed."""
TIP='Click on the Gopher to play the mini-game.'

def dismiss_tip(page,record):
    dialogs=page.locator('[data-native-error-dialog="true"]:visible')
    count=dialogs.count()
    if count==0:return False
    assert count==1,'Unexpected multiple native dialogs; left untouched'
    dialog=dialogs.first;body=dialog.locator('#native-error-detail').inner_text().strip()
    assert body==TIP,('Unexpected native dialog; left untouched',body)
    button=dialog.get_by_role('button',name='OK',exact=True)
    assert button.count()==1,'Expected exactly one public OK; dialog left untouched'
    button.click(timeout=5000);dialog.wait_for(state='detached',timeout=5000)
    record({'text':body,'input':'public OK'})
    return True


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
