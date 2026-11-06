"""Public acknowledgement of the one original Castle instruction, never other alerts."""
KNIGHT_NOTICE='Click on the Knight to play the mini-game.'
def acknowledge(page,record,stage):
    dialogs=page.locator('dialog[role=alertdialog][open]')
    for index in range(dialogs.count()):
        dialog=dialogs.nth(index)
        if not dialog.is_visible():continue
        detail=dialog.locator('#native-error-detail')
        if detail.count()!=1 or detail.inner_text().strip()!=KNIGHT_NOTICE:continue
        button=dialog.get_by_role('button',name='OK',exact=True)
        if button.count()!=1 or not button.is_enabled():continue
        event={'stage':stage,'text':detail.inner_text().strip(),'action':'public OK','completed':False}
        record(event)
        button.click()
        record({**event,'completed':True})
        return True
    return False
