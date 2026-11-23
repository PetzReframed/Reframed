"""Pressing Download in File > Backup...'s window (web/shared/browser-player-transfer-panel.js) in a browser check.

The window makes nothing until Download is pressed. The press makes the backup and the page then starts its download
itself, which a browser allows only while the press's user activation lasts. When making the backup took longer, the
window keeps the made file and its status line says to press Download; that second press downloads it. This helper
does what a player does: one press, and a second one only when the window asks for it. Texts are read by their keys.
"""
import json
from pathlib import Path

UI = json.loads((Path(__file__).resolve().parents[2] / 'web' / 'content' / 'ui-en.json').read_text(encoding='utf-8'))
DOWNLOAD = UI['transfer.download']
BACKUP_ROW = UI['action.backup'] + '...'
# The press has been answered: the status line says something (it is empty until the first press and after a change of
# the game's choice) and Download, disabled while the backup is made, can be pressed again.
RESTING = """name=>{const d=document.querySelector('[data-player-transfer=backup]'),b=d&&[...d.querySelectorAll('button.nd-push')].find(x=>x.textContent===name);return Boolean(b)&&!b.disabled&&d.querySelector('[role=status]').textContent!=='';}"""
# Whether a made file waits for a press (the status line is the ready sentence, or ends with the sentence to press).
WAITING = """([ready,press])=>{const said=document.querySelector('[data-player-transfer=backup] [role=status]')?.textContent??'';return said===ready||said.endsWith(press);}"""


def download_button(panel):
    return panel.get_by_role('button', name=DOWNLOAD, exact=True)


def press_download(page, panel, timeout=60000, press=None):
    """Press Download in the open Backup window and answer the Playwright download. press(button): how it is pressed
    (a touch); the default is a click. Answers (download, presses): presses is 2 when the window asked for a second."""
    button, act = download_button(panel), press or (lambda control: control.click())
    presses = 1
    with page.expect_download(timeout=timeout) as pending:
        act(button)
        page.wait_for_function(RESTING, arg=DOWNLOAD, timeout=timeout)
        if page.evaluate(WAITING, [UI['transfer.ready'], UI['transfer.press']]):
            presses = 2
            act(button)
    return pending.value, presses
