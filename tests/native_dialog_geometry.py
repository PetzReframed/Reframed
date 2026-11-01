"""Classic layout of a browser-shown native dialog, checked against its original template.

The template comes from the installation named by PETZ_GAME_DIR (Intro Retail.dll
for the Intro pages 2000-2009, else Petz 5.exe). Dialog units use the MS Sans
Serif 8 base units 6x13 (MulDiv rounding); the frame is 3 pixels, the caption 19
(18 plus its border line) with WS_CAPTION, and WS_EX_CLIENTEDGE adds 2. Every
control must sit at its template rectangle inside the client area, a ListBox
without LBS_NOINTEGRALHEIGHT may shrink to whole 13-pixel rows, push-button and
check-box labels must be fully visible, and the close button exists only with
WS_SYSMENU. Without PETZ_GAME_DIR the layout check reports itself skipped."""
import os
import struct
from pathlib import Path

import pefile

FACE = 'rgb(212, 208, 200)'
_templates = {}

SNAPSHOT = """id=>{const d=document.querySelector(`[data-native-dialog-id="${id}"]`),client=d.querySelector('canvas').parentElement,box=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom];},close=d.querySelector('.nd-close');
 return {outer:box(d),client:box(client),background:getComputedStyle(d).backgroundColor,close:close?box(close):null,caption:d.querySelector('.nd-caption')?.isConnected?box(d.querySelector('.nd-caption')):null,
  controls:[...client.querySelectorAll(':scope>[data-native-control-id]')].map(e=>{const s=getComputedStyle(e);return{id:Number(e.dataset.nativeControlId),cls:e.className,shown:e.offsetParent!==null,style:[e.style.left,e.style.top,e.style.width,e.style.height].map(v=>Number.parseFloat(v)),rect:box(e),text:e.textContent,
   label:e.querySelector('.nd-text')?[e.querySelector('.nd-text').getBoundingClientRect().right,e.getBoundingClientRect().right]:null,scroll:[e.scrollWidth,e.clientWidth,e.scrollHeight,e.clientHeight],radius:s.borderTopLeftRadius,shadow:s.boxShadow};})};}"""


def _parse(data):
    p = 0

    def take(fmt):
        nonlocal p
        value = struct.unpack_from(fmt, data, p)[0]
        p += struct.calcsize(fmt)
        return value

    def field():
        first = take('<H')
        if first == 0xffff: return take('<H')
        text = ''
        while first:
            text += chr(first); first = take('<H')
        return text

    extended = data[:4] == b'\x01\x00\xff\xff'
    if extended:
        take('<I'); take('<I'); ex = take('<I'); style = take('<I')
    else:
        style = take('<I'); ex = take('<I')
    count = take('<H'); x, y, cx, cy = (take('<h') for _ in range(4))
    field(); field(); title = field()
    if style & 0x40:
        take('<H')
        if extended: take('<H'); take('<B'); take('<B')
        field()
    controls = []
    for _ in range(count):
        p = (p + 3) & ~3
        if extended:
            take('<I'); cex = take('<I'); cstyle = take('<I')
        else:
            cstyle = take('<I'); cex = take('<I')
        rect = tuple(take('<h') for _ in range(4)); cid = take('<I') if extended else take('<H')
        cls = field(); text = field(); extra = take('<H'); p += extra
        controls.append({'style': cstyle, 'ex': cex, 'rect': rect, 'id': cid, 'class': cls, 'text': text})
    return {'style': style, 'ex': ex, 'size': (cx, cy), 'title': title, 'controls': controls}


def template(dialog_id):
    if dialog_id not in _templates:
        game = Path(os.environ['PETZ_GAME_DIR'])
        path = game / 'Resource' / 'Intro Retail.dll' if 2000 <= dialog_id <= 2009 else game / 'Petz 5.exe'
        pe = pefile.PE(str(path))
        kind = next(k for k in pe.DIRECTORY_ENTRY_RESOURCE.entries if k.id == 5)
        entry = next(e for e in kind.directory.entries if e.id == dialog_id).directory.entries[0].data.struct
        _templates[dialog_id] = _parse(pe.get_data(entry.OffsetToData, entry.Size))
    return _templates[dialog_id]


