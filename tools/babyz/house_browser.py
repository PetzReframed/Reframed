"""Write the seven rooms from the named assets or a local installation. The button bar opens the house to go from room to
room with the baby (babyz/travel.md)."""

import argparse
from html import escape
import json
import os
from pathlib import Path

from server.petz.assets import AssetError, PeFile
from server.petz.cursor import decode_cursor
from server.petz.textures import indexed_bitmap, png_image
from server.petz.ui_assets import sprite_png
from tools.babyz.adoption import adoption_catalog, new_baby
from tools.babyz.baby_book import book_artwork, photo_palette
from tools.babyz.chest import chest_view
from tools.babyz.petz_case import petz_case_view
from tools.babyz.hosted_nursery import write_hosted_nursery
from tools.babyz.kitchen_browser import write_kitchen_page
from tools.babyz.kitchen_feeding import FRESH_CARE
from tools.babyz.kitchen_fridge import bounds, frames_of
from tools.babyz.kitchen_preview import larger_layout
from tools.babyz.nursery_browser import (banner_row, image_source, movable_dolls, movable_toy_view, play_foley, room_page,
                                         saved_baby_identity, sound_bank, storage_panel, write_browser_preview)
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.nursery_preview import draw_frame, named_frame
from tools.babyz.page_modules import CLASSIC_UI_MODULE, HOUSE_MODULE, HOUSE_MODULES, STORAGE_MODULE, module_script
from tools.babyz.pose_preview import holds_frames, hosted_stock_pose_view
from tools.babyz.program import (BITMAPS, CERTIFICATE, EXECUTABLE, PETTING_HAND, PLEDGE, PLEDGE_FILE,
                                 SUPPORT_HAND, TOY_GRIPS, TOY_HAND, block_string, hand_path, hand_resource)
from tools.babyz.room_browser import write_room_page
from tools.babyz.room_preview import ROOMS
from tools.babyz.voice_words import voice_words

BAR_FILMSTRIP, HOUSE_FILMSTRIP = "BBAR_X1", "HOUSENAV"
# Oberon::InitOberon starts in the room the game was left in, kept under "Oberon's Area", and otherwise in the
# Playroom, the first room it creates (VA 0x5f1783, 0x5f1ee6, 0x5f2136).
FIRST_ROOM = "Playroom"
# Sprite_House_Nav's rooms in the order of its tables: the area a button goes to and its place in the house picture
# (constructor, VA 0x66b257-0x66b3a7), the button's size (FixRects, VA 0x66d22f), the frames Draw shows while it is lit
# and while it is pressed (VA 0x6702b8-0x6706b4), and the label do_highlighting_detection gives the banner
# (VA 0x66eb54-0x66f830). A press is tested against the buttons in this order (do_depression_detection,
# VA 0x66d68d). Draw shows the Back Yard's two frames the other way round from the rest.
HOUSE_BUTTONS = (
    ("Attic", (19, 3), (103, 32), "HouseNavAttic_L", "HouseNavAttic_D", "Attic"),
    ("Clothes Closet", (55, 37), (32, 34), "HouseNavClos_L", "HouseNavClos_D", "Changing Room"),
    ("Family Room", (21, 73), (49, 34), "HouseNavFam_L", "HouseNavFam_D", "Family Room"),
    ("Kitchen", (73, 74), (49, 34), "HouseNavKit_L", "HouseNavKit_D", "Kitchen"),
    ("Nursery", (21, 37), (32, 34), "HouseNavNurs_L", "HouseNavNurs_D", "Nursery"),
    ("Playroom", (89, 37), (32, 34), "HouseNavPlay_L", "HouseNavPlay_D", "Play Room"),
    ("Back Yard", (3, 103), (134, 25), "HouseNavYard_D", "HouseNavYard_L", "Back Yard"),
)
HOUSE_TILE = 32
# Sprite_BBar_X1::FixRects gives each button of the bar a 35-pixel square (VA 0x651e6b and the three other
# orientations' blocks).
NAV_BUTTON = 35
# The constructor's offsets from the bar's top-left of the camera button, the bar's third, for the upright bar and the
# other (VA 0x6511eb, 0x6511f8, 0x650f2d, 0x650f3a), where draw_button_bar draws its Pic_<orientation>_L and _D frames
# without a shift for the pressed one (the fields at 0x464c, VA 0x650cbd-0x650e9e).
CAMERA_BUTTON = {"TL": (17, 12), "LL": (13, 43), "TR": (44, 12), "LR": (197, 45)}
NAV_OFFSET = {"TL": (49, 36), "LL": (37, 11), "TR": (11, 36), "LR": (173, 11)}
# The other buttons share the same 35-pixel square. The first two precede the camera in the original draw
# order and the fifth follows navigation (Sprite_BBar_X1, VA 0x650ef9–0x65122c and 0x6565b7–0x656f19).
SHORTCUTS = {
    "adopt": ("Babyz Adoption Center", {"TL": (50, 77), "LL": (78, 12), "TR": (11, 77), "LR": (132, 12)}),
    "web": ("Babyz on the Web", {"TL": (17, 57), "LL": (57, 45), "TR": (44, 57), "LR": (152, 45)}),
    "help": ("Help", {"TL": (17, 103), "LL": (103, 45), "TR": (44, 102), "LR": (106, 45)}),
}
# The camera's shutter, foley sound 15 of the hand, which the global sound list plays as its sound 62, camera.wav
# (AlpoSprite::PlayFoleySound, VA 0x643791).
CAMERA_SOUND = 62
# CursorSprite::RunUpdate plays a baby's status through the Intercom from the cursor's own list and recordings
# (VA 0x5dd00c, 0x5dd164, 0x5dd2c6). The script chooses an index within the status before the next status draw.
INTERCOM_SOUNDS = {"awake": range(18, 32), "asleep": range(32, 44), "crying": range(44, 81)}
# The constructor's offsets from the bar's top-left of the microphone button, the bar's sixth, and of the level meter,
# its seventh, for the upright bar and the other (VA 0x650ba7, the fields at 0x45bc and 0x45e0). FixRects gives the
# button the bar's 35-pixel square there (VA 0x651bca).
MIC_BUTTON = {"TL": (17, 187), "LL": (188, 45), "TR": (44, 187), "LR": (22, 45)}
MIC_METER = {"TL": (23, 180), "LL": (179, 52), "TR": (52, 180), "LR": (61, 52)}
# draw_button_bar draws the meter's Vert frames on a bar of orientation 1 or 3, LL among them, and its Horz frames on
# the others (VA 0x65729b and the eight cases of the table at VA 0x657fe1).
METER_FRAMES = {"TL": "Horz", "LL": "Vert", "TR": "Horz", "LR": "Vert"}
VOICE_MODULE = Path(__file__).resolve().parents[2] / "web/babyz/voice.mjs"
SITE_ICONS = Path(__file__).resolve().parents[2] / "web/babyz/icons"
BABYZ_DESCRIPTION = "Babyz, rebuilt to play in your browser. Adopt up to three babies, explore the seven-room house and watch them grow."


def house_head(*, stock_house: bool) -> str:
    icon32 = image_source((SITE_ICONS / "icon-32.png").read_bytes())
    icon192 = image_source((SITE_ICONS / "icon-192.png").read_bytes())
    icons = (f'\n<link rel="icon" type="image/png" sizes="32x32" href="{icon32}">'
             f'\n<link rel="apple-touch-icon" href="{icon192}">')
    if not stock_house:
        return icons
    return (f'\n<meta name="description" content="{BABYZ_DESCRIPTION}">'
            f'\n<meta property="og:type" content="website">'
            f'\n<meta property="og:site_name" content="Reframed">'
            f'\n<meta property="og:title" content="Babyz Reframed">'
            f'\n<meta property="og:description" content="{BABYZ_DESCRIPTION}">'
            f'\n<meta property="og:image" content="/babyz/icons/icon-512.png">'
            f'\n<meta property="og:image:type" content="image/png">'
            f'\n<meta property="og:image:width" content="512">'
            f'\n<meta property="og:image:height" content="512">'
            f'\n<meta property="og:image:alt" content="The Babyz rattle in a yellow frame">'
            f'\n<meta name="twitter:card" content="summary">'
            f'\n<meta name="theme-color" content="#ffd5ba">'
            f'{icons}')