def mul_div(value, unit, scale):
    return int((value * unit + scale // 2) // scale)


def check_dialog_geometry(page, dialog_id, placed_by_procedure=(), banner=0):
    """Assert the shown dialog's classic layout; return a short summary.

    placed_by_procedure: True when WM_INITDIALOG resizes the dialog (its client
    area then follows the new window size), or the IDs of controls it moves;
    those keep the other checks but not the template size or rectangle.
    banner: the height of a port box shown between the caption and the client
    area (browser-intro-dialog-platform.js banner); the window is that much taller."""
    if not os.environ.get('PETZ_GAME_DIR'): return {'skipped': 'PETZ_GAME_DIR names no installation for the template'}
    t, shot = template(dialog_id), page.evaluate(SNAPSHOT, dialog_id)
    style, ex = t['style'], t['ex']
    caption = style & 0xc00000 == 0xc00000
    edge = 2 if ex & 0x200 else 0
    left, top = 3 + edge, 3 + (19 if caption else 0) + edge + banner
    width, height = mul_div(t['size'][0], 6, 4), mul_div(t['size'][1], 13, 8)
    o, c = shot['outer'], shot['client']
    problems, resized = [], placed_by_procedure is True
    if not resized and [o[2] - o[0], o[3] - o[1]] != [width + 2 * left, height + top + left]: problems.append(('outer', o, width, height))
    if [c[0] - o[0], c[1] - o[1], o[2] - c[2], o[3] - c[3]] != [left, top, left, left]: problems.append(('client', c, o))
    if shot['background'] != FACE: problems.append(('background', shot['background']))
    if bool(shot['close']) != bool(caption and style & 0x80000): problems.append(('close', shot['close']))
    if shot['close'] and [o[2] - shot['close'][2], shot['close'][1] - o[1], shot['close'][2] - shot['close'][0], shot['close'][3] - shot['close'][1]] != [5, 5, 16, 14]:
        problems.append(('close rect', shot['close'], o))
    if bool(shot['caption']) != bool(caption): problems.append(('caption', shot['caption']))
    nodes = shot['controls']
    if len(nodes) != len(t['controls']): problems.append(('controls', len(nodes), len(t['controls'])))
    shown = 0
    for item, node in zip(t['controls'], nodes):
        x, y, cx, cy = item['rect']
        expected = [mul_div(x, 6, 4), mul_div(y, 13, 8), mul_div(cx, 6, 4), mul_div(cy, 13, 8)]
        got = node['style']
        listbox = item['class'] == 0x83 and not item['style'] & 0x100
        moved = resized or item['id'] in placed_by_procedure
        if not moved and (got[:3] != expected[:3] or not (got[3] == expected[3] or listbox and got[3] <= expected[3] and (got[3] - 4) % 13 == 0)):
            problems.append(('control rect', item['id'], got, expected))
        if not node['shown']: continue
        shown += 1
        r = node['rect']
        if r[0] < c[0] or r[1] < c[1] or r[2] > c[2] or r[3] > c[3]: problems.append(('outside client', item['id'], r, c))
        if item['class'] == 0x80 and item['style'] & 15 in (0, 1):
            sw, cw, sh, ch = node['scroll']
            if sw > cw or sh > ch: problems.append(('clipped label', item['id'], node['text'], node['scroll']))
            if node['radius'] != '0px' or 'inset' not in node['shadow']: problems.append(('not classic', item['id'], node['radius'], node['shadow']))
        if item['class'] == 0x80 and item['style'] & 15 in (3, 9) and node['label'] and node['label'][0] > node['label'][1] + 0.5:
            problems.append(('clipped check box', item['id'], node['text'], node['label']))
    assert not problems, (dialog_id, problems)
    return {'size': [o[2] - o[0], o[3] - o[1]], 'controls': shown}