HOUSE_STYLE = """
:root { color-scheme:light }
body { padding:0; margin:0; background:#f7f5ef; color:#000; font:12px Tahoma,"Microsoft Sans Serif",Arial,sans-serif }
:fullscreen body, body:fullscreen { background:#202020 }
.house-sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip-path:inset(50%);
  white-space:nowrap; border:0 }
#babyz-house { --bar-height:22px; position:relative; box-sizing:border-box;
  width:min(calc(var(--room-width) + 4px), 100vw); max-width:none; margin:0 auto;
  background:ButtonFace; border:2px solid ButtonShadow; border-top:0 }
#babyz-house[data-toolbar-hidden] { --bar-height:0px }
#babyz-house[data-toolbar-hidden] #house-toolbar { display:none !important }
#babyz-house .room-viewport { max-width:var(--room-width); margin-inline:auto }
#babyz-house .scene canvas#yard-rabbit, #babyz-house .scene canvas[data-yard-rabbit] { image-rendering:auto; pointer-events:none }
#babyz-house > p:has(#babyz-chest-choice) { display:none }
:where([role=menubar]) button { cursor:pointer; border-radius:8px }
:where([role=menubar]) button:disabled { opacity:.5; cursor:wait }
:where([role=menubar]) button:focus-visible { outline:3px solid #c99257; outline-offset:3px }
#house-toolbar { display:flex; align-items:stretch; position:sticky; top:0; z-index:4;
  height:var(--bar-height); padding:0; box-sizing:border-box;
  background:ButtonFace; color:ButtonText; border:0;
  font:12px Tahoma,sans-serif; user-select:none }
#house-toolbar nav { display:flex; align-items:stretch; flex:none; height:100% }
#house-toolbar nav button { padding:2px 8px; margin:0; height:100%; background:ButtonFace; color:inherit;
  border:0; border-radius:8px; font:inherit; text-align:left; white-space:nowrap; cursor:pointer }
@media (max-width: 560px) {
  #house-toolbar { font-size:10px !important }
  #house-toolbar nav button { padding:2px 2.5px !important }
  #house-toolbar > button[data-port-command] { width:18px !important; min-width:18px !important; padding:0 !important }
  #house-toolbar > button[data-port-command]:not([hidden]) ~ button[data-port-command] { margin-left:1px !important }
}
.house-room > p:first-child { display:none }
.house-menu { box-sizing:border-box; position:fixed; margin:0; padding:2px; min-width:180px;
  max-width:calc(100vw - 8px); max-height:calc(100dvh - var(--bar-height) - 8px); overflow:auto; flex-direction:column;
  background:ButtonFace; color:ButtonText; border:1px solid ButtonShadow; border-radius:0;
  font:12px Tahoma,sans-serif; box-shadow:2px 2px 3px #0005 }
.house-menu:is(:popover-open, [data-menu-open=true]) { display:flex }
.house-menu > button { margin:0; padding:2px 8px;
  background:ButtonFace; color:inherit; border:0; border-radius:8px; font:inherit;
  text-align:left; white-space:nowrap; cursor:pointer }
.house-menu:has(> [role=menuitemcheckbox]) > button { position:relative; padding-left:22px }
.house-menu > button[hidden], .house-menu > hr[hidden] { display:none }
#house-toolbar nav > button:disabled, .house-menu > button:disabled { opacity:.5; cursor:wait }
#house-toolbar nav > button:focus-visible, .house-menu > button:focus-visible { outline:3px solid #c99257; outline-offset:3px }
.house-menu > button[aria-checked=true]::before { content:"\\2713"; position:absolute; left:7px; top:50%;
  transform:translateY(-50%) }
.house-menu > hr { align-self:stretch; width:auto; margin:3px 1px }
body[data-babyz-phone=true] { display:flex; flex-direction:column; height:100dvh; overflow:hidden; overscroll-behavior:none }
body[data-babyz-phone=true][data-babyz-phone-side=true] { flex-direction:row; align-items:stretch }
#babyz-touch-bar { background:#f0ece1; color:#293d38; border-top:1px solid #c9c3b4 }
body[data-babyz-phone-side=true] #babyz-touch-bar { border-top:0; border-left:1px solid #c9c3b4 }
#babyz-touch-bar button { font:600 13px/1.2 Tahoma,"Microsoft Sans Serif",Arial,sans-serif; color:#1f2d2a; background:#fffdf8;
  border:1px solid #8a8477; border-radius:6px; padding:6px 10px; cursor:pointer }
#babyz-touch-bar button:disabled { opacity:.45; cursor:default }
.nd-window .house-check:not([hidden]) { display:flex; align-items:center; gap:5px; margin:4px 0 }
.nd-window .house-field:not([hidden]) { display:grid; grid-template-columns:76px minmax(0,1fr); gap:6px; align-items:center; margin:5px 0 }
.nd-window .house-field > span { white-space:nowrap }
.nd-window .house-field > :is(input, select) { width:100%; min-width:0 }
.nd-window .house-dialog-footer { display:flex; flex-wrap:wrap; align-items:center; justify-content:flex-end;
  gap:6px; margin-top:10px }
.nd-window .house-dialog-footer form { display:contents }
.nd-window .house-inline-action { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:6px; margin:4px 0 2px }
.nd-window .house-button-row { display:flex; flex-wrap:wrap; gap:6px; margin-top:8px }
dialog.nd-window :is(.house-dialog-footer, .house-button-row, .house-inline-action, #babyz-stock-rename, .classic-tabs, .babyz-creator-name-row, .babyz-creator-code-row) :is(.nd-push, .nd-push:hover:not(:disabled)) { margin:0 }
.nd-window input[type=number].nd-edit { height:21px }
.nd-window fieldset + fieldset { margin-top:8px }
.house-options-columns { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10px; align-items:start }
.house-options-column > fieldset[hidden] { display:none }
.house-options-column > fieldset:not([hidden]) + fieldset:not([hidden]) { margin-top:8px }
.house-speed-row { display:grid; grid-template-columns:auto minmax(90px, 1fr) auto; gap:6px; align-items:center; margin:4px 0 }
.house-speed-row > input[type=range] { width:100%; margin:0 }
.house-speed-row > span:last-child { min-width:72px; text-align:right; font-variant-numeric:tabular-nums }
@media (max-width:620px) {
  .house-options-columns { grid-template-columns:minmax(0, 1fr) }
}
.nd-window .house-help-note { margin-top:8px; padding:6px 8px; background:#fff; color:#000;
  box-shadow:inset 1px 1px #808080, inset -1px -1px #fff, inset 2px 2px #404040, inset -2px -2px #d4d0c8 }
.nd-window .house-help-note p:last-child { margin-bottom:0 }
.nd-window .house-confirm-body { display:flex; align-items:flex-start; gap:12px; margin:4px 0 8px }
.nd-window .house-confirm-body p { margin:0; align-self:center }
.nd-window .house-cleanup-checks { display:flex; flex-direction:column; gap:2px; margin:0 0 8px 44px }
.nd-window .house-cleanup-checks .house-check { margin:2px 0 }
.nd-window .house-portrait-box { display:flex; justify-content:center; margin:0 0 8px }
#house-adopt-portrait:not([hidden]) { display:block; width:220px; max-width:100%; height:auto; background:#f8f4ea; cursor:ew-resize;
  touch-action:none; box-shadow:inset 1px 1px #808080, inset -1px -1px #fff, inset 2px 2px #404040, inset -2px -2px #d4d0c8; padding:2px }
#babyz-house :is(button, .house-menu, .creator-swatch, legend, .house-check, .house-field > span, .creator-sub-label, #babyz-touch-bar) {
  user-select:none; -webkit-user-select:none }
.classic-tabs { display:flex; flex-wrap:wrap; gap:3px; margin:0 }
dialog.nd-window[data-classic-flow] .classic-tabs :is(.nd-push, .nd-push:hover:not(:disabled)) {
  height:23px; min-width:58px; padding:0 8px; margin:0 }
dialog.nd-window[data-classic-flow] .classic-tabs .nd-push[hidden] { display:none }
dialog.nd-window[data-classic-flow] .classic-tabs .nd-push[aria-selected=true] {
  font-weight:700; background:#dfdcd5;
  box-shadow:inset 1px 1px #404040, inset -1px -1px #fff, inset 2px 2px #808080, inset -2px -2px #d4d0c8 }
.classic-tab-body:not([hidden]) { margin-top:6px; padding:0 }
.babyz-creator-studio { display:grid; grid-template-columns:224px minmax(0, 1fr); gap:10px; align-items:start }
.babyz-creator-preview-col { display:flex; flex-direction:column; gap:6px; min-width:0 }
.babyz-creator-stage { margin:0 }
.babyz-creator-turn-bar { display:grid; grid-template-columns:23px minmax(0,1fr) 23px 23px; gap:4px; align-items:center }
.babyz-creator-turn-bar input[type=range] { width:100%; min-width:0; margin:0 }
dialog#house-adopt.nd-window[data-classic-flow] .babyz-creator-turn-bar :is(.nd-push, .nd-push:hover:not(:disabled)) {
  width:23px; min-width:23px; height:21px; padding:0; margin:0; font-size:10px; line-height:21px }
.babyz-creator-stage-selects .house-field { grid-template-columns:58px minmax(0,1fr); margin:3px 0 }
.babyz-creator-quick-row { display:grid; grid-template-columns:1fr 1fr; gap:6px }
dialog#house-adopt.nd-window[data-classic-flow] .babyz-creator-quick-row :is(.nd-push, .nd-push:hover:not(:disabled)) {
  width:100%; min-width:0; margin:0; padding:0 6px }
dialog#house-adopt.nd-window[data-classic-flow] :is(.babyz-creator-name-row, .babyz-creator-code-row) :is(.nd-push, .nd-push:hover:not(:disabled)) {
  height:21px; min-width:66px; padding:0 8px; margin:0 }
dialog#house-adopt.nd-window[data-classic-flow] [data-milestone-preset]:is(.nd-push, .nd-push:hover:not(:disabled)) {
  min-width:0; padding:0 8px; margin:0 }
.babyz-creator-controls-col { min-width:0 }
.babyz-creator-tabbar-wrap { display:flex; flex-wrap:wrap; align-items:center; gap:6px }
.babyz-creator-controls-col .classic-tab-body:not([hidden]) { max-height:min(384px, 56dvh); overflow-y:auto; padding:0 4px 2px 0 }
.babyz-creator-name-row, .babyz-creator-code-row { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:5px; align-items:center; margin:4px 0 }
.babyz-creator-name-row .house-field, .babyz-creator-code-row .house-field { margin:0 }
.creator-slider-row { display:grid; grid-template-columns:78px minmax(80px,1fr) 40px; gap:6px; align-items:center; margin:4px 0 }
.creator-slider-row input[type=range] { width:100%; min-width:0; margin:0 }
.creator-slider-row > span:last-child { text-align:right; font-variant-numeric:tabular-nums }
.creator-sub-label { margin:6px 0 3px; font-weight:700; color:#000 }
.creator-swatch-grid { display:flex; flex-wrap:wrap; gap:4px; padding:1px; margin:3px 0 5px }
.creator-swatch { box-sizing:border-box; width:22px; height:20px; padding:0; border:0; border-radius:0;
  background:var(--swatch-color, #d4d0c8); cursor:default; outline:none;
  box-shadow:inset 1px 1px #808080, inset -1px -1px #fff, inset 2px 2px #404040, inset -2px -2px #d4d0c8 }
.creator-swatch[data-swatch-auto=true] { width:auto; min-width:40px; padding:0 7px; font:inherit; color:#000; background:#d4d0c8;
  box-shadow:inset -1px -1px #404040, inset 1px 1px #fff, inset -2px -2px #808080, inset 2px 2px #d4d0c8 }
.creator-swatch:not([data-swatch-auto=true])[aria-pressed=true] {
  box-shadow:0 0 0 1px #000, inset 0 0 0 1px #fff, inset 0 0 0 2px #000 }
.creator-swatch[data-swatch-auto=true][aria-pressed=true] {
  font-weight:700; background:#dfdcd5;
  box-shadow:inset 1px 1px #404040, inset -1px -1px #fff, inset 2px 2px #808080, inset -2px -2px #d4d0c8 }
.creator-swatch:focus-visible { outline:1px dotted #000; outline-offset:1px }
.creator-palette-grid { display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:6px; margin-top:6px }
.creator-palette-grid label { display:grid; grid-template-columns:auto minmax(0,1fr) 16px; gap:4px; align-items:center }
.creator-palette-grid input { width:100%; min-width:0 }
.creator-palette-grid i { display:block; width:16px; height:16px; box-shadow:inset 1px 1px #808080, inset -1px -1px #fff, inset 2px 2px #404040, inset -2px -2px #d4d0c8 }
#house-adopt-error:not(:empty) { display:block; margin-top:6px; color:#8b0000; font-weight:700 }
@media (max-width:640px) {
  .babyz-creator-studio { grid-template-columns:minmax(0,1fr) }
  .babyz-creator-controls-col .classic-tab-body:not([hidden]) { max-height:42dvh }
}
#babyz-stock-choice { display:grid; grid-template-columns:auto minmax(0,1fr); gap:6px 8px; align-items:center; margin-bottom:6px }
#babyz-stock-portrait:not([hidden]) { width:min(96px, 28vw); height:auto; background:#fff; padding:2px;
  box-shadow:inset 1px 1px #808080, inset -1px -1px #fff, inset 2px 2px #404040, inset -2px -2px #d4d0c8 }
#babyz-stock-choice .house-field { grid-template-columns:46px minmax(0,1fr); margin:0 }
#babyz-stock-editing:not(:empty), #babyz-code-info:not(:empty) { display:block; margin:4px 0 6px; color:#404040 }
#house-options-camera label:not([hidden]) { display:flex; align-items:center; gap:5px; margin:5px 0 }
#house-options-chest p { display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin:6px 0 }
#house-options-chest img { max-width:45%; height:auto; background:#fff; padding:2px;
  box-shadow:inset 1px 1px #808080, inset -1px -1px #fff, inset 2px 2px #404040, inset -2px -2px #d4d0c8 }
#babyz-playmates-list label { display:flex; align-items:center; gap:6px; margin:4px 0 }
#babyz-progress details { margin:0 0 6px; padding:4px 6px; background:#fff;
  box-shadow:inset 1px 1px #808080, inset -1px -1px #fff, inset 2px 2px #404040, inset -2px -2px #d4d0c8 }
#babyz-progress summary { cursor:pointer; font-weight:700; padding:2px 0; overflow-wrap:anywhere }
#babyz-progress ul { margin:4px 0; padding-left:18px }
#babyz-progress li { margin:2px 0 }
#house-web a { color:#0a246a }
#babyz-certificate .adoption-paper { margin-bottom:8px;
  box-shadow:inset 1px 1px #808080, inset -1px -1px #fff, inset 2px 2px #404040, inset -2px -2px #d4d0c8; padding:2px }
#babyz-welcome-logo { image-rendering:pixelated }
#house-banner { position:absolute; left:12px; right:12px; bottom:8px; z-index:998;
  display:flex; justify-content:center; align-items:flex-end; pointer-events:none; text-align:center }
#house-banner[hidden] { display:none }
#house-controls[data-corner=LL] #house-banner { left:calc(24.2% + 10px) }
#house-controls[data-corner=LR] #house-banner { right:calc(24.2% + 10px) }
#house-banner-label { max-width:100%; font:700 clamp(12px,1.45vw,15px)/1.3 Tahoma,"Microsoft Sans Serif",Arial,sans-serif;
  color:#fff; -webkit-text-stroke:2px #1c1c1c; paint-order:stroke fill;
  text-shadow:-1.5px -1.5px 0 #1c1c1c,0 -1.5px 0 #1c1c1c,1.5px -1.5px 0 #1c1c1c,-1.5px 0 0 #1c1c1c,1.5px 0 0 #1c1c1c,
    -1.5px 1.5px 0 #1c1c1c,0 1.5px 0 #1c1c1c,1.5px 1.5px 0 #1c1c1c,0 2px 3px rgba(0,0,0,.45);
  overflow-wrap:break-word; text-wrap:balance }
.babyz-classic-menu { background:#d4d0c8 !important; color:#000 !important; border:0 !important; padding:3px !important;
  box-shadow:inset -1px -1px #404040, inset 1px 1px #d4d0c8, inset -2px -2px #808080, inset 2px 2px #fff, 2px 2px 3px #0005 !important }
.babyz-classic-menu button { color:#000 !important; cursor:default !important }
.babyz-classic-menu button:enabled:is(:hover, :focus-visible) { background:#0a246a !important; color:#fff !important; outline:none }
.babyz-classic-menu button:disabled { color:#808080 !important; text-shadow:1px 1px #fff }
.babyz-classic-menu hr { border:0; height:2px; margin:3px 2px; border-top:1px solid #808080; border-bottom:1px solid #fff }
@media (max-width:1055px) {
  html:not([data-reframed-desktop=true]) .house-menu > button { min-height:44px }
}
html[data-reframed-desktop=true], html[data-reframed-desktop=true] body {
  min-height:100dvh; background:#202020 }
html[data-reframed-desktop=true] body {
  display:flex; flex-direction:column; justify-content:center; overflow:hidden }
html[data-reframed-desktop=true] #babyz-house {
  --room-width:min(100vw, calc((100dvh - var(--bar-height) - var(--car-height, 0px)) * var(--room-w, 1024) / var(--room-h, 768))) !important;
  width:min(var(--room-width), 100vw); border:0 }
@media (max-width:540px) {
  #house-toolbar nav button { padding:2px 3px !important; font-size:11px !important; letter-spacing:-.02em }
  #house-toolbar > button[data-port-command] { width:20px; min-width:20px }
  #house-toolbar > button[data-port-command]:not([hidden]) ~ button[data-port-command] { margin-left:2px }
  .nd-window .house-field { grid-template-columns:minmax(0,1fr); gap:3px }
}
@media (max-width:440px) {
  #house-toolbar { padding:0 1px !important }
  #house-toolbar nav button { padding:2px 2px !important; font-size:10px !important; letter-spacing:-.03em }
  #house-toolbar > button[data-port-command] { width:18px; min-width:18px }
  #house-toolbar > button[data-port-command]:not([hidden]) ~ button[data-port-command] { margin-left:1px }
}
"""
VOICE_LINE = ('<div id="babyz-say" hidden><span>Say to <span id="babyz-say-one">the baby</span></span>'
              '<select id="babyz-say-to" aria-label="Say to" hidden><option value="">All babies</option></select> '
              '<button type="button" id="babyz-say-yes" hidden>Yes</button> '
              '<button type="button" id="babyz-say-no" hidden>No</button> '
              '<button type="button" id="babyz-say-shh" hidden>Shh</button> '
              '<select id="babyz-say-word" aria-label="Word to say" aria-describedby="babyz-say-progress" hidden></select> '
              '<button type="button" id="babyz-say-go" hidden>Say</button> '
              '<button type="button" id="babyz-teach" hidden>Teach with toy</button> '
              '<output id="babyz-say-progress" aria-live="polite"></output>'
              '<output id="babyz-lesson" aria-live="polite"></output>'
              '<span id="babyz-say-calls" role="group" aria-label="Call by name" hidden></span></div>'
              '<p id="babyz-voice" hidden>Press the microphone on the bar and talk to the baby. '
              '<button type="button" id="babyz-voice-options">Voice Commands...</button> '
              '<output id="babyz-voice-heard" aria-live="polite"></output></p>')
INSTRUCTIONS = ("Press House Navigation on the corner bar and pick a room in the house. "
                "The baby comes along. Drag the bar by its end to move it to another corner.")


def centred(rect: tuple[int, int, int, int], point: tuple[int, int]) -> tuple[int, int, int, int]:
    """SetDrawPoint moves a rectangle so that its middle, each sum halved toward zero, is the point
    (AlpoSprite::SetDrawPoint, VA 0x641f9e)."""
    left, top, right, bottom = rect
    dx, dy = point[0] - int((left + right) / 2), point[1] - int((top + bottom) / 2)
    return left + dx, top + dy, right + dx, bottom + dy


def house_layout(bar_frames: list[dict], house_frames: list[dict], width: int, height: int,
                 orientation: str | None = None) -> dict:
    """Where the button bar, its Nav button, the house and the house's buttons lie in a room of the given size."""
    # Without a saved position InitBBar_X1 puts the bar at the top left for a shell 1000 pixels wide or less or 680
    # high or less, and at the lower left otherwise (VA 0x651994-0x6519e0), and takes the frame of that name.
    if orientation is None:
        orientation = "LL" if larger_layout(width, height) else "TL"
    bar = bar_frames[named_frame(bar_frames, BAR_FILMSTRIP, orientation)]
    # set_draw_position (0x655ad7) offsets each upright bar out by 16 and up by 3. Lower bars move out by 3
    # and down by 16. The odd widths matter on the right, where the half is subtracted before centring.
    upright, right = orientation[0] == "T", orientation[1] == "R"
    w, h = bar["width"], bar["height"]
    x = w // 2 - (16 if upright else 3)
    y = h // 2 - 3 if upright else height - h // 2 + 16
    bar_rect = centred(bounds(bar), (width - x if right else x, y))
    # FixRects (0x651c96, 0x651fed, 0x652343, 0x652699) divides before doubling each grip dimension.
    gw, gh = (2 * (w // 3), 2 * (h // 15)) if upright else (2 * (w // 15), 2 * (h // 3))
    gx = bar_rect[2] - gw if upright != right else bar_rect[0]
    grip = (gx, bar_rect[1], gx + gw, bar_rect[1] + gh)
    nx, ny = NAV_OFFSET[orientation]
    pressed = (1, 0) if orientation == "TL" else (0, 0)
    nav = (bar_rect[0] + nx, bar_rect[1] + ny, bar_rect[0] + nx + NAV_BUTTON, bar_rect[1] + ny + NAV_BUTTON)
    # InitHouse_Nav measures the picture one pixel wider and taller than its frame and adds 10 for its margin
    # (calculate_house_background_area_data, VA 0x66cc22). Whole 32-pixel tiles cover that
    # (calculate_total_number_of_rows_and_columns, VA 0x66cd7a), and the picture lies in their middle, each half
    # truncated (VA 0x66c0b3).
    picture = house_frames[named_frame(house_frames, HOUSE_FILMSTRIP, "HouseNav")]
    pw, ph = picture["width"] + 1, picture["height"] + 1
    columns, rows = -(-(pw + 10) // HOUSE_TILE), -(-(ph + 10) // HOUSE_TILE)
    size = (columns * HOUSE_TILE, rows * HOUSE_TILE)
    offset = ((size[0] - pw) // 2, (size[1] - ph) // 2)
    # show_house_navigation_dialog (0x651585-0x651671) opens the house beside an upright bar or above
    # a lower one. Its buttons always keep their offsets from the picture.
    if upright:
        x = bar_rect[0] - 25 - size[0] // 2 if right else bar_rect[2] + 25 + size[0] // 2
        y = bar_rect[1] + size[1] // 2 + 25
    else:
        x = bar_rect[2] - 50 - size[0] // 2 if right else bar_rect[0] + 50 + size[0] // 2
        y = bar_rect[1] - size[1] // 2 - 5
    house = centred((0, 0, *size), (x, y))
    left, top = house[0] + offset[0], house[1] + offset[1]
    buttons = [(room, (left + x, top + y, left + x + bw, top + y + bh))
               for room, (x, y), (bw, bh), *_ in HOUSE_BUTTONS]
    return {"orientation": orientation, "bar": bar_rect, "grip": grip, "nav": nav, "pressed": pressed, "house": house,
            "size": size, "columns": columns, "rows": rows, "picture": offset, "buttons": buttons}


def frame_source(frame: dict, colors: list[str], size: tuple[int, int] | None = None) -> str:
    """The frame as a PNG, or its top-left part of the given size."""
    w, h = size or (frame["width"], frame["height"])
    pixels = [None] * (w * h)
    draw_frame(pixels, w, h, frame, -frame["left"], -frame["top"])
    return image_source(sprite_png({"width": w, "height": h, "indices": pixels}, colors))


def house_picture(frames: list[dict], layout: dict, colors: list[str]) -> str:
    """The house without its buttons: draw_tiles lays the corners, the edges and the middle (VA 0x66bfeb), then Draw
    puts the picture over them (VA 0x6701af). Each frame keeps its own size at the place it is drawn."""
    (w, h), columns, rows = layout["size"], layout["columns"], layout["rows"]
    right, bottom = (columns - 1) * HOUSE_TILE, (rows - 1) * HOUSE_TILE
    tiles = [("HouseNav_TL", 0, 0), ("HouseNav_TR", right, 0), ("HouseNav_BL", 0, bottom), ("HouseNav_BR", right, bottom)]
    tiles += [("HouseNav_T", HOUSE_TILE * (i + 1), 0) for i in range(columns - 2)]
    tiles += [("HouseNav_B", HOUSE_TILE * (i + 1), bottom) for i in range(columns - 2)]
    tiles += [("HouseNav_L", 0, HOUSE_TILE * (j + 1)) for j in range(rows - 2)]
    tiles += [("HouseNav_R", right, HOUSE_TILE * (j + 1)) for j in range(rows - 2)]
    tiles += [("HouseNav_Tile", HOUSE_TILE * (i + 1), HOUSE_TILE * (j + 1))
              for i in range(columns - 2) for j in range(rows - 2)]
    pixels = [None] * (w * h)
    for name, x, y in [*tiles, ("HouseNav", *layout["picture"])]:
        frame = frames[named_frame(frames, HOUSE_FILMSTRIP, name)]
        draw_frame(pixels, w, h, frame, x - frame["left"], y - frame["top"])
    return image_source(sprite_png({"width": w, "height": h, "indices": pixels}, colors))


def placed(rect: tuple[int, int, int, int], box: tuple[int, int, int, int]) -> str:
    """The style that puts a rectangle of the room at its place in a box of the room."""
    left, top, right, bottom = rect
    w, h = box[2] - box[0], box[3] - box[1]
    return (f"left:{100 * (left - box[0]) / w}%;top:{100 * (top - box[1]) / h}%;"
            f"width:{100 * (right - left) / w}%;height:{100 * (bottom - top) / h}%")


def rect_text(rect: tuple[int, int, int, int]) -> str:
    return ",".join(map(str, rect))


def banner_tips(library: PeFile) -> list[dict]:
    """Read the global cycle, keeping advice that applies to the browser controls."""
    if not any((r.kind, r.name) == ("TXT", "BCYCLE_GLOBAL") for r in library.resources):
        return []
    # One-based rows of the stock table. Leave out the Windows menus, retail downloads, screen
    # saver and unsupported actions. The first two rows give the same right-drag tip.
    supported = {1, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 17, 18, 19, 21, 23, 26, 29, 30, 31, 32,
                 34, 35, 36, 37, 38, 39, 41, 42, 43, 44, 46}
    requires = {6: "house-adopt-button", 9: "babyz-mic-button", 11: "babyz-mic-button"}
    for row in (12, 13, 14, 17, 18, 23, 26, 32, 42):
        requires[row] = "babyz-mic-button"
    for row in (19, 21, 38, 41):
        requires[row] = "house-camera-button"
    tips = []
    for row, line in enumerate(library.get("TXT", "BCYCLE_GLOBAL").decode("cp1252").splitlines(), 1):
        if row not in supported:
            continue
        tip = banner_row(line, f"BCYCLE_GLOBAL row {row}")
        tips.append({**tip, "needs": requires.get(row)})
    return tips


def adoption_certificate(game_dir: Path) -> str:
    """Dialog 2012 uses the program's certificate and pledge (0x51cc7a, 0x51a055)."""
    original = game_dir / EXECUTABLE
    if original.is_file():
        program = PeFile(original)
        if not any(r.kind == "2" and r.name == str(CERTIFICATE) for r in program.resources):
            return ""
        dib = program.get("2", str(CERTIFICATE))
        pledge = block_string(program.get("6", str(PLEDGE // 16 + 1)), PLEDGE)
    else:
        dib = (game_dir / BITMAPS / f"{CERTIFICATE}.dib").read_bytes()
        pledge = (game_dir / PLEDGE_FILE).read_text(encoding="utf-8")
    width, height, pixels, colors = indexed_bitmap(dib)
    src = image_source(png_image(width, height, pixels, colors))
    return f"""<dialog id="babyz-certificate" class="house-panel" aria-label="Adoption Certificate">
<div class="adoption-paper">
<img src="{src}" alt="Adoption Certificate" width="{width}" height="{height}">
<strong id="adoption-names"></strong>
<div id="adoption-portraits"></div>
<p id="adoption-pledge" data-format="{escape(pledge)}"></p>
<p id="adoption-date"></p>
</div>
<label class="house-field"><span>Your name</span>
<input id="adoption-caretaker" maxlength="64" autocomplete="off" placeholder="Optional, for this certificate only"></label>
<output id="adoption-error" role="alert"></output>
<form method="dialog" class="house-dialog-footer"><button id="adoption-cancel" autofocus>Don't Adopt</button>
<button type="button" id="adoption-confirm">Adopt</button></form>
</dialog>"""


def pickup_hands(library: PeFile, colors: list[str]) -> str:
    """The two hands closing and opening around a baby, shared by all the rooms."""
    if not any(r.kind == "FLH" and r.name == "HAND_X1" for r in library.resources):
        return ""
    frames = frames_of(library, "HAND_X1")
    strips = {}
    for name in ("RBLH", "RBRH", "RBLHBwd", "RBRHBwd"):
        first = named_frame(frames, "HAND_X1", name)
        group = frames[first:first + 14]
        if len(group) != 14 or any(frame["name"] for frame in group[1:]):
            raise AssetError("Incomplete Babyz pickup hand sequence")
        strips[name] = [{"src": frame_source(frame, colors), "width": frame["width"], "height": frame["height"]}
                        for frame in group]
    return f'<script type="application/json" id="babyz-pickup-hands">{json.dumps(strips)}</script>'


def support_hand(game_dir: Path) -> str:
    """Keep each frame's hotspot while helping a baby stand, stroking a baby or carrying a toy."""
    original = game_dir / EXECUTABLE
    program = PeFile(original) if original.is_file() else None
    if program:
        if not any(r.kind == "12" and r.name == str(SUPPORT_HAND.start) for r in program.resources):
            return ""
    elif not (game_dir / hand_path(SUPPORT_HAND.start)).is_file():
        return ""
    def cursor(number):
        if program:
            member = hand_resource(program.get("12", str(number)))
            raw = program.get("1", str(member))
        else:
            raw = (game_dir / hand_path(number)).read_bytes()
        frame = decode_cursor(raw)
        src = image_source(sprite_png(frame, ["000000", "ffffff"]))
        return {"src": src, "x": frame["hotspotX"], "y": frame["hotspotY"]}

    support = [cursor(n) for n in SUPPORT_HAND]
    petting = {n: cursor(n) for n in PETTING_HAND}
    grips = {"frames": {n: petting.get(n) or cursor(n) for n in TOY_HAND}, **TOY_GRIPS}
    return (f'<script type="application/json" id="babyz-support-hand">{json.dumps(support)}</script>'
            f'<script type="application/json" id="babyz-petting-hand">{json.dumps(petting)}</script>'
            f'<script type="application/json" id="babyz-toy-hands">{json.dumps(grips)}</script>')


def house_banner(library: PeFile, colors: list[str], width: int, height: int, *, voice: bool) -> str:
    # Floating room tips inside the bottom of the room frame use the shared Reframed white
    # lettering and dark outline (web/shared/browser-name-tags.js) instead of the opaque FONTBAR strip,
    # staying clear of the corner button bar when it rests in LL or LR.
    _ = (colors, width, height)
    cycle = banner_tips(library)
    if not voice:
        cycle = [tip for tip in cycle if tip["needs"] not in {"babyz-say-word", "babyz-mic-button"}]
    tips = escape(json.dumps(cycle, separators=(",", ":")))
    events = []
    if any((r.kind, r.name) == ("TXT", "BEVENT_GLOBAL") for r in library.resources):
        lines = library.get("TXT", "BEVENT_GLOBAL").decode("cp1252").splitlines()
        events = [banner_row(line, "BEVENT_GLOBAL") for line in lines[:4]]
    messages = escape(json.dumps(events, separators=(",", ":")))
    return (f'<div data-tips="{tips}" data-events="{messages}" id="house-banner" hidden aria-hidden="true">'
            '<span id="house-banner-label"></span></div>')


def house_controls(game_dir: Path, colors: list[str], width: int, height: int, language: str,
                   voice: bool = False, *, smaller_layout: bool = False) -> tuple[str, dict]:
    """The button bar with its House Navigation button and the house it opens, and their sounds. With `voice` the bar
    also holds the microphone button and its level meter, hidden until voice.mjs finds that the engine can run."""
    library = PeFile(game_dir / "Resource/BabyzRez.dll")
    bar_frames, house_frames = frames_of(library, BAR_FILMSTRIP), frames_of(library, HOUSE_FILMSTRIP)
    layout = house_layout(bar_frames, house_frames, width, height, "TL" if smaller_layout else None)
    house = layout["house"]

    def image(frame, x, y, box, attributes, limit=None):
        # DrawFilmstripImage draws the frame's top-left part at the corner of the rectangle it is given, no wider and
        # no higher than that rectangle (VA 0x4abd77-0x4abdf3).
        w, h = frame["width"], frame["height"]
        if limit:
            w, h = min(w, limit[0]), min(h, limit[1])
        rect = (x, y, x + w, y + h)
        return f'<img{attributes} style="{placed(rect, box)}" src="{frame_source(frame, colors, (w, h))}" alt="">'

    def bar_frame(name):
        return bar_frames[named_frame(bar_frames, BAR_FILMSTRIP, name)]

    # Keep the same button and image elements when the bar changes corner. The camera and microphone bind
    # directly to these elements and can already be active when a drag begins.
    def corner_data(face):
        corner = face["orientation"]
        box, button = face["bar"], face["nav"]
        pictures = []

        def overlay(name, x, y):
            frame = bar_frame(name)
            rect = (x, y, x + frame["width"], y + frame["height"])
            pictures.append((placed(rect, box), frame_source(frame, colors)))

        def square(offset):
            x, y = box[0] + offset[0], box[1] + offset[1]
            return x, y, x + NAV_BUTTON, y + NAV_BUTTON

        camera = square(CAMERA_BUTTON[corner])
        microphone = square(MIC_BUTTON[corner])
        # draw_button_bar (0x656414) draws the camera before Nav. Only Nav_TL_D has a pressed offset.
        overlay(corner, box[0], box[1])
        shortcuts = {}
        for name, (_, offsets) in SHORTCUTS.items():
            rect = square(offsets[corner])
            shortcuts[name] = [placed(rect, box), rect]
            for state in "LD":
                overlay(f"{name.title()}_{corner}_{state}", *rect[:2])
        for state in "LD":
            overlay(f"Pic_{corner}_{state}", *camera[:2])
        overlay(f"Nav_{corner}_L", *button[:2])
        px, py = face["pressed"]
        overlay(f"Nav_{corner}_D", button[0] + px, button[1] + py)
        if voice:
            for state in "LD":
                overlay(f"Mic_{corner}_{state}", *microphone[:2])
            mx, my = MIC_METER[corner]
            for step in range(1, 9):
                overlay(f"{METER_FRAMES[corner]}_{step}", box[0] + mx, box[1] + my)
        shell = (0, 0, width, height)
        return {"bar": placed(box, shell), "house": placed(face["house"], shell), "pictures": pictures,
                "grip": placed(face["grip"], box), "nav": [placed(button, box), button],
                "camera": [placed(camera, box), camera], "mic": [placed(microphone, box), microphone],
                "rooms": dict(face["buttons"]), **shortcuts}

    corners = {key: corner_data(house_layout(bar_frames, house_frames, width, height, key)) for key in NAV_OFFSET}
    first = corners[layout["orientation"]]
    attributes = [""]
    attributes += [f' data-shortcut="{name}" data-state="{state}" hidden' for name in SHORTCUTS for state in (1, 2)]
    attributes += [' data-camera-state="1" hidden', ' data-camera-state="2" hidden',
                   ' data-bar-state="1" hidden', ' data-bar-state="2" hidden']
    if voice:
        attributes += [' data-mic-state="lit" hidden', ' data-mic-state="pressed" hidden']
        attributes += [f' data-mic-level="{step}" hidden' for step in range(1, 9)]
    images = "".join(f'<img{attr} style="{style}" src="{source}" alt="">'
                     for attr, (style, source) in zip(attributes, first["pictures"], strict=True))

    def position(key):
        style, rect = first[key]
        return f'data-rect="{rect_text(rect)}" style="{style}"'

    microphone = (f'<button type="button" id="babyz-mic-button" aria-label="Microphone" aria-pressed="false" '
                  f'{position("mic")} hidden></button>' if voice else "")
    shortcuts = "".join(
        f'<button type="button" id="house-{name}-button" aria-label="{label}" aria-haspopup="dialog" '
        f'aria-controls="house-{name}" {position(name)}{" disabled" if name == "adopt" else ""}></button>'
        for name, (label, _) in SHORTCUTS.items())
    bar_html = (f'<div class="house-bar" style="{first["bar"]}">{images}'
                f'<button type="button" id="house-bar-grip" aria-label="Move button bar" '
                f'title="Drag to a corner or use the arrow keys" style="{first["grip"]}"></button>'
                f'<button type="button" id="house-camera-button" aria-label="Camera" aria-controls="babyz-camera" '
                f'{position("camera")} hidden></button>'
                f'<button type="button" id="house-nav-button" aria-label="House Navigation" aria-expanded="false" '
                f'aria-controls="house-nav" {position("nav")}></button>{shortcuts}{microphone}</div>')
    images, buttons = [], []
    for (room, rect), (_, _, size, lit_frame, pressed_frame, label) in zip(layout["buttons"], HOUSE_BUTTONS, strict=True):
        # The house's Draw gives each frame its button's rectangle (VA 0x6702b8), so of a larger frame, the Back Yard's
        # pressed one, only its top-left part shows.
        for state, name in ((1, lit_frame), (2, pressed_frame)):
            frame = house_frames[named_frame(house_frames, HOUSE_FILMSTRIP, name)]
            images.append(image(frame, rect[0], rect[1], house, f' data-house-state="{state}" data-room="{room}" hidden',
                                size))
        buttons.append(f'<button type="button" data-room="{room}" aria-label="{label}" data-rect="{rect_text(rect)}" '
                       f'style="{placed(rect, house)}"></button>')
    house_html = (f'<div class="house-nav" id="house-nav" role="group" aria-label="House" hidden '
                  f'style="{placed(house, (0, 0, width, height))}"><img style="inset:0;width:100%;height:100%" '
                  f'src="{house_picture(house_frames, layout, colors)}" alt="">' + "".join(images) + "".join(buttons) +
                  '</div>')
    controls = (f'<div class="house-controls" id="house-controls" hidden data-size="{width},{height}" '
                f'data-first-room="{FIRST_ROOM}" data-corner="{layout["orientation"]}">{bar_html}{house_html}'
                f'{house_banner(library, colors, width, height, voice=voice)}'
                f'{pickup_hands(library, colors)}'
                f'<script type="application/json" id="house-bar-corners">{json.dumps(corners)}</script></div>')
    # The bar's and the house's handlers play slot 0 of their sound lists (AlpoSprite::PlaySoundIndex through slot
    # +0x380 at VA 0x652d8d and 0x66b665). The camera plays its shutter.
    waves = game_dir / "Resource/BabyzSnd.dll"
    sounds = {key: sound_bank(library, PeFile(waves), language, name, actions) if waves.is_file() else {}
              for key, name, actions in (("bar", "SOUNDS_BBAR_X1", {"press": [0]}),
                                         ("house", "SOUNDS_HOUSENAV", {"press": [0]}),
                                         ("camera", "SOUNDS_GLOBAL", {"shutter": [CAMERA_SOUND]}))}
    sounds["intercom"] = sound_bank(library, library, language, "SOUNDS_CURSOR", INTERCOM_SOUNDS)
    sounds["petting"] = sound_bank(library, library, language, "SOUNDS_CURSOR", {"stroke": range(10, 14)})
    return controls, sounds


def house_baby(scene: str) -> str:
    """The room's scene with the baby's place in it, which the house page shows only where the player is."""
    marker = '<use id="room-entry-pose" '
    if scene.count(marker) != 1:
        raise AssetError("A room of the house page needs one place for the baby")
    return scene.replace(marker, '<use data-house-baby="" display="none" ')


def write_house_page(game_dir: Path, output: Path, *, hosted: bool = False, saved_baby: Path | None = None,
                     songs: Path | None = None, voice: bool = False, toy_placements_dir: Path | None = None,
                     adoption_code: str | None = None, baby_name: str | None = None,
                     smaller_layout: bool = False) -> None:
    """The seven rooms in the layout selected for the house, each as its own page prepares it, with one baby,
    one pose view and one set of storage controls. With `songs` the Family Room plays its records. With `voice` the
    page carries the game's voice words (voice_words.py). With `toy_placements_dir`, each room uses its own host
    file if present and otherwise keeps its first fill. A supplied code and name prepare a new baby for the page."""
    if adoption_code is not None and saved_baby is not None:
        raise AssetError("Choose either --adoption-code or --saved-baby")
    if (adoption_code is None) != (baby_name is None):
        raise AssetError("Supply --adoption-code and --baby-name together")
    adoption = new_baby(baby_name, adoption_code) if adoption_code is not None else None
    load_type = adoption.load_type if adoption else 0
    placements = {}
    cabinets = {}
    if toy_placements_dir is not None:
        for room, *_ in HOUSE_BUTTONS:
            path = toy_placements_dir / f"Host {room}'s AlpoInfo.lkv"
            if path.is_file():
                placements[room] = path
        for name in ("Fridge", "Freezer", "L", "M"):
            path = toy_placements_dir / f"C Kitchen_{name}_Cabinet.flm's Sprites.lkv"
            if path.is_file():
                cabinets[name] = path
        if not placements and not cabinets:
            raise AssetError("No room or Kitchen cabinet files found in --toy-placements-dir")
    rooms = []
    # The Kitchen comes first: its pose view also holds the high chair's frames, the Nursery's crib's and the Clothes
    # Closet's changing table's, and every room shows that one.
    write_kitchen_page(game_dir, None, saved_baby=saved_baby, house=rooms, crib=True, smaller_layout=smaller_layout,
                       toy_placements=placements.get("Kitchen"), fridge_placements=cabinets.get("Fridge"),
                       freezer_placements=cabinets.get("Freezer"), left_cabinet_placements=cabinets.get("L"),
                       middle_cabinet_placements=cabinets.get("M"), adoption=adoption, speech=voice)
    kitchen, pose_view, held_sounds = rooms[0]
    # A partial Kitchen can draw milk without the High Chair's feeding scripts. The Nursery also needs
    # the shared live bottle and the actions for suckling on the floor (entry-playback.mjs sucklesHeld).
    floor_bottle = ('id="bottle-audio"' in kitchen.scripts and 'id="bottle-live"' in kitchen.scene and
                    all(holds_frames(pose_view, group) for group in
                        ("suckle-a-", "suckle-b-", "music-3-16-", "music-16-3-", "walk-23-26-")) and
                    any(holds_frames(pose_view, group) for group in ("reach-24-3-", "crib-24-3-")))
    write_browser_preview(game_dir, None, play_nursery=True, saved_baby=saved_baby, house=rooms, pose_view=pose_view,
                          toy_placements=placements.get("Nursery"), load_type=load_type, smaller_layout=smaller_layout,
                          floor_bottle=floor_bottle)
    for room in ROOMS:
        write_room_page(game_dir, room, None, saved_baby=saved_baby, house=rooms, pose_view=pose_view, songs=songs,
                        toy_placements=placements.get(room), load_type=load_type, smaller_layout=smaller_layout)
    parts = {entry.parts.room: entry.parts for entry in rooms}
    sizes = {part.size for part in parts.values()}
    if len(sizes) != 1:
        raise AssetError("The rooms of the house page need one size")
    (width, height), = sizes
    nursery = PeFile(game_dir / NURSERY_MODULE)
    colors = indexed_bitmap(nursery.get("BMP", "NURSERY"))[3]
    language = next(r.language for r in nursery.resources if (r.kind, r.name) == ("BMP", "NURSERY"))
    controls, sounds = house_controls(game_dir, colors, width, height, language, voice, smaller_layout=smaller_layout)
    chest, chest_sounds = chest_view(game_dir, colors, width, height, language)
    if chest:
        sounds["chest"] = chest_sounds
        petz_case, petz_case_audio = petz_case_view(game_dir, language)
        if petz_case_audio:
            sounds["petzCase"] = petz_case_audio
    else:
        petz_case = ""
    frame_model = ""
    if hosted and (game_dir / "Resource/Toyz/Red Picture Frame.toy").is_file():
        frame = movable_toy_view(game_dir, width, height, colors, "Red Picture Frame", instance="-camera",
                                 center=(width // 2, height // 2))
        frame_model = f'<template id="babyz-photo-frame">{frame}</template>'
    save = None
    if saved_baby is not None:
        save = saved_baby.read_bytes()
        baby_name = saved_baby_identity(save)[0]
    order = [parts[room] for room, *_ in HOUSE_BUTTONS]
    sections = []
    for part in order:
        hidden = "" if part.room == FIRST_ROOM else " hidden"
        below = f'<div class="house-room-helpers" hidden aria-hidden="true">{part.below}</div>' if part.below else ""
        sections.append(f'<section class="house-room" data-room="{part.room}"{hidden}><p>{part.instructions}</p>\n'
                        f'<div class="room-viewport">{house_baby(part.scene)}</div>{below}</section>')
    named = f'<div class="house-sr-only"><p>Baby: {escape(baby_name)}</p></div>' if baby_name else ""
    # Travel selects the starting room. Storage then binds the camera before any room restores
    # its framed photos. Deferred modules can see the controls below the room sections.
    rooms_html = "\n".join(sections)
    # A meal or a nap can happen outside the room with the bottle or the crib.
    care = "&emsp;".join(part.care for part in order if part.care)
    stock_house = save is None and adoption is None
    data_file = game_dir / "baby.dat"
    outfits = adoption_catalog(data_file.read_text(encoding="cp1252")) if stock_house and data_file.is_file() else None
    storage = storage_panel(FIRST_ROOM, save, adoption.disliked_foods if adoption else (),
                            adoption.code.fatness if adoption else FRESH_CARE[1], adoption=adoption,
                            stock_house=stock_house, outfits=outfits, house=True)
    if stock_house:
        storage += adoption_certificate(game_dir)
    room_import = ("<p>To bring toys from the original game, choose File → Restore... and select a room file like "
                   "Host Attic's AlpoInfo.lkv in Resource/Keys. You can check the count before placing the toys.</p>"
                   if stock_house else "")
    first_start_panel = ("""
<dialog id="house-first-start" class="house-panel" aria-labelledby="house-first-start-title" aria-describedby="house-first-start-prompt">
<h2 id="house-first-start-title">Welcome Home</h2>
<div class="house-confirm-body"><span class="nd-msg-icon nd-icon1" aria-hidden="true"></span>
<p id="house-first-start-prompt">Your house is ready to explore. No baby is required to play — would you like to create your first baby now?</p></div>
<footer class="house-dialog-footer"><button type="button" id="house-first-start-create">Create a Baby...</button>
<form method="dialog"><button id="house-first-start-explore">Explore House First</button></form></footer>
</dialog>""" if stock_house else "")
    welcome_icon = image_source((SITE_ICONS / "icon-192.png").read_bytes())
    help_panels = f"""<dialog id="house-help" class="house-panel" aria-labelledby="house-help-title">
<h2 id="house-help-title">Playing in the <span id="house-help-room"></span></h2>
<p id="house-help-hints"></p>
<div id="babyz-progress"></div>
<p>Drag the baby to pick them up. To tickle, press an empty spot in the room and stroke the baby.
Hold a toy near the baby to offer it.</p>
<p>{INSTRUCTIONS} A baby resting in the crib stays in the Nursery.</p>
<p>On a touch screen, use the touch bar's Lift / right-click button (or hold a finger still for half a second) to lift a baby during standing practice or without taking off clothes, choose a photo for a picture frame, or replay a finished song on the Record Player. Pinch or use the Zoom controls to magnify the room, and tap the camera with a second finger to take a photo while holding a baby or toy.</p>
<p>Use File → Back Up... to keep a copy of your family and rooms. Choose File → Restore... to bring them back.</p>
{room_import}
<form method="dialog" class="house-dialog-footer"><button autofocus>Close</button></form></dialog>
<dialog id="babyz-welcome-dialog" class="house-panel" aria-labelledby="babyz-welcome-title">
<h2 id="babyz-welcome-title">Welcome to Babyz Reframed</h2>
<img id="babyz-welcome-logo" src="{welcome_icon}" alt="">
<button id="babyz-welcome-play" type="button">Play</button>
</dialog>{first_start_panel}
<dialog id="house-cleanup" class="house-panel" aria-labelledby="house-cleanup-title" aria-describedby="house-cleanup-prompt">
<h2 id="house-cleanup-title">Clean Up Toyz</h2>
<div class="house-confirm-body"><span class="nd-msg-icon nd-icon2" aria-hidden="true"></span>
<p id="house-cleanup-prompt">Clean up the <strong id="house-cleanup-room"></strong>?
Loose toys and clothing will be put away.</p></div>
<div class="house-cleanup-checks">
<label class="house-check"><input type="checkbox" id="house-cleanup-keep-walls"><span>Keep Items Hung On Walls</span></label>
<label class="house-check"><input type="checkbox" id="house-cleanup-keep-ledges"><span>Keep Items On Ledges</span></label>
</div>
<form method="dialog" class="house-dialog-footer"><button type="button" id="house-cleanup-confirm">Clean Up</button> <button data-cleanup-cancel autofocus>Cancel</button></form>
</dialog>
<dialog id="house-web" class="house-panel" aria-labelledby="house-web-title">
<h2 id="house-web-title">Babyz on the Web</h2>
<p id="house-web-games" hidden><a href="/games/">Choose another game</a></p>
<p>External links open in a new tab.</p>
<p><a href="https://github.com/PetzReframed/Reframed/tree/main/docs/babyz" target="_blank" rel="noreferrer">Babyz guide</a></p>
<p><a href="https://github.com/PetzReframed/Reframed" target="_blank" rel="noreferrer">Reframed project</a></p>
<p><a href="https://discord.com/invite/6YS8SAqZsV" target="_blank" rel="noreferrer">Discord</a></p>
<form method="dialog" class="house-dialog-footer"><button autofocus>Close</button></form></dialog>"""
    babies = '<button type="button" popovertarget="house-babies-menu">Babyz</button>' if stock_house else ""
    babies_menu = ("""<div popover id="house-babies-menu" class="house-menu" role="menu" aria-label="Babyz">
<hr id="house-babies-quick-sep" class="house-menu-sep" hidden>
<button type="button" id="house-adopt-open" role="menuitem" aria-haspopup="dialog" aria-controls="house-adopt" disabled>Create a Baby...</button>
<button type="button" id="house-playmates-open" role="menuitem" aria-haspopup="dialog" aria-controls="house-playmates-dialog" disabled>Play Together...</button>
<button type="button" id="house-grandma-open" role="menuitem" aria-haspopup="dialog" aria-controls="house-grandma-dialog">Grandma's House...</button>
<button type="button" id="house-rename-baby-open" role="menuitem" aria-haspopup="dialog" aria-controls="house-rename-dialog" disabled>Rename Baby...</button>
</div>""" if stock_house else "")
    voice_state = VOICE_LINE if voice else ""
    tools_rows = []
    if petz_case:
        tools_rows.append('<button type="button" id="house-toy-case-open" role="menuitem" aria-haspopup="dialog" aria-controls="house-toy-case">Toy Case...</button>')
    tools = '<button type="button" popovertarget="house-tools-menu">Tools</button>' if tools_rows else ""
    tools_menu = (f'<div popover id="house-tools-menu" class="house-menu" role="menu" aria-label="Tools">\n'
                  + "\n".join(tools_rows) + "\n</div>" if tools_rows else "")
    if hosted and stock_house:
        pose_view = hosted_stock_pose_view(pose_view)
    main = f"""<main id="babyz-house" style="--room-w:{width}; --room-h:{height}; --room-width:min({width}px, calc((100svh - var(--bar-height) - var(--car-height, 0px) - 4px) * {width} / {height}))">
<header id="house-toolbar"><nav aria-label="Game">
<button type="button" popovertarget="house-files">File</button>
<button type="button" popovertarget="house-settings">Options</button>
{babies}{tools}<button type="button" popovertarget="house-scene-menu">Scene</button>
<button type="button" popovertarget="house-web-menu">Web</button>
<button type="button" popovertarget="house-help-menu">Help</button>
</nav><h1 id="house-room" class="house-sr-only">{FIRST_ROOM}</h1>
</header>
<div popover id="house-settings" class="house-menu" role="menu" aria-label="Options">
<button type="button" id="house-options-button" role="menuitem" aria-haspopup="dialog" aria-controls="house-options">General Options...</button>
<button type="button" id="babyz-sound-options" role="menuitem">Sound Options...</button>
<button type="button" id="babyz-options-voice-commands" role="menuitem" hidden>Voice Commands...</button>
<button type="button" id="babyz-behavior-options" role="menuitem">Behavior Options...</button>
<button type="button" id="babyz-keybind-options" role="menuitem">Keybind Options...</button>
<button type="button" id="babyz-online-options" role="menuitem" hidden>Online Options...</button>
<hr class="house-menu-sep">
<button type="button" id="babyz-debug-options" role="menuitem">Debug Options...</button>
<hr class="house-menu-sep">
<button type="button" id="house-cleanup-button" role="menuitem" aria-haspopup="dialog" aria-controls="house-cleanup">Clean Up Toyz...</button>
</div>
{babies_menu}{tools_menu}<div popover id="house-scene-menu" class="house-menu" role="menu" aria-label="Scene"></div>
<div popover id="house-web-menu" class="house-menu" role="menu" aria-label="Web"></div>
<div popover id="house-help-menu" class="house-menu" role="menu" aria-label="Help">
<button type="button" id="house-help-open" role="menuitem" aria-haspopup="dialog" aria-controls="house-help">Babyz Help...</button>
<button type="button" id="house-report-bug" role="menuitem" hidden>Report a Bug...</button>
<hr class="house-menu-sep">
<button type="button" id="house-welcome-open" role="menuitem" aria-haspopup="dialog" aria-controls="babyz-welcome-dialog" hidden>Welcome...</button>
<hr class="house-menu-sep">
<button type="button" id="house-about-open" role="menuitem">About...</button>
<button type="button" id="house-licence-open" role="menuitem" hidden>Licence...</button>
<button type="button" id="house-help-guide" role="menuitem">Babyz Guide</button>
</div>
{module_script(HOUSE_MODULE)}{module_script(STORAGE_MODULE)}
{rooms_html}
{named}<output id="house-cleanup-status" class="house-sr-only" aria-live="polite"></output>
{storage}{book_artwork(game_dir)}{photo_palette(colors)}
{help_panels}<div id="house-internal-state" hidden aria-hidden="true">{care}{voice_state}<output id="baby-touch" aria-live="polite"></output></div>
{frame_model}{chest}{petz_case}{controls}{pose_view}</main>"""
    data, scripts = "".join(part.data for part in order), "".join(part.scripts for part in order)
    data += movable_dolls(game_dir, colors, {name for part in order for name in part.dolls})
    lines = "\n".join(part.lines for part in order if part.lines)
    voice_data = ""
    if voice:
        # The words are data the page reads, so no "<" of theirs may end the element early.
        words = json.dumps(voice_words(game_dir)).replace("<", "\\u003c")
        voice_data = f'<script type="application/json" id="babyz-voice-words">{words}</script>'
    tail = f"""{data}<script type="application/json" id="held-audio" data-diaper-status="0">{json.dumps(held_sounds)}</script>
<script type="application/json" id="house-audio">{json.dumps(sounds)}</script>{voice_data}{support_hand(game_dir)}
<script>
{play_foley("Babyz")}
const heldSounds = JSON.parse(document.getElementById("held-audio").textContent);
document.addEventListener("babyz-held-cue-24", event => playFoley(heldSounds, event.detail.group, event.detail.slot, "pets"));
document.addEventListener("babyz-held-scuffle", event => playFoley(heldSounds.scuffle ?? {{}}, event.detail, undefined, "pets"));
const houseSounds = JSON.parse(document.getElementById("house-audio").textContent);
document.addEventListener("babyz-house-bar-press", () => playFoley(houseSounds.bar, "press", 0, "interface"));
document.addEventListener("babyz-house-room-press", () => playFoley(houseSounds.house, "press", 0, "interface"));
document.addEventListener("babyz-camera-shutter", () => playFoley(houseSounds.camera, "shutter", 0, "interface"));
document.addEventListener("babyz-chest-sound", event =>
  playFoley(houseSounds.chest?.[event.detail.name] ?? {{}}, event.detail.sound, event.detail.index));
document.addEventListener("babyz-petz-case-sound", event =>
  playFoley(houseSounds.petzCase?.[event.detail.bank] ?? {{}}, event.detail.sound, event.detail.index));
document.addEventListener("babyz-crib-intercom", event =>
  playFoley(houseSounds.intercom, event.detail.sound, event.detail.index, "pets"));
document.addEventListener("babyz-petting-sound", event =>
  playFoley(houseSounds.petting, "stroke", event.detail.index));
{lines}
</script>{scripts}"""
    # The voice module binds the bar that travel placed into the room, then classic-ui dresses the menus and dialogs.
    if voice:
        tail += module_script(VOICE_MODULE)
    tail += module_script(CLASSIC_UI_MODULE)
    page = room_page("Babyz Reframed", width, main, tail, (*HOUSE_MODULES, VOICE_MODULE) if voice else HOUSE_MODULES,
                     extra_head=house_head(stock_house=stock_house), extra_style=HOUSE_STYLE)
    if hosted:
        write_hosted_nursery(page, output, start_page=True)
    else:
        with output.open("x", encoding="utf-8") as file:
            file.write(page)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--hosted", action="store_true",
                        help="Prepare a static HTTP directory with separately cacheable resources")
    parser.add_argument("--game-dir", type=Path, default=os.getenv("BABYZ_GAME_DIR") or None,
                        help="Use an installation instead of rebuilding resources/babyz (or set BABYZ_GAME_DIR)")
    parser.add_argument("--smaller-layout", action="store_true",
                        help="Use the smaller starting arrangements and upright button bar over the full backdrops")
    identity = parser.add_mutually_exclusive_group()
    identity.add_argument("--saved-baby", type=Path, help="Open the house with a local .baby")
    identity.add_argument("--adoption-code",
                          help="Prepare one baby from an original code. For twins, use the same code with "
                               "distinct names and output files.")
    parser.add_argument("--baby-name", help="Name to show with --adoption-code")
    parser.add_argument("--toy-placements-dir", type=Path,
                        help="Read saved rooms and all four Kitchen cabinets from this directory of original .lkv files")
    parser.add_argument("--songs", type=Path,
                        help="Play the Family Room's records with the songs tools/babyz/render_songs.mjs rendered here")
    parser.add_argument("--voice", action="store_true",
                        help="Carry the game's voice words, its global list and the toys' lists, in the page and put "
                             "the microphone on the bar")
    args = parser.parse_args()
    try:
        if args.game_dir is None:
            from tools.babyz.assets.build import source_directory
            args.game_dir = source_directory()
        write_house_page(args.game_dir, args.output, hosted=args.hosted, saved_baby=args.saved_baby, songs=args.songs,
                         voice=args.voice, toy_placements_dir=args.toy_placements_dir,
                         adoption_code=args.adoption_code, baby_name=args.baby_name, smaller_layout=args.smaller_layout)
    except (OSError, AssetError, ValueError) as exc:
        parser.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()
