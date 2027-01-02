"""Write a self-contained, interactive Nursery scene from a local Babyz installation."""

import argparse
from base64 import b64encode
from contextlib import suppress
from hashlib import sha256
from html import escape
import json
import os
import re
import struct
from pathlib import Path, PureWindowsPath
from typing import NamedTuple

from server.petz.assets import AssetError, PeFile
from server.petz.audio import decode_wave
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from server.petz.textures import indexed_bitmap, png_image
from server.petz.ui_assets import sprite_png
from tools.babyz.adoption import APPEARANCES
from tools.babyz.clothing import CACHE_END, KINDS, RECORD_SIZE, WHITE_DIAPER, AddedGarment, Garment, saved_clothes
from tools.babyz.doll_model import doll_model, has_doll_actions, toy_model
from tools.babyz.milk_materials import toy_materials
from tools.babyz.hosted_nursery import write_hosted_nursery
from tools.babyz.nursery_crib import CRIB_SOUNDS, crib_attribute, crib_toy_attribute, energy_output
from tools.babyz.nursery_inventory import NURSERY_MODULE, WINDOW_FOLEY_SLOTS, sound_paths
from tools.babyz.nursery_picture import draw_framed_picture, frame_photo
from tools.babyz.nursery_preview import (ALL_DOLLS, BOOK_LESSONS, BOOK_SPREADS, CRIB_FRONT, DOLLS, PICTURE_BOOKS,
                                        RESTING_3D_TOYS, STARTUP_PROPS, centering_offset, draw_frame,
                                        draw_red_picture_frame, draw_resting_toys, draw_shapes,
                                        first_fill_points, named_frame, posed_3d_toys, resting_2d_toy, resting_3d_toy,
                                        saved_frame_offset, toy_filmstrip)
from tools.babyz.page_modules import (DOLL_MODULE, LIVE_MODULE, ROOM_MODULES, SAVE_COPY_MODULE, SPEECH_MODULE, STORAGE_MODULE,
                                      import_map, inline_module, module_script)
from tools.babyz.pose_preview import entry_center_overlay, entry_pose_view
from tools.babyz.restored_toys import (RESTORED_ADJECTIVES, RESTORED_DOLLS, RESTORED_RATTLES, SURPRISE_BOX_GROUPS,
                                       SURPRISE_BOX_SOUNDS, SURPRISE_LID_GROUPS, SURPRISE_LID_SOUNDS, SURPRISE_TOYS,
                                       restored_skeleton, restored_source_module, surprise_frames)
from tools.babyz.petz_shared_toys import (composite_rgba_framed_picture, petz_frames_of,
                                          petz_propeller_plane_sounds, petz_toy_groups_and_attrs)
from tools.babyz.room_inventory import catalogue
from tools.petz.assets import sounds_flac
from tools.petz.assets.kinds.surface_maps import decode as decode_surface_map


def image_source(png: bytes) -> str:
    return "data:image/png;base64," + b64encode(png).decode("ascii")


def frame_source(frame: dict, colors: list[str]) -> str:
    if "png" in frame:
        return image_source(frame["png"])
    w, h = frame["width"], frame["height"]
    pixels = [None] * (w * h)
    draw_frame(pixels, w, h, frame, -frame["left"], -frame["top"])
    return image_source(sprite_png({"width": w, "height": h, "indices": pixels}, colors))


def saved_window_states(data: bytes) -> dict[str, bool]:
    """Read the two Nursery values written by the reference build from a .reg export."""
    try:
        text = data.decode("utf-16") if data.startswith((b"\xff\xfe", b"\xfe\xff")) else data.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = data.decode("cp1252", errors="surrogateescape")
    roots = (r"HKEY_LOCAL_MACHINE\SOFTWARE", r"HKEY_CURRENT_USER\Software\Classes\VirtualStore\MACHINE\SOFTWARE")
    sections = {f"[{root}\\{view}PF.Magic\\Babyz\\1.00.00]".casefold()
                for root in roots for view in ("", "WOW6432Node\\")}
    selected = found = False
    states = {}
    for line in text.splitlines():
        line = line.strip().casefold()
        if line.startswith("["):
            selected = line in sections
            found |= selected
        elif selected:
            name, _, value = line.partition("=")
            for side in ("L", "R"):
                if name != f'"Area Nursery\'s Bi State Alpo {side}_Wind\'s State"'.casefold():
                    continue
                match = re.fullmatch(r"hex:(0[01]),00,00,00", value)
                if not match:
                    raise AssetError(f"Invalid Nursery {side}_Wind binary state")
                key = f"NURSERY_{side}_WIND"
                state = match[1] == "01"
                if key in states and states[key] != state:
                    raise AssetError(f"Conflicting Nursery {side}_Wind settings in the registry export")
                states[key] = state
    if not found:
        raise AssetError("No Babyz 1.00.00 settings key in the registry export")
    return states


def save_copy_panel() -> str:
    """The renaming form. Its module comes from the page's import map (ROOM_MODULES), shared with the storage."""
    return f"""<details><summary>Export a renamed .baby file</summary>
<form id="baby-save-copy"><label>Local baby file <input name="file" type="file" accept=".baby" required></label>
<label>Baby name <input name="babyName" maxlength="255" required disabled></label>
<button name="save" disabled>Download renamed copy</button> <output aria-live="polite"></output></form></details>
{module_script(SAVE_COPY_MODULE)}"""


def sound_options(house: bool) -> str:
    """General Options on the house page. A single room has only sound settings."""
    sounds = """<label class="house-check"><input id="babyz-sounds" type="checkbox" checked> Babyz Sounds On</label>
<label class="house-check"><input id="babyz-area-sounds" type="checkbox" checked> Play Area Sounds</label>
<label class="house-check"><input id="babyz-front-sounds" type="checkbox"> Play Sound Effects Only if Front Window</label>"""
    if not house:
        return f'<details class="sound-options"><summary>Sound Options</summary>{sounds}</details>'
    return """<dialog id="house-options" class="house-panel" aria-labelledby="house-options-title">
<h2 id="house-options-title">General Options</h2>
<form method="dialog" id="house-options-form">
<div class="house-options-columns">
<div class="house-options-column">
<fieldset id="house-options-gameplay"><legend>Gameplay</legend>
<div id="house-options-speed"></div>
<label class="house-check"><input id="house-name-tags" type="checkbox"> Draw Name Tags On Babyz</label>
</fieldset>
<fieldset id="house-options-help-group"><legend>Help</legend>
<label class="house-check"><input id="house-tips" type="checkbox" checked> Show On-Screen Tips</label>
<label class="house-check" id="house-voice-feedback-row"><input id="house-voice-feedback" type="checkbox"> Show Voice Command Feedback</label>
</fieldset>
<fieldset id="house-options-camera-group"><legend>Camera</legend>
<div id="house-options-camera"></div>
</fieldset>
</div>
<div class="house-options-column">
<fieldset id="house-options-display"><legend>Display</legend>
<label class="house-check"><input id="house-fps-overlay" type="checkbox"> Show FPS / TPS Overlay</label>
</fieldset>
<fieldset id="house-options-intro"><legend>Intro</legend>
<label class="house-check"><input id="house-skip-intro" type="checkbox"> Skip The Intro</label>
</fieldset>
<fieldset id="house-options-backups"><legend>Backups</legend>
<label class="house-check"><input id="house-backup-reminders" type="checkbox" checked> Backup Reminders</label>
</fieldset>
<fieldset id="house-options-chest-group"><legend>Choose A ToyChest</legend>
<div id="house-options-chest"></div>
</fieldset>
</div>
</div>
<footer class="house-dialog-footer"><button type="submit">OK</button>
<button type="button" id="house-options-cancel">Cancel</button>
<button type="button" id="house-options-help-toggle" aria-expanded="false" aria-controls="house-options-help-note">Help</button></footer>
<div id="house-options-help-note" class="house-help-note" hidden>
<p>Changes in General Options take effect right away. Press OK, Escape or the close button to keep them, or Cancel to restore how the window opened.</p>
<p>Game Speed slows, speeds up or pauses the house for this session. Draw Name Tags On Babyz shows each baby's name above its head. Per-room switches like Turn Off Bubbles live in the Scene menu.</p>
<p>Turn off tips to hide the rotating messages. Show Voice Command Feedback displays the words the speech engine heard at the top of the room. Sound levels live in Options &gt; Sound Options.</p>
<p>Auto Save Photos puts each picture in the Picture Gallery without asking. Show FPS / TPS Overlay adds a live frame and update rate readout to the menu bar.</p>
<p>Skip The Intro opens straight into the house on launch; you can still open Welcome from the Help menu. Backup Reminders periodically offers a one-click household ZIP download. Turn on Use Petz Reframed Carrying Case to use the Petz Carrying Case with its searchable toy shelves and Petz door; Case skins and Button Colors are shared with Petz Reframed in File &gt; File Manager &gt; Skinz.</p></div></form></dialog>"""


def storage_panel(room: str, save: bytes | None, disliked_foods: tuple[int, ...] = (),
                  initial_fatness: int | None = None, *, adoption=None, diaper_status: int | None = None,
                  stock_house: bool = False, outfits: dict | None = None, house: bool = False) -> str:
    """Back Up and Restore in the page's text, the Picture Gallery button and its dialog, shown only where the page
    keeps photos (web/babyz/photos.mjs, babyz/photos-and-baby-book.md), and the save the page was prepared with, kept
    by its SHA-256 (web/babyz/storage-page.mjs, babyz/storage.md)."""
    baby = download = development = naming = ""
    accept = ".zip,application/zip"
    if save is not None:
        # save_layout uses this module's framing readers. Authorize diaper and illness writes only
        # when the full record, any dependent and the portraits agree (babyz/save-layout.md).
        from tools.babyz.save_layout import save_layout

        info = saved_development(saved_body_and_portraits(save)[0])
        initial_fatness = info.initial_fatness if info else None
        if info is not None:
            development = f' data-development="{",".join(map(str, info.stages))}"'
            if info.sick is not None:
                development += f' data-initial-sick="{int(info.sick)}"'
                if info.spots is not None:
                    development += f' data-initial-spots="{info.spots}"'
            preferences = info.preferences
            if preferences is not None:
                disliked_foods = preferences.disliked_foods
                development += f' data-favorite-food="{preferences.current_food}"'
                if preferences.favorite_foods:
                    development += f' data-favorite-foods="{",".join(map(str, preferences.favorite_foods))}"'
                development += (f' data-favorite-toy="{preferences.current_toy}"'
                                f' data-favorite-toy-time="{preferences.toy_time}"')
                if preferences.favorite_toys:
                    development += f' data-favorite-toys="{",".join(map(str, preferences.favorite_toys))}"'
                if preferences.disliked_toys:
                    development += f' data-disliked-toys="{",".join(map(str, preferences.disliked_toys))}"'
        try:
            layout = save_layout(save)
        except AssetError:
            pass  # The shorter read-only path can still supply the initial values.
        else:
            lists_at = layout["careAndPreferences"].start + 9
            development += f' data-spot-lists="{lists_at}" data-words-at="{layout["words"].start}"'
            # PetzInfo::StreamOut (0x601794) keeps both names even under a jumper.
            names = layout["careAndPreferences"].stop - 256
            # Use only the same paired appearance caches the live page dresses (matching_saved_appearance).
            first = layout["appearanceAndClothing"].start + 9
            second = save.index(CACHE_END, first) + len(CACHE_END)
            if save.startswith(b"[Texture List]", first) and save.startswith(save[first:second], second):
                records = second + (second - first) + 4
                development += f' data-wardrobe-at="{records},{names}"'
            for kind, start in (("diaper", names), ("socks", names + 128)):
                name, end, _ = save[start:start + 128].partition(b"\0")
                if end and name:
                    with suppress(UnicodeDecodeError):
                        garment = name.decode("cp1252")
                        if garment.isprintable():
                            development += f' data-last-{kind}="{escape(garment)}"'
            # The first of ten goal attitudes, after the sprite attitudes. Feeding reads
            # this DataValue's base and drift (babyz/feeding.md). A fixed value never decays.
            at = layout["attitudes"].stop - 10 * 23
            value, fixed, drift, rate = struct.unpack_from("<i4xB6xii", save, at)
            if (0 <= value <= 100 and fixed in (0, 1) and abs(drift) <= 100
                    and (fixed or not drift or 0 < rate <= 0xffffffff // 60)):
                development += f' data-trait-zero="{value},{drift},{0 if fixed or not drift else rate}"'
        accept += ",.baby"
        record = {"id": sha256(save).hexdigest(), "save": b64encode(save).decode("ascii")}
        baby = f'<script type="application/json" id="babyz-saved-baby">{json.dumps(record)}</script>'
        download = '<button type="button" id="babyz-download-baby" disabled>Download .baby</button>'
    # Even a private page can restore a stock house ZIP. Only this baby's record can
    # select the first baby by omitting babyz:house-baby.
    house_first = sha256(b"Babyz Reframed stock house").hexdigest()
    if stock_house:
        accept += ",.lkv"
        development += f' data-adoption-id="{house_first}" data-adoption-name="Baby"'
        # baby.dat gives the appearances in code order and uses a different outfit list for each sex.
        options = ['<option value="">Default (CU)</option>']
        for sex, suffixes in (("Boy", ("B", "BX")), ("Girl", ("G", "GX"))):
            choices = (name for name in APPEARANCES if name.endswith(suffixes))
            options.extend(f'<option value="{name}">{sex} {index} ({name})</option>'
                           for index, name in enumerate(choices, 1))
        download = ('<button type="button" id="babyz-download-baby" hidden disabled>Download .baby</button>'
                    '<button type="button" id="babyz-download-portrait" hidden disabled>Download with new picture...</button>'
                    '<button type="button" id="babyz-restore-adoption" hidden disabled '
                    'title="Restore this baby’s progress from a household ZIP. Save a first baby before backing up.">'
                    'Restore this baby from ZIP...</button>'
                    '<input hidden id="babyz-restore-adoption-file" type="file" accept=".zip,application/zip">'
                    '<button type="button" id="babyz-download-adoption" hidden disabled '
                    'title="Save this baby’s name, appearance, care, clothes and learning in a Babyz Reframed file. '
                    'Books, photos and other babies stay here.">Download adoption</button>'
                    '<button type="button" id="babyz-export-baby" hidden disabled '
                    'title="Create an experimental solo file for the original game.">Export .baby...</button>')
        outfits_script = ""
        if outfits:
            catalog = json.dumps(outfits, separators=(",", ":")).replace("<", "\\u003c")
            outfits_script = f'<script type="application/json" id="babyz-outfits">{catalog}</script>'
        naming = f"""<dialog id="house-adopt" class="house-panel" aria-labelledby="house-adopt-title">
<h2 id="house-adopt-title">Create a Baby</h2>
<form id="house-adopt-form">
<div class="babyz-creator-studio">
<div class="babyz-creator-preview-col">
<div class="house-portrait-box babyz-creator-stage"><canvas id="house-adopt-portrait" width="220" height="210" hidden aria-hidden="true"></canvas></div>
<div class="babyz-creator-turn-bar">
<button type="button" id="babyz-creator-turn-left" title="Turn left" aria-label="Turn left">&#x25C0;</button>
<input type="range" id="babyz-creator-yaw" min="-128" max="127" value="-24" aria-label="Turn baby">
<button type="button" id="babyz-creator-turn-reset" title="Reset angle" aria-label="Reset angle">&#x27F3;</button>
<button type="button" id="babyz-creator-turn-right" title="Turn right" aria-label="Turn right">&#x25B6;</button>
</div>
<div class="babyz-creator-stage-selects">
<label class="house-field"><span>Pose</span><select id="babyz-creator-pose">
<option value="sitting">Sitting</option>
<option value="closeup">Close-Up</option>
<option value="standing">Standing</option>
<option value="crawling">Crawling</option>
<option value="reaching">Reaching</option>
</select></label>
<label class="house-field"><span>Mood</span><select id="babyz-creator-expression">
<option value="happy">Happy</option>
<option value="curious">Curious</option>
<option value="wink">Playful Wink</option>
<option value="sleepy">Sleepy</option>
<option value="cheeky">Cheeky</option>
</select></label>
<label class="house-field"><span>Backdrop</span><select id="babyz-creator-backdrop">
<option value="cream">Warm Cream</option>
<option value="sky">Nursery Sky</option>
<option value="mint">Soft Mint</option>
<option value="classic">Classic Gray</option>
</select></label>
</div>
<div class="babyz-creator-quick-row">
<button type="button" id="babyz-creator-randomize">Randomize Baby</button>
<button type="button" id="babyz-creator-reset">Reset Look</button>
</div>
</div>
<div class="babyz-creator-controls-col">
<div class="babyz-creator-tabbar-wrap">
<div class="classic-tabs" role="tablist" aria-label="Baby customization">
<button type="button" class="classic-tab-btn is-active" role="tab" aria-selected="true" data-creator-tab="basics">Basics</button>
<button type="button" class="classic-tab-btn" role="tab" aria-selected="false" data-creator-tab="body">Body &amp; Face</button>
<button type="button" class="classic-tab-btn" role="tab" aria-selected="false" data-creator-tab="hair">Hair &amp; Eyes</button>
<button type="button" class="classic-tab-btn" role="tab" aria-selected="false" data-creator-tab="outfit">Outfit</button>
<button type="button" class="classic-tab-btn" role="tab" aria-selected="false" data-creator-tab="advanced">Advanced</button>
</div>
</div>
<div class="classic-tab-body nd-scroll" role="tabpanel" data-creator-panel="basics">
<fieldset><legend>Identity &amp; Heritage</legend>
<div class="babyz-creator-name-row">
<label class="house-field"><span>Name</span><input id="house-adopt-name" maxlength="255" required autofocus placeholder="Enter baby's name"></label>
<button type="button" id="babyz-creator-random-name" title="Suggest a name">Suggest</button>
</div>
<label class="house-field"><span>Filter</span><select id="babyz-creator-gender">
<option value="all">All Babies</option>
<option value="girl">Girls</option>
<option value="boy">Boys</option>
</select></label>
<label class="house-field"><span>Heritage</span><select id="house-adopt-appearance">{"".join(options)}</select></label>
<div class="house-inline-action"><button type="button" id="house-adopt-variation">Another Look</button></div>
<label class="house-field"><span>Voice</span><select id="babyz-creator-voice">
<option value="0">Surprise Me</option>
<option value="1">Voice 1 — Sweet &amp; Curious</option>
<option value="2">Voice 2 — Gentle &amp; Shy</option>
<option value="3">Voice 3 — Lively &amp; Bold</option>
</select></label>
</fieldset>
<fieldset><legend>Siblings</legend>
<label class="house-check"><input type="checkbox" id="babyz-creator-twins"><span>Adopt Identical Twins</span></label>
<label class="house-field" hidden><span>Twin's name</span><input id="babyz-code-twin" maxlength="255" placeholder="Enter twin's name"></label>
</fieldset>
</div>
<div class="classic-tab-body nd-scroll" role="tabpanel" data-creator-panel="body" hidden>
<fieldset><legend>Skin Tone</legend>
<div id="babyz-creator-skin-swatches" class="creator-swatch-grid" role="group" aria-label="Skin tone"></div>
</fieldset>
<fieldset><legend>Proportions</legend>
<label class="creator-slider-row"><span>Chubbiness</span><input type="range" id="babyz-creator-fatness" min="0" max="100" value="50"><span id="babyz-creator-fatness-val">50</span></label>
<label class="creator-slider-row"><span>Head Scale</span><input type="range" id="babyz-creator-head-scale" min="75" max="130" value="100"><span id="babyz-creator-head-scale-val">100%</span></label>
<label class="creator-slider-row"><span>Body Scale</span><input type="range" id="babyz-creator-body-scale" min="80" max="120" value="100"><span id="babyz-creator-body-scale-val">100%</span></label>
<label class="creator-slider-row"><span>Feet Scale</span><input type="range" id="babyz-creator-feet-scale" min="75" max="130" value="100"><span id="babyz-creator-feet-scale-val">100%</span></label>
<label class="creator-slider-row"><span>Soft Fuzz</span><input type="range" id="babyz-creator-body-fuzz" min="0" max="5" value="0"><span id="babyz-creator-body-fuzz-val">0</span></label>
</fieldset>
<fieldset><legend>Facial Sculpting &amp; Details</legend>
<label class="creator-slider-row"><span>Cheeks</span><input type="range" id="babyz-creator-cheeks" min="-4" max="8" value="0"><span id="babyz-creator-cheeks-val">0</span></label>
<label class="creator-slider-row"><span>Ears</span><input type="range" id="babyz-creator-ears" min="-4" max="8" value="0"><span id="babyz-creator-ears-val">0</span></label>
<label class="creator-slider-row"><span>Nose</span><input type="range" id="babyz-creator-nose" min="-3" max="6" value="0"><span id="babyz-creator-nose-val">0</span></label>
<label class="creator-slider-row"><span>Chin</span><input type="range" id="babyz-creator-chin" min="-4" max="6" value="0"><span id="babyz-creator-chin-val">0</span></label>
<div class="creator-sub-label">Lip Tint</div>
<div id="babyz-creator-lip-swatches" class="creator-swatch-grid" role="group" aria-label="Lip tint"></div>
<label class="house-field"><span>Rosy Cheeks</span><select id="babyz-creator-rosy">
<option value="heritage">Heritage Default</option>
<option value="off">None</option>
<option value="soft">Soft Blush</option>
<option value="rosy">Rosy Blush</option>
</select></label>
<label class="house-field"><span>Freckles</span><select id="babyz-creator-freckles">
<option value="heritage">Heritage Default</option>
<option value="off">None</option>
<option value="nose">Nose Freckles</option>
<option value="cheeks">Cheek Freckles</option>
<option value="both">Nose &amp; Cheeks</option>
</select></label>
</fieldset>
</div>
<div class="classic-tab-body nd-scroll" role="tabpanel" data-creator-panel="hair" hidden>
<fieldset><legend>Hair</legend>
<label class="house-field"><span>Hairstyle</span><select id="babyz-creator-hairstyle"><option value="">Heritage Hairstyle</option></select></label>
<div class="creator-sub-label">Hair Color</div>
<div id="babyz-creator-hair-swatches" class="creator-swatch-grid" role="group" aria-label="Hair color"></div>
<div class="creator-sub-label">Hair Tie / Ribbon Color</div>
<div id="babyz-creator-tie-swatches" class="creator-swatch-grid" role="group" aria-label="Hair tie color"></div>
<label class="creator-slider-row"><span>Hair Volume</span><input type="range" id="babyz-creator-hair-scale" min="65" max="145" value="100"><span id="babyz-creator-hair-scale-val">100%</span></label>
<label class="creator-slider-row"><span>Hair Fuzz</span><input type="range" id="babyz-creator-hair-fuzz" min="-1" max="6" value="-1"><span id="babyz-creator-hair-fuzz-val">Auto</span></label>
</fieldset>
<fieldset><legend>Eyes, Brows &amp; Lashes</legend>
<div class="creator-sub-label">Eye Color</div>
<div id="babyz-creator-iris-swatches" class="creator-swatch-grid" role="group" aria-label="Eye color"></div>
<label class="creator-slider-row"><span>Eye Size</span><input type="range" id="babyz-creator-eye-size" min="-3" max="6" value="0"><span id="babyz-creator-eye-size-val">0</span></label>
<div class="creator-sub-label">Eyelid Tint</div>
<div id="babyz-creator-lid-swatches" class="creator-swatch-grid" role="group" aria-label="Eyelid tint"></div>
<div class="creator-sub-label">Eyebrow Color</div>
<div id="babyz-creator-brow-swatches" class="creator-swatch-grid" role="group" aria-label="Eyebrow color"></div>
<label class="creator-slider-row"><span>Brow Weight</span><input type="range" id="babyz-creator-brow-size" min="-2" max="4" value="0"><span id="babyz-creator-brow-size-val">0</span></label>
<label class="house-field"><span>Eyelashes</span><select id="babyz-creator-eyelashes">
<option value="heritage">Heritage Default</option>
<option value="none">None</option>
<option value="short">Short</option>
<option value="classic">Classic</option>
<option value="long">Long &amp; Fluttery</option>
</select></label>
<label class="creator-slider-row"><span>Lash Curl</span><input type="range" id="babyz-creator-lash-curl" min="0" max="45" value="15"><span id="babyz-creator-lash-curl-val">15</span></label>
</fieldset>
</div>
<div class="classic-tab-body nd-scroll" role="tabpanel" data-creator-panel="outfit" hidden>
<fieldset><legend>Starting Wardrobe</legend>
<label class="house-field"><span>Style</span><select id="babyz-creator-outfit-mode">
<option value="preset">Complete Outfit Preset</option>
<option value="mix">Mix &amp; Match Wardrobe</option>
<option value="diaper">Classic Diaper Only</option>
</select></label>
<div id="babyz-creator-preset-box">
<label class="house-field"><span>Outfit</span><select id="babyz-creator-outfit-preset"></select></label>
<div class="house-inline-action"><button type="button" id="babyz-creator-random-outfit">Random Outfit</button></div>
</div>
<div id="babyz-creator-mix-box" hidden>
<label class="house-field"><span>Diaper</span><select id="babyz-creator-garment-diaper"></select></label>
<label class="house-field"><span>Top / Onesie</span><select id="babyz-creator-garment-top"></select></label>
<label class="house-field"><span>Bottoms / Suit</span><select id="babyz-creator-garment-bottom"></select></label>
<label class="house-field"><span>Socks / Shoes</span><select id="babyz-creator-garment-socks"></select></label>
<label class="house-field"><span>Hat</span><select id="babyz-creator-garment-hat"></select></label>
<label class="house-field"><span>Glasses</span><select id="babyz-creator-garment-glasses"></select></label>
<label class="house-field"><span>Accessory</span><select id="babyz-creator-garment-accessory"></select></label>
</div>
</fieldset>
</div>
<div class="classic-tab-body nd-scroll" role="tabpanel" data-creator-panel="advanced" hidden>
<fieldset><legend>Adoption Code &amp; Variation Seed</legend>
<div class="babyz-creator-code-row">
<label class="house-field"><span>Load Code</span><input id="babyz-code" maxlength="28" spellcheck="false" autocomplete="off" placeholder="e.g. 12345-abaa-aaaa-kfa"></label>
<button type="button" id="babyz-code-load">Load Code</button>
</div>
<div class="babyz-creator-code-row">
<label class="house-field"><span>Share Code</span><input id="babyz-code-generated" readonly></label>
<button type="button" id="babyz-code-copy">Copy</button>
</div>
<output id="babyz-code-info" aria-live="polite"></output>
<label class="house-field"><span>Exact Seed</span><input type="number" id="babyz-creator-seed" min="1" max="2147483647" value="1"></label>
</fieldset>
<fieldset><legend>Development Milestones (0–9)</legend>
<div class="house-button-row" style="margin:0 0 6px">
<button type="button" data-milestone-preset="newborn">Newborn</button>
<button type="button" data-milestone-preset="crawler">Crawler</button>
<button type="button" data-milestone-preset="toddler">Walker</button>
<button type="button" data-milestone-preset="master">All Max (9)</button>
</div>
<label class="creator-slider-row"><span>Movement</span><input type="range" id="babyz-creator-stage-move" min="0" max="9" value="0"><span id="babyz-creator-stage-move-val">0</span></label>
<label class="creator-slider-row"><span>Talking</span><input type="range" id="babyz-creator-stage-talk" min="0" max="9" value="0"><span id="babyz-creator-stage-talk-val">0</span></label>
<label class="creator-slider-row"><span>Music</span><input type="range" id="babyz-creator-stage-music" min="0" max="9" value="0"><span id="babyz-creator-stage-music-val">0</span></label>
<label class="creator-slider-row"><span>Grasping</span><input type="range" id="babyz-creator-stage-grasp" min="0" max="9" value="0"><span id="babyz-creator-stage-grasp-val">0</span></label>
</fieldset>
<fieldset><legend>Starting Care &amp; Preferences</legend>
<label class="creator-slider-row"><span>Growth Age</span><input type="range" id="babyz-creator-age" min="0" max="100" value="0"><span id="babyz-creator-age-val">0</span></label>
<label class="creator-slider-row"><span>Energy</span><input type="range" id="babyz-creator-energy" min="0" max="100" value="50"><span id="babyz-creator-energy-val">50</span></label>
<label class="creator-slider-row"><span>Fullness</span><input type="range" id="babyz-creator-fullness" min="0" max="100" value="50"><span id="babyz-creator-fullness-val">50</span></label>
<label class="house-field"><span>Fav. Food</span><select id="babyz-creator-fav-food"><option value="-1">Undiscovered</option></select></label>
<label class="house-field"><span>Disliked</span><select id="babyz-creator-disliked-food"><option value="0">Random Stock Draw</option><option value="-1">Likes Everything</option></select></label>
<label class="house-field"><span>Fav. Toy</span><select id="babyz-creator-fav-toy"><option value="-1">Undiscovered</option></select></label>
</fieldset>
<fieldset><legend>Advanced Palette &amp; Heterochromia</legend>
<label class="house-check"><input type="checkbox" id="babyz-creator-heterochromia"><span>Heterochromia (Separate Right Eye Color)</span></label>
<div id="babyz-creator-heterochromia-box" hidden>
<div id="babyz-creator-iris-right-swatches" class="creator-swatch-grid" role="group" aria-label="Right eye color"></div>
</div>
<div class="creator-palette-grid">
<label><span>Skin (0–255)</span><input type="number" id="babyz-creator-pal-skin" min="0" max="255" placeholder="Auto"><i id="babyz-creator-pal-skin-chip"></i></label>
<label><span>Iris (0–255)</span><input type="number" id="babyz-creator-pal-iris" min="0" max="255" placeholder="Auto"><i id="babyz-creator-pal-iris-chip"></i></label>
<label><span>Hair (0–255)</span><input type="number" id="babyz-creator-pal-hair" min="0" max="255" placeholder="Auto"><i id="babyz-creator-pal-hair-chip"></i></label>
<label><span>Lips (0–255)</span><input type="number" id="babyz-creator-pal-lip" min="0" max="255" placeholder="Auto"><i id="babyz-creator-pal-lip-chip"></i></label>
</div>
</fieldset>
</div>
<output id="house-adopt-error" role="alert"></output>
</div>
</div>
</form>
<footer class="house-dialog-footer"><button form="house-adopt-form" type="submit">Adopt Baby</button>
<form method="dialog"><button>Cancel</button></form></footer>{outfits_script}</dialog>
<dialog id="house-playmates-dialog" class="house-panel" aria-labelledby="house-playmates-title">
<h2 id="house-playmates-title">Play Together</h2>
<form id="babyz-playmates">
<fieldset id="babyz-playmates-list"><legend>Choose up to two playmates</legend></fieldset>
<p>Selected playmates join your active baby across all seven rooms. Clear all boxes to play with one baby at a time.</p>
<footer class="house-dialog-footer"><button type="submit">OK</button>
<button type="button" data-close-dialog>Cancel</button></footer>
</form></dialog>
<dialog id="house-grandma-dialog" class="house-panel" aria-labelledby="house-grandma-title">
<h2 id="house-grandma-title">Grandma's House</h2>
<fieldset><legend>At Home</legend>
<label class="house-field"><span>Baby</span><select id="babyz-grandma-home" disabled></select></label>
<div class="house-inline-action"><button type="button" id="babyz-grandma-send" disabled>Send to Grandma's House</button>
<button type="button" id="babyz-grandma-send-all" disabled>Send All to Grandma's</button></div>
</fieldset>
<fieldset><legend>Visiting Grandma</legend>
<label class="house-field"><span>Baby</span><select id="babyz-grandma-list" disabled></select></label>
<div class="house-inline-action"><button type="button" id="babyz-grandma-bring" disabled>Bring Home</button></div>
</fieldset>
<form method="dialog" class="house-dialog-footer"><button>Close</button></form></dialog>
<dialog id="house-rename-dialog" class="house-panel" aria-labelledby="house-rename-title">
<h2 id="house-rename-title">Rename Baby</h2>
<fieldset><legend>Household Baby</legend>
<div id="babyz-stock-choice">
<canvas id="babyz-stock-portrait" width="200" height="150" hidden aria-hidden="true"></canvas>
<label class="house-field"><span>Baby</span><select id="babyz-stock-list" aria-describedby="babyz-stock-editing" disabled></select></label>
</div>
<output id="babyz-stock-editing" aria-live="polite"></output>
<form id="babyz-stock-form">
<label class="house-field"><span>Name</span>
<input id="babyz-stock-name" maxlength="255" required disabled></label>
<footer class="house-dialog-footer"><button type="submit" disabled>Rename</button>
<button type="button" data-close-dialog>Cancel</button></footer></form>
<form id="babyz-stock-rename" hidden>
<label class="house-field"><span>Name</span><input id="babyz-stock-new-name" maxlength="255" required disabled></label>
<footer class="house-dialog-footer"><button type="submit" disabled>Rename</button>
<button type="button" data-close-dialog>Cancel</button></footer></form>
</fieldset>
<div hidden aria-hidden="true">
<select id="babyz-stock-appearance" disabled>{"".join(options)}</select>
<button type="button" id="babyz-stock-switch" disabled>Switch Baby</button>
<button type="button" id="babyz-stock-add" disabled>Adopt Another</button>
<button type="button" id="babyz-stock-import" disabled>Import Baby...</button>
<input type="file" id="babyz-stock-file" accept=".baby,.babyz.json">
</div></dialog>"""
    elif adoption is not None:
        # Include the child script and the resolved appearance in the key. No original
        # code, native save or adoption data apart from the display name goes into it as text.
        identity = sha256(json.dumps(adoption).encode("ascii")).hexdigest()
        development += f' data-adoption-id="{identity}" data-adoption-name="{escape(adoption.name)}"'
    if diaper_status is not None:
        development += f' data-diaper-status="{int(diaper_status)}"'
    if initial_fatness is not None:
        development += f' data-initial-fatness="{initial_fatness}"'
    if disliked_foods:
        development += f' data-disliked-foods="{",".join(map(str, disliked_foods))}"'
    if house:
        return f"""{naming}<div id="babyz-storage" data-room="{room}"{development}><div popover id="house-files" class="house-menu" role="menu" aria-label="File"><button type="button" id="babyz-back-up" disabled>Back Up...</button>
<button type="button" id="babyz-restore" disabled>Restore...</button><input hidden id="babyz-restore-file" type="file" accept="{accept}" data-house-first="{house_first}">{download}
<button type="button" id="babyz-photos-open" aria-haspopup="dialog" aria-controls="babyz-photos" hidden>Picture Gallery...</button></div>
<output id="babyz-storage-status" class="house-sr-only" aria-live="polite"></output></div>{baby}
{sound_options(house)}
<dialog id="babyz-photos" aria-label="Picture Gallery"><p id="babyz-photos-status" role="status"></p>
<button type="button" id="babyz-photos-close">Close</button></dialog>
"""
    return f"""{naming}<p id="babyz-storage" data-room="{room}"{development}><button type="button" id="babyz-back-up" disabled>Back Up</button>
<button type="button" id="babyz-restore" disabled>Restore</button><input hidden id="babyz-restore-file" type="file" accept="{accept}" data-house-first="{house_first}">{download}
<button type="button" id="babyz-photos-open" aria-haspopup="dialog" aria-controls="babyz-photos" hidden>Picture Gallery</button>
<output id="babyz-storage-status" aria-live="polite"></output></p>{baby}
{sound_options(house)}
<dialog id="babyz-photos" aria-label="Picture Gallery"><p id="babyz-photos-status" role="status"></p>
<button type="button" id="babyz-photos-close">Close</button></dialog>
{module_script(STORAGE_MODULE)}"""


def saved_header_checksum(header: bytes | bytearray) -> int:
    return (sum(header[:0x31c]) + sum(header[0x31e:0x435])) & 0xffff


def saved_baby_identity(source: Path | bytes) -> tuple[str, int]:
    # LoadInfo::StreamIn consumes the packed prefix and four extension fields.
    if isinstance(source, Path):
        with source.open("rb") as stream:
            header = stream.read(0x435)
    else:
        header = source[:0x435]
    if len(header) != 0x435 or int.from_bytes(header[0x318:0x31c], "little") != 0x0acb0002:
        raise AssetError("Expected a Babyz 0x0acb0002 save header")
    checksum = saved_header_checksum(header)
    if checksum != int.from_bytes(header[0x31c:0x31e], "little"):
        raise AssetError("Babyz save header checksum failed")
    name, terminator, _ = header[2:0x102].partition(b"\0")
    if not name or not terminator:
        raise AssetError("Babyz save has no terminated baby name")
    return name.decode("cp1252", errors="replace"), int.from_bytes(header[0x431:0x435], "little", signed=True)


def saved_body_and_portraits(save: bytes) -> tuple[bytes, tuple[bytes, ...]]:
    # A PFMAGIC2 trailer holds one XDib, with an optional second XDib.
    start = 0x435
    marker = b"pfmagic2\0"
    if not save.startswith(b"pfmagic1\0", start):
        return b"", ()
    checksum = int.from_bytes(save[0x31e:0x320], "little")
    summed_to = start
    total = 0
    boundary = save.find(marker, start)
    while boundary >= 0:
        total += sum(memoryview(save)[summed_to:boundary])
        summed_to = boundary
        pos = boundary + len(marker)
        size = int.from_bytes(save[pos:pos + 4], "little")
        first_end = pos + 4 + size
        if total & 0xffff == checksum and size and first_end <= len(save):
            second_size = int.from_bytes(save[first_end:first_end + 4], "little")
            if first_end == len(save) or (second_size and first_end + 4 + second_size == len(save)):
                portraits = (save[pos + 4:first_end],)
                if first_end < len(save):
                    portraits += (save[first_end + 4:],)
                return save[start:boundary], portraits
        boundary = save.find(marker, pos)
    return b"", ()


def saved_body_parts(save: bytes) -> tuple[bytes, bytes]:
    body, portraits = saved_body_and_portraits(save)
    return body, portraits[0] if portraits else b""


def saved_baby_portrait(dib: bytes) -> bytes | None:
    try:
        return png_image(*indexed_bitmap(dib)) if dib else None
    except AssetError:
        return None


def matching_saved_appearance(body: bytes) -> bytes | None:
    # LnzInfo::StreamIn reads two consecutive NUL-terminated Linez caches.
    marker = b"pfmagic1\0"
    delimiter = CACHE_END
    offset = body.find(marker + b"[Texture List]")
    if offset < 0:
        return None
    start = offset + len(marker)
    end = body.find(b"\0", start)
    if end < 0 or not body.startswith(delimiter, end):
        return None
    first = body[start:end]
    if body.startswith(first + delimiter, end + len(delimiter)):
        return first
    return None


class SavedPreferences(NamedTuple):
    current_food: int
    favorite_foods: tuple[int, ...]
    disliked_foods: tuple[int, ...]
    current_toy: int
    toy_time: int
    favorite_toys: tuple[int, ...]
    disliked_toys: tuple[int, ...]


class SavedDevelopment(NamedTuple):
    stages: tuple[int, ...]
    preferences: SavedPreferences | None
    initial_fatness: int | None
    sick: bool | None = None
    spots: str | None = None


def saved_preferences(body: bytes, at: int) -> SavedPreferences | None:
    """Read favorite toys and foods from the fields and lists after the two spot lists (babyz/feeding.md)."""
    # The 33 bytes from +0x9547c include the toy at +0x95488 and food at +0x95490, with a time between them.
    toys, foods = range(88, 108), range(108, 117)
    try:
        toy, toy_time, food = struct.unpack_from("<3i", body, at + 9)
        if food != -1 and food not in foods:
            return None
        at += 33
        lists = []
        for _ in range(4):
            count, = struct.unpack_from("<I", body, at)
            at += 4
            if count > (len(body) - at) // 4:
                return None
            lists.append(struct.iter_unpack("<i", memoryview(body)[at:at + 4 * count]))
            at += count * 4
    except struct.error:
        return None
    # GetAFavoriteConcept appends the current favorite at each draw, retaining repeats and their order.
    liked_toys, liked_foods, disliked_toys, disliked_foods = lists
    return SavedPreferences(food, tuple(value for value, in liked_foods if value in foods),
                            tuple(sorted({value for value, in disliked_foods if value in foods})),
                            toy if toy in toys else -1, toy_time, tuple(value for value, in liked_toys if value in toys),
                            tuple(sorted({value for value, in disliked_toys if value in toys})))


def saved_development(body: bytes) -> SavedDevelopment | None:
    """Read stages, illness, preferences and initial fatness after the appearance caches and word memory."""
    appearance = matching_saved_appearance(body)
    if appearance is None:
        return None
    # LnzInfo::StreamOut (0x5e89b9) follows the caches with field 0x93cf0, 21 clothing records and a list of
    # two-byte IDs with counted strings. The counts and lengths below are bounded by the end of the body.
    at = body.index(b"pfmagic1\0[Texture List]") + len(b"pfmagic1\0") + 2 * (len(appearance) + len(CACHE_END))
    at += 4 + 21 * RECORD_SIZE
    try:
        names, = struct.unpack_from("<I", body, at)
        at += 4
        for _ in range(names):
            size, = struct.unpack_from("<I", body, at + 2)
            at += 6 + size
        # Each word has two fields followed by a counted list of four-byte entries (0x5997dc).
        words, = struct.unpack_from("<I", body, at)
        at += 4
        for _ in range(words):
            count, = struct.unpack_from("<I", body, at + 8)
            at += 12 + count * 4
        stages = struct.unpack_from("<4i", body, at)  # PetzInfo::StreamIn, 0x601d43-0x601d77.
    except struct.error:
        return None
    if not all(0 <= value < 10 for value in stages):
        return None
    # PetzInfo::StreamOut follows the stages with nine diaper bytes, two counted lists of spot data,
    # the load count and the illness byte, then the initial fatness at +0x95484 (0x6013d8-0x6014fe).
    at += 16 + 9
    try:
        size_count, = struct.unpack_from("<I", body, at)
        sizes_at = at + 4
        paint_count, = struct.unpack_from("<I", body, sizes_at + size_count * 4)
        numbers_at = sizes_at + size_count * 4 + 4
        at = numbers_at + paint_count * 4
        sick, initial = struct.unpack_from("<Bi", body, at + 4)
    except struct.error:
        return SavedDevelopment(stages, None, None)
    # The paint indices follow model order (0x597e39). Positive sizes mark visible spots (0x598058).
    spots = None
    if size_count == 17 and paint_count >= 17:
        sizes = struct.unpack_from("<17i", body, sizes_at)
        numbers = struct.unpack_from("<17i", body, numbers_at)
        if all(sizes) and numbers[0] >= 0 and all(a < b for a, b in zip(numbers, numbers[1:])):
            spots = "".join("1" if size > 0 else "0" for size in sizes)
    return SavedDevelopment(stages, saved_preferences(body, at), initial if 0 <= initial <= 100 else None,
                            bool(sick) if sick in (0, 1) else None, spots)


def filmstrip_group(frames: list[dict], start: int) -> list[dict]:
    # GetCommentCount includes the first frame with the end flag, or returns one without it.
    for index in range(start, len(frames)):
        if frames[index]["flags"] & 4:
            return frames[start:index + 1]
    return [frames[start]]


class SavedToyPlacement(NamedTuple):
    session_id: int
    rect: tuple[int, int, int, int]
    friction: int
    elasticity: int
    gravity: int
    floor_offset: int
    size: int = -1
    # The record's place in the host's file, which the host loads in order.
    record: int = 0
    book_page: int = 1
    adjectives: tuple[int, ...] = ()


BOOK_INSTRUCTIONS = " Press a book's left or right edge to turn a page. Drag the middle to carry it."

# The Nursery's first fill, each of the six doll modules and any books taken from the shelf (babyz/nursery.md).
SAVED_TOYS = ("Red Picture Frame", "Rubber Star Ball", "Milk Bottle", "Intercom", *sorted(DOLLS), "Rattle",
              *PICTURE_BOOKS)


def saved_toy_placements(data: bytes, names=SAVED_TOYS, room: str = "Nursery") -> dict[str, list[SavedToyPlacement]]:
    """Each installed kind in `names` matched by its module path. The record order breaks ties at equal depths."""
    if len(data) % 736:
        raise AssetError(f"Incomplete {room} AlpoInfo record")
    placements = {}
    for offset in range(0, len(data), 736):
        # Host::load_contained_sprites gives DLLNew the class number at 0x208 (VA 0x5e5276). These are the
        # modules' default classes. A seed of class 1, for example, must not load as a second box of seeds.
        if struct.unpack_from("<i", data, offset + 0x208)[0] != 0:
            continue
        path = data[offset:offset + 260].split(b"\0", 1)[0].lower()
        for name in names:
            if path != f"\\resource\\toyz\\{name.lower()}.toy".encode("ascii"):
                continue
            instances = placements.setdefault(name, [])
            session_id, = struct.unpack_from("<h", data, offset + 0x20c)
            rect = struct.unpack_from("<4i", data, offset + 0x210)
            adjectives = struct.unpack_from("<39i", data, offset + 0x220)
            size, friction, gravity, floor_offset, elasticity = (adjectives[i] for i in (8, 10, 21, 22, 26))
            page = 1
            if name in PICTURE_BOOKS:
                # Host passes the record to receive_registry_information after FillAlpoInfo (VA 0x5e5312, 0x6a4439).
                # A page outside the book's table leaves its starting spread in place.
                saved_page, = struct.unpack_from("<i", data, offset + 0x2c0)
                if 1 <= saved_page <= len(BOOK_SPREADS):
                    page = saved_page
            instances.append(SavedToyPlacement(session_id, rect, friction, elasticity, gravity, floor_offset, size,
                                               offset // 736, page, adjectives))
    return placements


def saved_stains(data: bytes | None, width: int, height: int) -> str:
    """Read the host's type 29 records after saved_toy_placements has checked the record length."""
    if not data:
        return ""
    marks = []
    for offset in range(0, len(data), 736):
        # Host::load_contained_sprites uses the saved bounds and variant to skip the moving drip.
        kind, color, floor, _, variant = struct.unpack_from("<5i", data, offset + 0x2bc)
        if kind != 29 or not 0 <= variant < (2 if floor else 9):
            continue
        left, top, right, bottom = struct.unpack_from("<4i", data, offset + 0x210)
        x, y = int((left + right) / 2), int((top + bottom) / 2)
        if 0 <= x < width and 0 <= y < height:
            marks.append(dict(color=color, floor=bool(floor), variant=variant, point=[x, y]))
            if len(marks) == 20:
                break
    return f' data-saved-stains="{escape(json.dumps(marks))}"' if marks else ""


def saved_center(rect: tuple[int, int, int, int], name: str) -> tuple[int, int]:
    # XSprite::GetDrawPoint halves the sums of the rectangle's edges toward zero (VA 0x42c6f7-0x42c718). A rectangle
    # is a point or has its edges in order, as saved_frame_offset takes it.
    left, top, right, bottom = rect
    if (left, top) != (right, bottom) and not (left < right and top < bottom):
        raise AssetError(f"Unsupported saved draw rectangle for {name}")
    return int((left + right) / 2), int((top + bottom) / 2)


def saved_toy_bottom(game_dir: Path, colors: list[str], toy_name: str, rect: tuple[int, int, int, int], width: int,
                     height: int) -> int:
    """The bottom of a saved carried toy's drawn rectangle, where movable_toy_view places it."""
    if toy_name in TURNING_TOYS or toy_name in ALL_DOLLS:
        return resting_3d_toy(game_dir, colors, toy_name, saved_center(rect, toy_name), width, height)["rect"][3]
    if toy_name in SAVED_TOYS:
        frame = resting_2d_toy(game_dir, toy_name, (0, 0))[0]
    else:
        _, strip, _, groups = movable_filmstrips()[toy_name]
        frames = toy_filmstrip(game_dir, toy_name, strip)
        frame = frames[named_frame(frames, strip, groups[0])]
    return frame["bottom"] + saved_frame_offset(frame, rect, width, height, toy_name, clip_to_playpen=True)[1]


def toy_instances(records):
    seen = {}
    for record in records:
        session_id = record.session_id if record else 0
        occurrence = seen.get(session_id, 0) + 1
        seen[session_id] = occurrence
        suffix = f"-{session_id}" if record else ""
        if occurrence > 1:
            suffix += f"-{occurrence}"
        yield record, suffix


# The offer test picks the baby's goal by a toy's size, adjective 8 (babyz/toys.md#the-offer-test), which a saved toy
# record keeps. The routines that give a new toy its size were not read, so a first-fill toy takes the size that the
# reference installation's saved room holds for it. The Stuffed Man has no fixed size here. Its first fill draws
# 35 + (rand() >> 2) % 11 at run time (Stuffed Man RVA 0x1159–0x1176, web/babyz/intercom.mjs).
FIRST_FILL_SIZES = {("Nursery", "Intercom"): 100, ("Nursery", "Rubber Star Ball"): 41, ("Nursery", "Rattle"): 50,
                    ("Playroom", "Rubber Star Ball"): 50, ("Playroom", "Firetruck"): 100, ("Playroom", "Rattle"): 41,
                    ("Playroom", "Floor Piano"): 100, ("Playroom", "Drum"): 100, ("Family Room", "Train"): 100,
                    ("Family Room", "Plane"): 100, ("Clothes Closet", "Rubber Ducky"): 35,
                    ("Clothes Closet", "Blue Brush"): 46, ("Clothes Closet", "Rag"): 13,
                    ("Clothes Closet", "Towel"): 100,
                    ("Back Yard", "Rubber Duo Ball"): 39, ("Back Yard", "Beach Ball"): 100,
                    ("Attic", "White Pillow"): 100, ("Attic", "Blue Pillow"): 100,
                    ("Back Yard", "Watering Can"): 100, ("Back Yard", "Tulip Seeds"): 100}
# The Beach Ball's InitToyExtraCode sets adjective 21, the gravity, to 30 where other toys keep 50 (Beach Ball RVA
# 0x1356-0x135e, babyz/toys.md#the-beach-ball), and Sprite_Clot_Flat::InitToy and Sprite_Clot_More::InitToy set a
# garment's to 15 (VA 0x699a8d-0x699a9f, 0x699f27, babyz/clothing.md#a-garment-in-the-hand).
NEW_TOY_GRAVITY, GARMENT_GRAVITY = {"Beach Ball": 30}, 15
# The size that InitToyExtraCode gives a new toy of these modules (babyz/toys.md), for a toy that a closet gives the
# hand in a room whose first fill does not place one. A new Rubber Duo Ball, Rag and Blue Brush draw their size, which
# the movable toy module draws for each copy (web/babyz/intercom.mjs).
NEW_TOY_SIZES ={"Firetruck": 100, "Floor Piano": 100, "Drum": 100, "Train": 100, "Plane": 100, "Dogz Plush": 100,
                "Catz Plush": 100, "Sponge": 100, "Cracker Box": 100, "Cookie Jar": 100, "White Pillow": 100,
                "Blue Pillow": 100, "Yellow Picture Frame": 100, "Red Picture Frame": 100, "Blue Picture Frame": 100,
                "Towel": 100, "Thermometer": 100, "Medicine Bottle": 100, "Watering Can": 100, "Tulip Seeds": 100,
                "Daisy Seeds": 100, "Rose Seeds": 100, "Bubble Machine": 100, "Beach Ball": 100,
                "Block Bucket": 100, "Cuckoo Clock": 100, "Flowers": 100, "Intercom": 100,
                "Tall Green Plant": 100, "Yellow Flowers Plant": 100,
                "Surprise": 100, "Surprise Lid": 75,
                **{toy: 100 if toy == "Big Teddy Bear" else 75 for toy in ALL_DOLLS},
                **dict.fromkeys(PICTURE_BOOKS, 100)}
# Sprite_Cloc::FixRects takes the clock's face from the frame 14 places after the one it shows, or after HangingA for
# a later frame (VA 0x6980d3), and DrawFace draws the hands in palette index 0xf4 (VA 0x6983ae). The module draws a
# frame of TimeA, its pendulum, below a clock that hangs (Cuckoo Clock RVA 0x1670, babyz/toys.md#the-cuckoo-clock).
CLOCK_FACE_STEP = 14
CLOCK_HAND_COLOR = 0xF4
# A picture frame shows the picture of its module's variant, field 0x488c, which Sprite_Pict::LoadPicture loads from
# \Art\AutoBuild\Picture.bmp, Picture2.bmp or Picture3.bmp, the BMP resources of BabyzRez.dll of those names (Yellow,
# Red and Blue Picture Frame RVA 0x112a, VA 0x6a3791-0x6a3801, babyz/toys.md#the-yellow-red-and-blue-picture-frame).
FRAME_PICTURES = {"Yellow Picture Frame": "PICTURE", "Red Picture Frame": "PICTURE2", "Blue Picture Frame": "PICTURE3"}
# A treat box's treats are classes of the box's own module, each with a filmstrip of its own, and all of one kind
# (babyz/toys.md#the-cracker-box-and-the-cookie-jar): the module and the kind of each treat's model. A new treat draws
# its own size when the hand takes it out. A baby can choose the loose treat as a small gift.
TREATS = {**{f"Cracker {n}": ("Cracker Box", "cracker") for n in range(1, 5)}, "Cookie": ("Cookie Jar", "cookie")}
# A seed box's seed is the second class of the box's own module, with a filmstrip of its own
# (babyz/toys.md#the-seed-boxes-and-their-seeds): the module and the kind of each seed's model, under the name the
# module's catalogue gives the seed. A new seed draws its size, which the movable toy module draws for each copy.
SEEDS = {"Tulip": ("Tulip Seeds", "tulip-seed"), "Daisy": ("Daisy Seeds", "daisy-seed"),
         "Rose": ("Rose Seeds", "rose-seed")}
# The Block Bucket's block is a toy of Block.toy, which holds twelve filmstrips, BLOCK_1 to BLOCK_6 and BLOCK_A to
# BLOCK_F, of which a new block draws one (Sprite_Block_X1::InitToyResources, VA 0x616621, babyz/toys.md#the-blocks):
# the module and the kind of each filmstrip's model. A new block draws its size, which the movable toy module draws
# for each copy.
BLOCKS = {f"Block {letter}": ("Block", "block") for letter in "123456ABCDEF"}
# The groups a block's model holds: the frame a new block shows, the four ways a block is knocked off a structure and
# the four rolls. A block rests on four frames of each roll, its faces, the second, fifth, eighth and eleventh
# (Sprite_Block_X1::IsNeutralFrame, VA 0x61e86f). Its bounce pushes only the rolls to the left and to the right
# (babyz/bugs/original/a-bouncing-block-rolls-only-left-or-right.md), so the model holds only the faces of the other
# two.
BLOCK_GROUPS = ("StackNeutral", "KnockL", "KnockR", "KnockB", "KnockF",
                "ShortRollB29", "ShortRollF29", "ShortRollL29", "ShortRollR29")
BLOCK_FACES = (1, 4, 7, 10)
BLOCK_ROLLS = ("ShortRollL29", "ShortRollR29")
# The seed and picked plant, growth through to bloom and the response to a touch. SetUsed's second table
# names PlantedDE and PlantedDF in place of AE and AF. Neither name resolves in the original filmstrips
# (Sprite_Seed tables at VAs 0x7b5800, 0x7b5848 and 0x7b5890, babyz/toys.md#the-seed-boxes-and-their-seeds).
SEED_GROUPS = ("RestingA", "GrabbedA", "DroppedA", "RestingB", "GrabbedB", "DroppedB",
               *(f"Used{variety}{stage}" for variety in "ABC" for stage in "ABCDEF"),
               *(f"Bloom{variety}A" for variety in "ABC"),
               *(f"Planted{variety}{stage}" for variety in "ABC" for stage in ("ABCD" if variety == "A" else "ABCDEF")))
# The Rattle turns in the hand and on the floor (babyz/toys.md#the-rattle), so its element holds one frame for each
# roll, 256 to a turn, with its element id and the roll it rests at (Sprite_Rattle::RunUpdate, VA 0x6a81cf).
TURNING_TOYS = {"Rattle": ("rattle", -64),
                **{name: (kind, roll) for name, (_, kind, roll) in RESTORED_RATTLES.items()}}
TOY_ROLLS = range(-128, 128)
# The balls, Sprite_Ball's toys, roll through these groups by their heading and speed
# (babyz/toys.md#the-roll-of-the-balls).
BALLS = ("star-ball", "duo-ball")
ROLLING_GROUPS = tuple(f"Used{letter}" for letter in "ABCDEFGH")
# The groups a toy pushes when the baby that holds it uses it, beside those its page already shows: UsedA of
# AlpoSprite::SetUsed (VA 0x642f7b) or Sprite_Chew::SetUsed (VA 0x69749c) and the Chew groups of a plush's own
# SetUsed (Dogz Plush RVA 0x15c0, Catz Plush RVA 0x15d0, babyz/toys.md#what-a-used-toy-does).
USED_GROUPS = {"firetruck": ("UsedA",), "train": ("UsedA",), "plane": ("UsedA",), "beach-ball": ("UsedA",),
               "stuffed-man": ("UsedA",),
               "dogz-plush": ("ChewA", "ChewB", "ChewC"), "catz-plush": ("ChewA", "ChewB", "ChewC")}
# A bubble's size classes, 0 to 3, by the letter that ends the names of their groups (Sprite_Bubble's tables at VA
# 0x7a5990 and 0x7a59a0, babyz/toys.md#the-bubble-machine).
BUBBLE_CLASSES = "ABCD"


def turning_toy_frames(game_dir: Path, width: int, height: int, colors: list[str], toy_name: str,
                       center: tuple[int, int], saved_rect=None) -> tuple[list[str], tuple[int, int]]:
    """The frames of a turning toy, one for each roll, and the point of the element that holds them. Each frame is
    centred on that point, whose rectangle midpoint PopScriptOnHoldPoint keeps when the frame changes (VA 0x4d5ed1),
    and carries the point of ball 0, at which PutToyInHand holds the toy (VA 0x67c125). The point is the midpoint of
    the resting frame centred on `center` and clipped into the room, as resting_3d_toy places it. A `saved_rect`
    places it as the other saved toys are placed."""
    rest = TURNING_TOYS[toy_name][1]
    rolls = TOY_ROLLS
    images, point = [], None
    for roll, pose in zip(rolls, posed_3d_toys(game_dir, colors, toy_name, rolls), strict=True):
        left, top, right, bottom = pose["bounds"]
        w, h = right - left, bottom - top
        pixels = [None] * (w * h)
        draw_shapes(pixels, w, h, pose["shapes"], colors, (-left, -top))
        src = image_source(sprite_png({"width": w, "height": h, "indices": pixels}, colors))
        x, y = -(w // 2), -(h // 2)
        bx, by = pose["points"][0]
        visible = "" if roll == rest else ' display="none"'
        images.append(f'<image data-toy-frame="Turn" data-roll="{roll}" data-hold="{x + bx - left},{y + by - top}" '
                      f'x="{x}" y="{y}" width="{w}" height="{h}" href="{src}"{visible}/>')
        if roll == rest:
            frame = {"left": 0, "top": 0, "right": w, "bottom": h, "width": w, "height": h}
            if saved_rect is None:
                rx, ry = centering_offset(frame, center)
                if w <= width and h <= height:
                    rx, ry = max(0, min(rx, width - w)), max(0, min(ry, height - h))
            else:
                # The host loader restores the saved rectangle (VA 0x5e2d47), drawn at a roll that the record does
                # not keep. The page shows the resting roll about that rectangle's midpoint.
                rx, ry = saved_frame_offset(frame, saved_rect, width, height, toy_name, clip_to_playpen=True)
            point = rx + w // 2, ry + h // 2
    return images, point


def dropper_frames(game_dir: Path, colors: list[str]) -> list[str]:
    """The Medicine Dropper's resting frames, Full while it holds its dose and Empty after a baby has taken it.
    Sprite_Dropper::SetMedicine gives
    balls 0 and 1 palette index 68 with the dose and 63 without it (VA 0x6255dc). Each frame carries the point of ball
    4, by which PutToyInHand holds the dropper (field 0x452c, 4 from the constructor at VA 0x6243fc, VA 0x67c125), and
    of ball 0, its tip, from which GetToyDistFromChrzMouth measures (field 0x4528, 0 from the constructor at VA
    0x6243ef, VA 0x67c53b, babyz/toys.md#the-medicine-dropper). The Dropper model's 16 frames hold the same ball
    positions, and the page draws the first."""
    images = []
    for group, fill in (("Full", 68), ("Empty", 63)):
        [pose] = posed_3d_toys(game_dir, colors, "Medicine Dropper", (0,), fills={0: fill, 1: fill},
                               skeleton_frame=0)
        left, top, right, bottom = pose["bounds"]
        w, h = right - left, bottom - top
        pixels = [None] * (w * h)
        draw_shapes(pixels, w, h, pose["shapes"], colors, (-left, -top))
        src = image_source(sprite_png({"width": w, "height": h, "indices": pixels}, colors))
        x, y = -(w // 2), -(h // 2)
        (hx, hy), (tx, ty) = pose["points"][4], pose["points"][0]
        visible = "" if group == "Full" else ' display="none"'
        images.append(f'<image data-toy-frame="{group}" data-hold="{x + hx - left},{y + hy - top}" '
                      f'data-tip="{x + tx - left},{y + ty - top}" x="{x}" y="{y}" width="{w}" height="{h}" '
                      f'href="{src}"{visible}/>')
    return images


# Fixed SetAdjValue calls in each module's InitToyExtraCode. Slot 2 is the type. Slots 6 and 7
# are states. Slot 29 is Comforting and 34 NiceNoisy (babyz/autonomous-play.md#how-the-baby-weighs-play).
# The page fills in the individual copy's size, friction and bounce when it draws or restores them.
FRESH_TOY_ADJECTIVES = {
    "Floor Piano": {2: 37, 6: 5, 7: 8, 9: 50, 10: 50, 19: 10, 23: 10, 24: 10, 26: 10, 34: 100},
    "Drum": {2: 25, 6: 0, 7: 8, 34: 100},
    "Beach Ball": {2: 2, 6: 0, 7: 8},
    "Rubber Star Ball": {2: 2, 6: 4, 7: 9},
    "Rubber Duo Ball": {2: 2, 6: 6, 7: 9},
    "Rattle": {2: 45, 6: 0, 7: 8},
    "Block Bucket": {2: 7, 6: 0, 7: 8},
    "Block": {2: 6, 6: 0, 7: 8},
    "Red Toy Car": {2: 1, 6: 2, 7: 8, 25: 60, 36: 100, 37: 60},
    "Firetruck": {2: 57, 6: 0, 7: 8},
    "Train": {6: 0, 7: 8},
    "Plane": {6: 0, 7: 8},
    "Intercom": {2: 32, 6: 0, 7: 8},
    "Rubber Ducky": {2: 14, 6: 0, 7: 10, 29: 50},
    "Rag": {2: 44, 6: 0, 7: 8},
    "Sponge": {2: 49, 6: 0, 7: 8},
    "Towel": {2: 56, 6: 0, 7: 8},
    "Blue Brush": {2: 9, 6: 5, 7: 12},
    "Medicine Dropper": {2: 35, 6: 0, 7: 13, 16: 100},
    "Medicine Bottle": {2: 34, 6: 0, 7: 13},
    "Thermometer": {2: 54, 6: 0, 7: 8},
    "Cracker Box": {2: 53, 6: 9},
    "Cookie Jar": {2: 53, 6: 9},
    "Cuckoo Clock": {2: 15, 6: 9, 7: 12},
    "Watering Can": {2: 58, 6: 10, 7: 13},
    "Stuffed Man": {2: 14, 6: 0, 7: 10, 29: 50},
    "Dogz Plush": {2: 23, 6: 9, 7: 10, 29: 50},
    "Catz Plush": {2: 13, 6: 8, 7: 10, 29: 50},
    "White Pillow": {2: 40, 6: 0, 7: 10},
    "Blue Pillow": {2: 40, 6: 5, 7: 10},
    **{doll: {2: 24, 6: 0, 7: 10, 29: 100} for doll in DOLLS},
}


def banner_row(line: str, source: str) -> dict:
    parts = line.rstrip("\0").rsplit(None, 15)
    if len(parts) != 16 or parts[1] != "X" or not all(v.isdecimal() for v in parts[-3:-1]):
        raise AssetError(f"Invalid Babyz banner tip in {source}")
    chance, ticks = map(int, parts[-3:-1])
    if chance < 1 or not 1 <= ticks <= 10000:
        raise AssetError(f"Invalid Babyz banner timing in {source}")
    return {"text": parts[0], "chance": chance, "ticks": ticks}


def toy_banner(module: PeFile, sprite: str = "") -> str:
    """A successful grab uses event zero of this sprite, even in a shared toy module."""
    keys = {r.name for r in module.resources if r.kind == "TXT" and r.name.startswith("BEVENT_")}
    key = f"BEVENT_{sprite}"
    if key not in keys:
        if len(keys) != 1:
            return ""
        key, = keys
    # The two plushes advertise retail stores and the yellow frame points to the Windows Help file.
    if key in {"BEVENT_CHEW_C1", "BEVENT_CHEW_D1", "BEVENT_PICT_Y1"}:
        return ""
    lines = module.get("TXT", key).decode("cp1252").splitlines()
    if not lines:
        return ""
    row = banner_row(lines[0], key)
    return f' data-banner="{escape(json.dumps(row))}"'


def toy_class_setting(module: PeFile, index: int = 0) -> str:
    # Associations use the short LoadInfo ID (0x63ff6e, 0x640181), separate from the session and module index.
    records = catalogue(module)
    if not records or index >= len(records):
        return ""
    class_id = (records[index]["id"] + 0x8000) % 0x10000 - 0x8000
    return f' data-toy-class="{class_id}"'


def movable_filmstrips() -> dict:
    """Sprite, filmstrip, starting point and frame groups for the movable 2D toys."""
    # The Floor Piano also shows a frame for each of its keys (babyz/toys.md#the-floor-piano), and the Drum the frames
    # of a beat (babyz/toys.md#the-drum).
    toys = {"Intercom": ("intercom", "INTERCOM_X1", (465, 271), ("OnResting", "OnGrabbed", "OnDropped")),
            "Rubber Star Ball": ("star-ball", "BALL_S1", (198, 271), ("RestingA", "GrabbedA", "DroppedA")),
            "Firetruck": ("firetruck", "TRUK_F1", None, ("RestingA", "GrabbedA", "DroppedA")),
            "Floor Piano": ("floor-piano", "PIANO_F1", None,
                            ("RestingA", "GrabbedA", "DroppedA", *(f"Key{key}" for key in range(1, 8)))),
            "Drum": ("drum", "DRUM_X1", None, ("RestingA", "GrabbedA", "DroppedA", "Beats")),
            "Train": ("train", "TRAIN_X1", None, ("RestingA", "GrabbedA", "DroppedA")),
            "Plane": ("plane", "PLANE_X1", None, ("RestingA", "GrabbedA", "DroppedA")),
            "Rubber Duo Ball": ("duo-ball", "BALL_D1", None, ("RestingA", "GrabbedA", "DroppedA")),
            # The Beach Ball's update shows only UsedG and UsedH of its rolling groups (babyz/toys.md#the-beach-ball).
            "Beach Ball": ("beach-ball", "BALL_B2", None, ("RestingA", "GrabbedA", "DroppedA", "UsedG", "UsedH")),
            "Rubber Ducky": ("ducky", "DUCKY_X1", None, ("RestingA", "GrabbedA", "DroppedA")),
            "Stuffed Man": ("stuffed-man", "CHEW_W1", None, ("RestingA", "GrabbedA", "DroppedA")),
            "Tall Green Plant": ("tall-green-plant", "PLANT_X1", None, ("RestingA", "GrabbedA", "DroppedA")),
            "Yellow Flowers Plant": ("yellow-flowers-plant", "PLANT_X2", None, ("RestingA", "GrabbedA", "DroppedA")),
            "Dogz Plush": ("dogz-plush", "CHEW_D1", None, ("RestingA", "GrabbedA", "DroppedA")),
            "Catz Plush": ("catz-plush", "CHEW_C1", None, ("RestingA", "GrabbedA", "DroppedA")),
            "Sponge": ("sponge", "SPONGE_X1", None, ("RestingA", "GrabbedA", "DroppedA", "Scrubbing")),
            # The Rag's Scrubbing group plays while the hand rubs the baby with it (babyz/toys.md#the-rag).
            "Rag": ("rag", "RAG_X1", None, ("RestingA", "GrabbedA", "DroppedA", "Scrubbing")),
            # The Towel has the Rag's code and groups (babyz/toys.md#the-towel).
            "Towel": ("towel", "TOWEL_X1", None, ("RestingA", "GrabbedA", "DroppedA", "Scrubbing")),
            # The Blue Brush's UsedA group plays while the hand brushes the top of the baby's head with it
            # (babyz/toys.md#the-blue-brush).
            "Blue Brush": ("blue-brush", "BRUS_D1", None, ("RestingA", "GrabbedA", "DroppedA", "UsedA")),
            # The hand shows the Thermometer's Off group, and its On groups while it reads the illness of the baby
            # under it (babyz/toys.md#the-thermometer).
            "Thermometer": ("thermometer", "THERMOMETER_X1", None,
                            ("RestingA", "Off", "DroppedA", *(f"On{step}" for step in range(1, 8)))),
            # The Medicine Bottle shows its CapOn groups while it holds its dropper and its CapOff groups once a press
            # has taken the dropper out (babyz/toys.md#the-medicine-bottle).
            "Medicine Bottle": ("medicine-bottle", "MEDBOTTLE_X1", None,
                                ("RestingCapOn", "GrabbedCapOn", "DroppedCapOn", "RestingCapOff", "GrabbedCapOff",
                                 "DroppedCapOff")),
            "Cracker Box": ("cracker-box", "CRACKER_BOX_X1", None, ("RestingA", "GrabbedA", "DroppedA")),
            **{f"Cracker {n}": (f"cracker-{n}", f"CRACKER_X{n}", None, ("RestingA", "GrabbedA", "DroppedA"))
               for n in range(1, 5)},
            # The Cookie Jar shows FloorLidOpen while its lid is open
            # (babyz/toys.md#the-cracker-box-and-the-cookie-jar).
            "Cookie Jar": ("cookie-jar", "COOKIE_JAR_X1", None, ("RestingA", "GrabbedA", "DroppedA", "FloorLidOpen")),
            "Cookie": ("cookie", "COOKIE_X1", None, ("RestingA", "GrabbedA", "DroppedA")),
            # The Watering Can shows its Pour groups while the hand pours with it (babyz/toys.md#the-watering-can).
            "Watering Can": ("watering-can", "WCAN_X1", None,
                             ("RestingA", "GrabbedA", "DroppedA", "PourA", "PourB", "PourC")),
            # A seed box and its seed, whose filmstrips end in the letter of the box's flower
            # (babyz/toys.md#the-seed-boxes-and-their-seeds).
            **{f"{flower} Seeds": (f"{flower.lower()}-seeds", f"SBOX_{flower[0]}1", None,
                                   ("RestingA", "GrabbedA", "DroppedA")) for flower in SEEDS},
            **{flower: (f"{flower.lower()}-seed", f"SEED_{flower[0]}1", None, SEED_GROUPS) for flower in SEEDS},
            # A pillow that a closet gives the hand shows TakeOutA first, and a toy let go over a pillow presses it down
            # with UsedA (babyz/toys.md#the-white-and-blue-pillow).
            "White Pillow": ("white-pillow", "PILL_W1", None,
                             ("RestingA", "GrabbedA", "DroppedA", "TakeOutA", "UsedA")),
            "Blue Pillow": ("blue-pillow", "PILL_B1", None, ("RestingA", "GrabbedA", "DroppedA", "TakeOutA", "UsedA")),
            # A picture frame that a closet gives the hand shows MountedA, and a frame let go in a room without a wall
            # region drops to RestingA (babyz/toys.md#the-yellow-red-and-blue-picture-frame).
            **{f"{shade} Picture Frame": (f"{shade.lower()}-picture-frame", f"PICT_{shade[0]}1", None,
                                          ("RestingA", "GrabbedA", "DroppedA", "MountedA"))
               for shade in ("Yellow", "Red", "Blue")},
            # A new Cuckoo Clock rests on HangingA, which it comes to through MountedA, and one that fell on RestingA.
            # The cuckoo comes out with BirdA (babyz/toys.md#the-cuckoo-clock).
            "Cuckoo Clock": ("cuckoo-clock", "CLOC_C1", None,
                             ("HangingA", "GrabbedA", "DroppedA", "RestingA", "MountedA", "BirdA")),
            # The Flowers' bowl shows only GrabbedA: a new bowl its first frame, and the hand all of them over and over.
            # No routine of the bowl pushes another group (babyz/toys.md#the-flowers-and-the-butterflies).
            "Flowers": ("flowers", "BOWL_F1", None, ("GrabbedA",)),
            # The Red Toy Car shows each group for the heading it faces, SW first, as its constructor sets it, and its
            # own update drives it through its Driving, Beeping and Turning groups (babyz/toys.md#the-red-toy-car).
            # The Bubble Machine's update shows UsedA again and again (babyz/toys.md#the-bubble-machine).
            "Bubble Machine": ("bubble-machine", "BMACHINE_X1", None, ("RestingA", "GrabbedA", "DroppedA", "UsedA")),
            # The Block Bucket gives the hand copies of its blocks' models (babyz/toys.md#the-block-bucket,
            # babyz/toys.md#the-blocks).
            "Block Bucket": ("block-bucket", "BLOCK_BUCKET_X1", None, ("RestingA", "GrabbedA", "DroppedA")),
            **{block: (f"block-{block[-1].lower()}", f"BLOCK_{block[-1]}", None, BLOCK_GROUPS) for block in BLOCKS},
            "Red Toy Car": ("toy-car", "AUTO_R1", None,
                            tuple(f"{group}{heading}" for heading in ("SW", "SE", "NW", "NE")
                                  for group in ("Resting", "Grabbed", "Dropped", "Driving", "Beeping"))
                            + tuple(f"Turning{turn}" for turn in ("SESW", "SWNW", "NWNE", "NESE", "SENE", "NENW", "NWSW",
                                                                  "SWSE"))),
            # Surprise.toy's closed gift box and separate lid spawned on open (babyz/toys.md).
            "Surprise": ("surprise-box", "PRES_W1", None, SURPRISE_BOX_GROUPS),
            "Surprise Lid": ("surprise-lid", "PRES_W2", None, SURPRISE_LID_GROUPS)}
    return toys


# Host records identify a module. A box's second class is not another module.
CARRIED_MODULES = tuple(sorted((movable_filmstrips().keys() - TREATS.keys() - SEEDS.keys() - BLOCKS.keys()
                                - {"Surprise Lid"})
                               | TURNING_TOYS.keys() | ALL_DOLLS | PICTURE_BOOKS.keys()))


def larger_layout_toys(game_dir: Path, larger, smaller) -> list[str]:
    """Toys omitted by the smaller first fill that can still have a saved place in the house."""
    present = dict(smaller)
    return [toy for toy, _ in larger if toy not in present and toy in CARRIED_MODULES
            and (game_dir / "Resource/Toyz" / f"{toy}.toy").is_file()]


def movable_toy_view(game_dir: Path, width: int, height: int, colors: list[str], toy_name: str, placement=None,
                     instance: str = "", center: tuple[int, int] | None = None, room: str = "Nursery", *,
                     hidden: bool = False, garment: str | None = None, nursery_picture: bytes | None = None,
                     larger_only: bool = False) -> str:
    """A toy the hand carries (web/babyz/intercom.mjs), centred on its Nursery first-fill point or on `center`. A toy of
    another `room` carries that room's name and starts its id with it, so that each room keeps its own toys and the
    house page holds each id once. A `hidden` toy is the model of the copies a closet gives the hand. A `garment` is
    the clothing module whose filmstrip the toy shows, as a garment in the hand, which is dirty when its name starts
    with "Dirty" (babyz/clothing.md#a-garment-in-the-hand)."""
    size = placement.size if placement is not None else FIRST_FILL_SIZES.get((room, toy_name),
                                                                              NEW_TOY_SIZES.get(toy_name))
    settings = "" if size is None else f' data-toy-size="{size}"'
    if larger_only:
        settings += ' data-larger-only=""'
    if placement is not None:
        left, top, right, bottom = placement.rect
        friction, elasticity = placement.friction, placement.elasticity
        placement_key = f"{left},{top},{right},{bottom},{friction},{elasticity}"
        if placement.gravity != 50 or placement.floor_offset:
            placement_key += f",{placement.gravity}"
        if placement.floor_offset:
            placement_key += f",{placement.floor_offset}"
        if toy_name in PICTURE_BOOKS:
            placement_key += f",p{placement.book_page}"
        settings += f' data-placement="{placement_key}" data-gravity="{placement.gravity}"'
        settings += f' data-floor-offset="{placement.floor_offset}"'
        settings += f' data-friction="{friction}" data-elasticity="{elasticity}"'
    elif toy_name in NEW_TOY_GRAVITY:
        settings += f' data-gravity="{NEW_TOY_GRAVITY[toy_name]}"'
    if toy_name in CARRIED_MODULES and not garment and toy_name != "Medicine Dropper":
        settings += f' data-toy-module="{escape(toy_name)}"'
        if hidden and not larger_only:
            settings += ' data-closet-model=""'
    source = restored_source_module(toy_name)
    adjectives = placement.adjectives if placement is not None else ()
    fixed = ({2: 55, 6: 9, 12: 100} if toy_name in TREATS else
             RESTORED_ADJECTIVES.get(toy_name) or
             FRESH_TOY_ADJECTIVES.get("Block" if toy_name in BLOCKS else source or toy_name))
    if not adjectives and fixed:
        # InitToy sets kind 6. AlpoSprite starts with gravity 50, floor offset 0 and slot 38 at 0.
        values = {0: 6, 8: size if size is not None else -1, 21: NEW_TOY_GRAVITY.get(toy_name, 50), 22: 0, 38: 0, **fixed}
        adjectives = tuple(values.get(i, -1) for i in range(39))
    if adjectives:
        settings += f' data-toy-adjectives="{",".join(map(str, adjectives))}"'
    if toy_name in ALL_DOLLS or toy_name in TURNING_TOYS or toy_name == "Medicine Dropper":
        path = game_dir / "Resource/Toyz" / f"{source or toy_name}.toy"
        if path.is_file():
            module = PeFile(path)
            settings += toy_class_setting(module)
            if toy_name not in RESTORED_DOLLS:
                settings += toy_banner(module)
    if toy_name in ALL_DOLLS:
        # The page draws each pose about its centre, with ball 6 as the moving grip (web/babyz/doll.mjs).
        if placement is not None:
            center = saved_center(placement.rect, toy_name)
        return movable_toy_element(width, height, toy_name, RESTING_3D_TOYS[toy_name][1], instance, room,
                                   settings + f' data-doll="{toy_name}"', *center, [], hidden)
    if toy_name in TURNING_TOYS:
        toy_id, roll = TURNING_TOYS[toy_name]
        # The Rattle can turn on three axes in a baby's hand. The loose toy only needs the roll frames.
        module = PeFile(game_dir / "Resource/BabyzRez.dll")
        report = toy_materials(module, colors, RESTING_3D_TOYS[toy_name][0], toy_name, roll,
                               skeleton=restored_skeleton(toy_name))
        model = json.dumps(toy_model(module, colors, toy_name, report), separators=(",", ":"))
        settings += f' data-rattle-model="{escape(model)}"'
        images, (dx, dy) = turning_toy_frames(game_dir, width, height, colors, toy_name, center,
                                              placement.rect if placement is not None else None)
        return movable_toy_element(width, height, toy_name, toy_id, instance, room, settings, dx, dy, images, hidden)
    if toy_name == "Medicine Dropper":
        # The dropper can suckle (GetIsSuckleable, module RVA 0x14d0), its medicine, adjective 16, is 100 (module RVA
        # 0x1120-0x126c), it holds its dose, byte 0x4570 (VA 0x62443a), and it is not saveable, byte 0x3de0
        # (VA 0x6243ce, babyz/toys.md#the-medicine-dropper).
        settings += ' data-suckle="" data-medicine="100" data-dose="1" data-unsaved=""'
        # Copies made by a travelling bottle take the model with them. Every script frame has the same pose.
        module = PeFile(game_dir / "Resource/BabyzRez.dll")
        report = toy_materials(module, colors, "DROPPER", toy_name, 0, frame=0)
        model = json.dumps(toy_model(module, colors, toy_name, report), separators=(",", ":"))
        settings += f' data-dropper-model="{escape(model)}"'
        images = dropper_frames(game_dir, colors)
        return movable_toy_element(width, height, toy_name, "medicine-dropper", instance, room, settings, *center,
                                   images, hidden)
    toys = movable_filmstrips()
    initial_group = 1
    if toy_name in PICTURE_BOOKS:
        from tools.babyz.closet import slug
        initial_group = placement.book_page if placement else 1
        settings += f' data-picture-book="{initial_group}"'
        settings += f' data-book-lessons="{escape(json.dumps(BOOK_LESSONS[toy_name]))}"'
        groups = BOOK_SPREADS + ("PreGrabbed", "GrabbedA", "DroppedA", "ForePage", "BackPage")
        toys[toy_name] = (slug(toy_name), PICTURE_BOOKS[toy_name], None, groups)
    if garment:
        # closet imports this module, so it is imported here. A dirty diaper shows the filmstrip's Dirty groups
        # (Sprite_Clot_Diaper::RunClicksGrabbed, VA 0x6abe7b).
        from tools.babyz.closet import module_string, slug
        clothes = PeFile(game_dir / "Resource/Clothes" / f"{garment}.clo")
        state = "Dirty" if toy_name.startswith("Dirty ") else "A"
        toys[toy_name] = (slug(toy_name), module_string(clothes, 1002).upper(), None,
                          tuple(group + state for group in ("Resting", "Grabbed", "Dropped")))
        settings += f' data-gravity="{GARMENT_GRAVITY}" data-garment="{garment}"'
    toy_id, name, center_point, groups = toys[toy_name]
    if toy_name in FRAME_PICTURES:
        # Only the Nursery's own frames start hanging. The camera and closet models start on RestingA,
        # but the hand can take any frame to a room with a wall (Sprite_Pict::RunClicksDropped).
        groups = ("HangingA", *groups) if nursery_picture is not None else (*groups, "HangingA")
        settings += ' data-wall-frame=""'
    center = center or center_point
    module, kind = {**TREATS, **SEEDS, **BLOCKS}.get(toy_name, (source or toy_name, None))
    if toy_name in TREATS:
        # A treat's InitToyExtraCode makes it edible, adjective 12 at 100, and leaves its flavor, adjective 7, at the -1
        # of AlpoSprite's constructor (Cracker Box and Cookie Jar RVA 0x11f0, VA 0x63f1b2,
        # babyz/toys.md#the-cracker-box-and-the-cookie-jar).
        settings += ' data-edible="100" data-flavor="-1"'
    if toy_name == "Surprise":
        settings += ' data-surprise-box=""'
    elif toy_name == "Surprise Lid":
        settings += ' data-surprise-lid=""'
    toy = clothes if garment else PeFile(game_dir / "Resource/Toyz" / f"{module}.toy")
    banner_sprite = "PLID_W1" if toy_name == "Surprise Lid" else "PRES_W1" if toy_name in SURPRISE_TOYS else name
    settings += toy_banner(toy, banner_sprite)
    # The second LoadInfo entry is the seed and the flower it becomes, or the Surprise Lid, separate from the box.
    if not garment and toy_name not in TREATS:
        settings += toy_class_setting(toy, 1 if toy_name in SEEDS or toy_name == "Surprise Lid" else 0)
    petz_frames = None if garment else petz_frames_of(toy, name)
    if petz_frames is not None:
        frames = petz_frames
        groups, extra_settings = petz_toy_groups_and_attrs(toy, toy_name, groups)
        settings += extra_settings
    else:
        frames = (surprise_frames(toy, name, colors) if toy_name in SURPRISE_TOYS else
                  decode_legacy_filmstrip(toy.get("FLH", name), toy.get("FLM", name))["frames"])
    if toy_id in BALLS:
        # A ball also shows the rolling groups its filmstrip names. Sprite_Ball::RunUpdate pushes none that the
        # filmstrip lacks (GetCommentIndex below 0, VA 0x691e08, babyz/toys.md#the-roll-of-the-balls).
        groups += tuple(group for group in ROLLING_GROUPS if any(frame["name"] == group for frame in frames))
    # A toy that the baby uses shows the UsedA group its filmstrip names, and a plush one of its Chew groups
    # (babyz/toys.md#what-a-used-toy-does).
    groups += tuple(group for group in USED_GROUPS.get(toy_id, ())
                    if group not in groups and any(frame["name"] == group for frame in frames))
    if garment and not any(frame["name"] == groups[0] for frame in frames):
        # Three installed garments name their resting frame DroppedA. Filmstrip::PushGroup shows nothing for a name that
        # the filmstrip lacks (VA 0x426130), so they rest on the last frame of their drop.
        drop = filmstrip_group(frames, named_frame(frames, name, groups[2]))
        frames = [*frames, {**drop[-1], "name": groups[0]}]
    rest = frames[named_frame(frames, name, groups[initial_group - 1])]
    if placement is None:
        dx, dy = centering_offset(rest, center)
    else:
        dx, dy = saved_frame_offset(rest, placement.rect, width, height, toy_name, clip_to_playpen=True)
    images = []
    picture = nursery_picture
    if picture is None and toy_name in FRAME_PICTURES:
        picture = PeFile(game_dir / "Resource/BabyzRez.dll").get("BMP", FRAME_PICTURES[toy_name])
    for page, group in enumerate(groups, 1):
        start = named_frame(frames, name, group)
        for index, frame in enumerate(filmstrip_group(frames, start)):
            # A block's faces are marked, and of a roll that never plays only the faces are kept (BLOCK_GROUPS).
            face = ""
            if toy_name in BLOCKS and group.startswith("ShortRoll"):
                if index in BLOCK_FACES:
                    face = ' data-neutral=""'
                elif group not in BLOCK_ROLLS:
                    continue
            if toy_name == "Cuckoo Clock":
                dial = frames[min(named_frame(frames, name, "HangingA"), start + index) + CLOCK_FACE_STEP]
                face = f' data-face="{dial["left"]},{dial["top"]},{dial["right"]},{dial["bottom"]}"'
            w, h = frame["width"], frame["height"]
            if "rgba" in frame:
                if picture is not None:
                    inset = frames[start + index + 9]
                    src = image_source(composite_rgba_framed_picture(frame, inset, picture, colors))
                    face = f' data-inset="{inset["left"]},{inset["top"]},{inset["width"]},{inset["height"]}"'
                else:
                    src = frame_source(frame, colors)
            else:
                pixels = [None] * (w * h)
                draw_frame(pixels, w, h, frame, -frame["left"], -frame["top"])
                if toy_name in PICTURE_BOOKS and page <= len(BOOK_SPREADS):
                    # Only a resting spread shows its two pictures. DrawFilmstripImage masks index 253 and places them
                    # relative to the book's draw rectangle (Sprite_Picture_Book_Base::draw_current_page_images, VA 0x6a4e5f).
                    for side, x, y in (("l", 12, 30), ("r", 125, 17)):
                        art = frames[named_frame(frames, name, f"p{page}{side}")]
                        draw_frame(pixels, w, h, art, x - art["left"], y - art["top"])
                if picture is not None:
                    inset = frames[start + index + 9]
                    draw_framed_picture(pixels, frame, inset, picture, colors)
                    face = f' data-inset="{inset["left"]},{inset["top"]},{inset["width"]},{inset["height"]}"'
                src = image_source(sprite_png({"width": w, "height": h, "indices": pixels}, colors))
            visible = "" if page == initial_group and index == 0 else ' display="none"'
            images.append(f'<image data-toy-frame="{group}"{face} x="{frame["left"]}" y="{frame["top"]}" '
                          f'width="{w}" height="{h}" href="{src}"{visible}/>')
    if nursery_picture is not None:
        inside = frames[named_frame(frames, name, "HangingA") + 9]
        images.append(f'<image data-picture-inset="" display="none" width="{inside["width"]}" height="{inside["height"]}"/>')
    if toy_name == "Cuckoo Clock":
        # The hands, which the clock's update draws over the frame, and then the pendulum's frames, of which it shows
        # one (web/babyz/cuckoo-clock.mjs).
        images.append(f'<path data-clock-hands="" fill="{colors[CLOCK_HAND_COLOR]}" d=""/>')
        for frame in filmstrip_group(frames, named_frame(frames, name, "TimeA")):
            w, h = frame["width"], frame["height"]
            src = frame_source(frame, colors)
            images.append(f'<image data-clock-swing="" x="{frame["left"]}" y="{frame["top"]}" '
                          f'width="{w}" height="{h}" href="{src}" display="none"/>')
    # A treat's model is named for its kind, whatever its class, and so is a block's.
    label = kind.capitalize() if toy_name in TREATS or toy_name in BLOCKS else toy_name
    return movable_toy_element(width, height, label, toy_id, instance, room, settings, dx, dy, images, hidden, kind)


def movable_toy_element(width: int, height: int, toy_name: str, toy_id: str, instance: str, room: str, settings: str,
                        dx: int, dy: int, images: list[str], hidden: bool = False, kind: str | None = None) -> str:
    element = f"{toy_id}{instance}"
    if room != "Nursery":
        element = f"{room.lower().replace(' ', '-')}-{element}"
        settings = f' data-room="{room}"' + settings
    shown = ' display="none"' if hidden else ""
    return (f'<svg class="movable-toy"{shown} viewBox="0 0 {width} {height}"><g id="{element}" data-toy-kind="{kind or toy_id}" tabindex="0" '
            f'role="button" aria-label="{toy_name}" aria-pressed="false"{settings} transform="translate({dx} {dy})">'
            + "".join(images) + "</g></svg>")


def garment_model(game_dir: Path, width: int, height: int, garment: str, room: str) -> str:
    """The model of the copies that the hand takes of an added garment, a 3D toy without pictures of its own: the page
    draws it as it draws the baby (web/babyz/live-models.mjs, babyz/clothing.md#a-garment-in-the-hand)."""
    # closet imports this module, so it is imported here.
    from tools.babyz.closet import slug
    settings = f' data-gravity="{GARMENT_GRAVITY}" data-garment="{garment}" data-model=""'
    path = game_dir / "Resource/Clothes" / f"{garment}.clo"
    if path.is_file():
        settings += toy_banner(PeFile(path))
    return movable_toy_element(width, height, garment, slug(garment), "", room, settings, width // 2, height // 2, [])


def bubble_layer(game_dir: Path, room: str, width: int, height: int, colors: list[str]) -> str:
    """The layer a room's bubbles are drawn in, above its toys (web/babyz/bubbles.mjs): hidden, one group for each size
    class with the frames of its Used group and its Pop group, the models of the bubbles the page makes. Sprite_Bubble::
    InitBubble loads \\Art\\Sprites\\Bubble\\Bubble.flm, the filmstrip BUBBLE of BabyzRez.dll (VA 0x659f2d,
    babyz/toys.md#the-bubble-machine). The hand does not take a bubble, so its frames take no press."""
    rez = PeFile(game_dir / "Resource/BabyzRez.dll")
    frames = decode_legacy_filmstrip(rez.get("FLH", "BUBBLE"), rez.get("FLM", "BUBBLE"))["frames"]
    groups = []
    for number, letter in enumerate(BUBBLE_CLASSES):
        images = []
        for group in ("Used", "Pop"):
            for frame in filmstrip_group(frames, named_frame(frames, "BUBBLE", group + letter)):
                w, h = frame["width"], frame["height"]
                pixels = [None] * (w * h)
                draw_frame(pixels, w, h, frame, -frame["left"], -frame["top"])
                src = image_source(sprite_png({"width": w, "height": h, "indices": pixels}, colors))
                visible = "" if not images else ' display="none"'
                images.append(f'<image data-bubble-frame="{group}" x="{frame["left"]}" y="{frame["top"]}" '
                              f'width="{w}" height="{h}" href="{src}"{visible}/>')
        groups.append(f'<g data-bubble-class="{number}" display="none">{"".join(images)}</g>')
    slug = room.lower().replace(" ", "-")
    return (f'<svg class="toy-bubbles" viewBox="0 0 {width} {height}"><g id="{slug}-bubbles" data-bubble-layer="" '
            f'data-room="{room}" aria-hidden="true">' + "".join(groups) + "</g></svg>")


def picture_book_sounds(resources: Path, language: str, names) -> dict:
    from tools.babyz.closet import slug

    sounds = {}
    for book, strip in PICTURE_BOOKS.items():
        if book in names:
            module = PeFile(resources / f"Toyz/{book}.toy")
            sounds[slug(book)] = sound_bank(module, module, language, "SOUNDS_" + strip,
                                             {"open": range(9), "turn": range(9, 16)})
    return sounds


def doll_sounds(resources: Path, language: str, names) -> tuple[dict, list]:
    """The doll modules' own recordings for each room's pickup, drop and contact events."""
    sounds, calls = {}, []
    for index, doll in enumerate(("Teddy Bear", "Big Teddy Bear", "Panda Bear", "Clown Doll", "Pink Rag Doll",
                                  "Brown Rag Doll"), 1):
        if doll not in names:
            continue
        module = PeFile(resources / f"Toyz/{doll}.toy")
        kind = RESTING_3D_TOYS[doll][1]
        groups = {"own": range(7)}
        call = f'playFoley(toySounds["{kind}"], "own")'
        if doll == "Clown Doll":
            # Clown Doll's PlayFoleySound also tries slots 7 to 15 before the ordinary seven (RVA 0x12bc-0x1317).
            groups["extra"] = range(7, 16)
            call = ('{ if (((Math.random() * 32768) >> 2) % 100 < 75) playFoley(toySounds["clown-doll"], "extra"); '
                    + call + '; }')
        sounds[kind] = sound_bank(module, module, language, f"SOUNDS_DOLL_T{index}", groups)
        calls += [(f"{kind}-{event}", call) for event in ("pickup", "drop", "contact")]
    restored = [doll for doll in RESTORED_DOLLS if doll in names]
    teddy = resources / "Toyz/Teddy Bear.toy"
    if restored and teddy.is_file():
        if "teddy-bear" not in sounds:
            module = PeFile(teddy)
            sounds["teddy-bear"] = sound_bank(module, module, language, "SOUNDS_DOLL_T1", {"own": range(7)})
        for doll in restored:
            kind = RESTING_3D_TOYS[doll][1]
            calls += [(f"{kind}-{event}", 'playFoley(toySounds["teddy-bear"], "own")')
                      for event in ("pickup", "drop", "contact")]
    return sounds, calls


def frame_hook_audio(resources: Path, language: str, *, house: bool) -> tuple[str, str]:
    """A frame plays one of its own three hooks on mounting (foley 5, module RVA 0x11f0).
    A camera frame can come from any room and the chest can carry a frame to another room.
    Listen once per color for the event that bubbles from the frame's original scene."""
    sounds = {}
    for name in (FRAME_PICTURES if house else ("Red Picture Frame",)):
        path = resources / "Toyz" / f"{name}.toy"
        if path.is_file():
            module = PeFile(path)
            sounds[name.lower().replace(" ", "-")] = sound_bank(
                module, module, language, f"SOUNDS_PICT_{name[0]}1", {"hook": range(3)})
    if not sounds:
        return "", ""
    data = f'<script type="application/json" id="frame-hook-audio">{json.dumps(sounds)}</script>\n'
    return data, """
for (const [kind, bank] of Object.entries(JSON.parse(document.getElementById("frame-hook-audio").textContent))) {
  document.addEventListener("babyz-" + kind + "-hook", () => playFoley(bank, "hook"));
}"""


def picture_tools(colors: list[str]) -> str:
    """Install the shared chooser before the first toy module binds a picture frame."""
    picker = Path(__file__).with_name("picture_frame.mjs").read_text(encoding="utf-8")
    return (f'<template id="picture-tools"><input hidden type="file" accept=".bmp,image/bmp">'
            f'<canvas data-palette="{",".join(colors)}"></canvas></template>'
            f'<script type="module">{picker}</script>')


def container_models(game_dir: Path, names: set[str]) -> tuple[list[str], list[str], list[str], list[str], list[str]]:
    # The Medicine Bottle gives the hand copies of the hidden model of its Medicine Dropper, which the medicine cabinet
    # takes back (babyz/toys.md#the-medicine-dropper).
    droppers = (["Medicine Dropper"] if "Medicine Bottle" in names
                and (game_dir / "Resource/Toyz/Medicine Dropper.toy").is_file() else [])
    # A seed box gives the hand copies of the hidden model of its seed (babyz/toys.md#the-seed-boxes-and-their-seeds).
    seeds = [seed for seed, (box, _) in SEEDS.items() if box in names]
    # The Block Bucket gives the hand copies of the hidden models of its blocks, one for each filmstrip of Block.toy
    # (babyz/toys.md#the-blocks).
    blocks = (list(BLOCKS) if "Block Bucket" in names
              and (game_dir / "Resource/Toyz/Block.toy").is_file() else [])
    treats = [treat for treat, (box, _) in TREATS.items() if box in names]
    # Opening a closed Surprise Box spawns a separate Surprise Lid from its hidden model (babyz/toys.md).
    lids = (["Surprise Lid"] if "Surprise" in names
            and (game_dir / "Resource/Toyz/Surprise.toy").is_file() else [])
    return seeds, blocks, droppers, treats, lids


def room_toys(game_dir: Path, room: str, toys: list[tuple[str, tuple[int, int]]], width: int, height: int,
              colors: list[str], language: str, models: list[str] = (),
              garments: dict[str, Garment | AddedGarment] | None = None, *,
              placements: dict[str, list[SavedToyPlacement]] | None = None, larger_only=()) -> tuple[str, str, str]:
    """The carried toys of a room's first fill, each at its point and in the given draw order, carried, thrown and kept
    as the Nursery's ball (babyz/toys.md#the-hand-and-a-toy): their layers with the module that binds them, the data
    block of their sounds and the page lines that play them. The lines listen on the room's own scene, so that on the
    house page each room plays its own toys. Each of `models` is a hidden toy above them, the model of the copies that
    the room's closet gives the hand of a toy its first fill does not place (babyz/rooms.md#the-closets). The models of
    the `garments`, by their modules' names, and of their dirty diapers lie in a template, so that a browser loads a
    garment's pictures only once the hand takes one. With `placements`, each name in `toys` draws its saved copies in
    record order, which the full sort on room entry keeps at equal depths (web/babyz/draw-order.mjs). Put the hidden
    models before them so the closet always gives a new toy without a saved copy's session ID or physics."""
    views = []
    if placements is None:
        views = [movable_toy_view(game_dir, width, height, colors, toy, None, "", point, room) for toy, point in toys]
    # Reuse a closet model when the larger first fill places that same toy.
    models = [*models, *(toy for toy in larger_only if toy not in models)]
    views += [movable_toy_view(game_dir, width, height, colors, toy, None, "", (width // 2, height // 2), room,
                               hidden=True, larger_only=toy in larger_only) for toy in models]
    if placements is not None:
        copies = [(record.record, toy, record, suffix) for toy, _ in toys
                  for record, suffix in toy_instances(placements[toy])]
        views.extend(movable_toy_view(game_dir, width, height, colors, toy, record, suffix,
                                      saved_center(record.rect, toy), room)
                     for _, toy, record, suffix in sorted(copies))
    if garments:
        worn = [(name, name) for name in garments] + [(f"Dirty {name}", name) for name, garment in garments.items()
                                                      if garment.kind == KINDS.index("Diaper") + 1]
        views.append('<template data-toy-models="">' + "".join(
            garment_model(game_dir, width, height, garment, room) if isinstance(garments[garment], AddedGarment) else
            movable_toy_view(game_dir, width, height, colors, toy, None, "", (width // 2, height // 2), room,
                             garment=garment) for toy, garment in worn) + "</template>")
    intercom = Path(__file__).resolve().parents[2] / "web/babyz/intercom.mjs"
    layer = "\n".join(views) + f'\n<script type="module">{intercom.read_text(encoding="utf-8")}</script>'
    names = [toy for toy, _ in toys] + list(models)
    return room_toy_effects(game_dir, room, names, width, height, colors, language, layer, garments=bool(garments))


def room_toy_effects(game_dir: Path, room: str, names, width: int, height: int, colors: list[str], language: str,
                     layer: str = "", *, garments: bool = False, nursery_frame: bool = False) -> tuple[str, str, str]:
    """Give a room one set of sounds and supporting scripts, whatever order its toys draw in."""
    resources = game_dir / "Resource"
    listing, waves = resources / "BabyzRez.dll", resources / "BabyzSnd.dll"
    shared = listing.is_file() and waves.is_file()
    sounds, calls = doll_sounds(resources, language, names)
    if nursery_frame:
        calls += [("red-picture-frame-pickup", 'playFoley(propSounds, "framePickup")'),
                  ("red-picture-frame-drop", 'playFoley(propSounds, "frameDrop")'),
                  ("red-picture-frame-contact", 'playFoley(propSounds, "frameDrop")')]
    state = ""
    if {"Rubber Star Ball", "Rubber Duo Ball"} & set(names):
        sounds["pickup"] = (sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                       {"pickup": STAR_BALL_PICKUP}) if shared else {})
    if "Rubber Star Ball" in names:
        ball = PeFile(resources / "Toyz/Rubber Star Ball.toy")
        sounds["ball"] = sound_bank(ball, ball, language, "SOUNDS_BALL_S1", {"drop": [0]})
        calls += [("star-ball-pickup", 'playFoley(toySounds.pickup, "pickup")'),
                  ("star-ball-drop", 'playFoley(toySounds.ball, "drop", 0)'),
                  ("star-ball-contact", 'playFoley(toySounds.ball, "drop", 0)')]
    if "Rubber Duo Ball" in names:
        # The Duo Ball's foley is the Star Ball's code: flavor 9's pickup and slot 0 of its own list, ball.wav, for a
        # slow drop and a contact (babyz/toys.md#the-rubber-duo-ball).
        duo = PeFile(resources / "Toyz/Rubber Duo Ball.toy")
        sounds["duoBall"] = sound_bank(duo, duo, language, "SOUNDS_BALL_D1", {"drop": [0]})
        calls += [("duo-ball-pickup", 'playFoley(toySounds.pickup, "pickup")'),
                  ("duo-ball-drop", 'playFoley(toySounds.duoBall, "drop", 0)'),
                  ("duo-ball-contact", 'playFoley(toySounds.duoBall, "drop", 0)')]
    if "Beach Ball" in names:
        # The Beach Ball's own foley plays slot 0 or 1 of its list for a pickup and slot 2 or 3 for a slow drop and a
        # contact (babyz/toys.md#the-beach-ball).
        beach = PeFile(resources / "Toyz/Beach Ball.toy")
        sounds["beachBall"] = sound_bank(beach, beach, language, "SOUNDS_BALL_B2", BEACH_BALL_SOUNDS)
        calls += [("beach-ball-pickup", 'playFoley(toySounds.beachBall, "pickup")'),
                  ("beach-ball-drop", 'playFoley(toySounds.beachBall, "drop")'),
                  ("beach-ball-contact", 'playFoley(toySounds.beachBall, "drop")')]
    balls = {"Rubber Star Ball", "Rubber Duo Ball", "Beach Ball"} & set(names)
    garden = ({"Watering Can"} | {f"{flower} Seeds" for flower in SEEDS} | set(SEEDS)) & set(names)
    plants = {"Tall Green Plant", "Yellow Flowers Plant"} & set(names)
    grounds = room_grounds(game_dir, room) if shared and (balls or garden or plants) else {}
    if grounds:
        # A ball's slow drop and contact play the ground's contact first, for the grounds the room has
        # (babyz/toys.md#the-ground-under-a-toy), and so do the Watering Can's and a seed box's, and a seed's slow
        # drop (babyz/toys.md#the-watering-can, babyz/toys.md#the-seed-boxes-and-their-seeds).
        sounds["ground"] = sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL", grounds)
        calls += [(f"surface-{ground}", f'playFoley(toySounds.ground, "{ground}")') for ground in grounds]
    plastic = {"Floor Piano", "Drum", "Train", "Plane", "Block Bucket", "Intercom"} & set(names) | plants
    books = picture_book_sounds(resources, language, names)
    sounds.update(books)
    for kind in books:
        calls += [(f"{kind}-{event}", f'playFoley(toySounds["{kind}"], "open")') for event in ("pickup", "drop")]
        calls += [(f"{kind}-contact", 'playFoley(toySounds.plastic, "contact")'),
                  (f"{kind}-turn", f'playFoley(toySounds["{kind}"], "turn")')]
    rattles = [name for name in ("Rattle", *RESTORED_RATTLES) if name in names]
    if plastic or books or {"Firetruck"} & set(names) or rattles:
        sounds["plastic"] = (sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                        {"contact": PLASTIC_DROP}) if shared else {})
    if plastic:
        sounds["plasticPickup"] = (sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                              {"pickup": PLASTIC_PICKUP}) if shared else {})
    if "Floor Piano" in names:
        # Flavor 8's pickup, then a recording of its own for each key, and flavor 8's drop and contact
        # (babyz/toys.md#the-floor-piano).
        piano = PeFile(resources / "Toyz/Floor Piano.toy")
        sounds["piano"] = sound_bank(piano, piano, language, "SOUNDS_PIANO_F1", PIANO_SOUNDS)
        calls += [("floor-piano-pickup", 'playFoley(toySounds.plasticPickup, "pickup")'),
                  ("floor-piano-drop", 'playFoley(toySounds.plastic, "contact")'),
                  ("floor-piano-contact", 'playFoley(toySounds.plastic, "contact")'),
                  *((f"floor-piano-key{key}", f'playFoley(toySounds.piano, "key", {key - 1})') for key in range(1, 8))]
    if "Drum" in names:
        # Flavor 8's pickup, drop and contact, and its own recording for a beat (babyz/toys.md#the-drum).
        drum = PeFile(resources / "Toyz/Drum.toy")
        sounds["drum"] = sound_bank(drum, drum, language, "SOUNDS_DRUM_X1", DRUM_SOUNDS)
        calls += [("drum-pickup", 'playFoley(toySounds.plasticPickup, "pickup")'),
                  ("drum-drop", 'playFoley(toySounds.plastic, "contact")'),
                  ("drum-contact", 'playFoley(toySounds.plastic, "contact")'),
                  ("drum-beat", 'playFoley(toySounds.drum, "beat", 0)')]
    for kind in ("train", "plane", "block-bucket", "intercom", "tall-green-plant", "yellow-flowers-plant"):
        # Like the Nursery's Intercom, the cabinet's copy plays flavor 8's pickup, drop and contact
        # (babyz/nursery.md, babyz/toys.md#the-train-and-the-plane, babyz/toys.md#the-block-bucket).
        if kind.replace("-", " ").title() in names:
            calls += [(f"{kind}-pickup", 'playFoley(toySounds.plasticPickup, "pickup")'),
                      (f"{kind}-drop", 'playFoley(toySounds.plastic, "contact")'),
                      (f"{kind}-contact", 'playFoley(toySounds.plastic, "contact")')]
    if "Plane" in names and (resources / "Toyz/Plane.toy").is_file():
        plane_sounds = petz_propeller_plane_sounds(PeFile(resources / "Toyz/Plane.toy"))
        if plane_sounds is not None:
            sounds["propellerPlane"] = plane_sounds
            calls += [("plane-fly", 'playFoley(toySounds.propellerPlane, "fly")'),
                      ("plane-fly5", 'playFoley(toySounds.propellerPlane, "fly5")'),
                      ("plane-bank", 'playFoley(toySounds.propellerPlane, "bank")'),
                      ("plane-uturn", 'playFoley(toySounds.propellerPlane, "uturn")'),
                      ("plane-land", 'playFoley(toySounds.propellerPlane, "stop")')]
    if "Firetruck" in names:
        truck = PeFile(resources / "Toyz/Firetruck.toy")
        sounds["firetruck"] = sound_bank(truck, truck, language, "SOUNDS_TRUK_F1", FIRETRUCK_SOUNDS)
        calls += [("firetruck-pickup", 'playFoley(toySounds.firetruck, "pickup")'),
                  ("firetruck-drop",
                   '{ playFoley(toySounds.firetruck, "drop"); playFoley(toySounds.firetruck, "horn"); }'),
                  ("firetruck-contact", 'playFoley(toySounds.plastic, "contact")')]
    if "Rubber Ducky" in names:
        # The Ducky's PlayFoleySound plays one of its five squeaks for every foley type (Rubber Ducky RVA
        # 0x1280-0x12b5, babyz/toys.md#the-rubber-ducky).
        ducky = PeFile(resources / "Toyz/Rubber Ducky.toy")
        sounds["ducky"] = sound_bank(ducky, ducky, language, "SOUNDS_DUCKY_X1", {"squeak": range(5)})
        calls += [(f"ducky-{event}", 'playFoley(toySounds.ducky, "squeak")') for event in ("pickup", "drop", "contact")]
    if {"Dogz Plush", "Catz Plush"} & set(names):
        sounds["clothPickup"] = (sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                            {"pickup": CLOTH_PICKUP}) if shared else {})
    if {"Dogz Plush", "Catz Plush", "Stuffed Man"} & set(names):
        sounds["cloth"] = (sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                      {"contact": CLOTH_DROP}) if shared else {})
    if "Stuffed Man" in names:
        # A pickup or Sprite_Chew::SetUsed plays one of the two squeezes. Other foley goes to AlpoSprite with
        # flavor 10 (Stuffed Man RVA 0x1280, 0x114d).
        module = PeFile(resources / "Toyz/Stuffed Man.toy")
        sounds["stuffedMan"] = sound_bank(module, module, language, "SOUNDS_CHEW_W1", {"squeak": range(2)})
        calls += [(f"stuffed-man-{event}", 'playFoley(toySounds.stuffedMan, "squeak")') for event in ("pickup", "use")]
        calls += [(f"stuffed-man-{event}", 'playFoley(toySounds.cloth, "contact")') for event in ("drop", "contact")]
    for plush, kind, bank, listing_name in (("Dogz Plush", "dogz-plush", "dogzPlush", "SOUNDS_CHEW_D1"),
                                            ("Catz Plush", "catz-plush", "catzPlush", "SOUNDS_CHEW_C1")):
        if plush not in names:
            continue
        # Flavor 10's cloth pickup, drop and contact, and for a pickup or a slow drop now and then one of the six
        # recordings of its own list (babyz/toys.md#the-dogz-and-catz-plush).
        module = PeFile(resources / f"Toyz/{plush}.toy")
        sounds[bank] = sound_bank(module, module, language, listing_name, {"own": range(6)})
        calls += [(f"{kind}-pickup", 'playFoley(toySounds.clothPickup, "pickup")'),
                  (f"{kind}-drop", 'playFoley(toySounds.cloth, "contact")'),
                  (f"{kind}-contact", 'playFoley(toySounds.cloth, "contact")'),
                  *((f"{kind}-own{slot}", f'playFoley(toySounds.{bank}, "own", {slot})') for slot in range(6))]
    if garments:
        # A garment's foley, Sprite_Clot_Flat::PlayFoleySound, passes to AlpoSprite's with the flavor 10 of every
        # clothing module: the cloth pickup, drop and contact (VA 0x699cf6-0x699d18, 0x643791, White Diaper RVA
        # 0x114d-0x1153, babyz/clothing.md#a-garment-in-the-hand).
        sounds.setdefault("clothPickup", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                                    {"pickup": CLOTH_PICKUP}) if shared else {})
        sounds.setdefault("cloth", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                              {"contact": CLOTH_DROP}) if shared else {})
        calls += [("garment-pickup", 'playFoley(toySounds.clothPickup, "pickup")'),
                  ("garment-drop", 'playFoley(toySounds.cloth, "contact")'),
                  ("garment-contact", 'playFoley(toySounds.cloth, "contact")')]
    for pillow, kind in (("White Pillow", "white-pillow"), ("Blue Pillow", "blue-pillow")):
        if pillow not in names:
            continue
        # A pillow keeps AlpoSprite::PlayFoleySound with its flavor 10: the cloth pickup, and the cloth drop for a slow
        # drop, a contact and a toy let go over it. The Attic's grounds are quiet, so the ground's contact before a drop
        # plays nothing (babyz/toys.md#the-white-and-blue-pillow).
        sounds.setdefault("clothPickup", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                                    {"pickup": CLOTH_PICKUP}) if shared else {})
        sounds.setdefault("cloth", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                              {"contact": CLOTH_DROP}) if shared else {})
        calls += [(f"{kind}-pickup", 'playFoley(toySounds.clothPickup, "pickup")'),
                  (f"{kind}-drop", 'playFoley(toySounds.cloth, "contact")'),
                  (f"{kind}-contact", 'playFoley(toySounds.cloth, "contact")')]
    for frame in [name for name in FRAME_PICTURES if name in names]:
        # A picture frame's own foley plays its hook sounds only for foley type 5, when it is mounted, and passes the
        # rest to AlpoSprite::PlayFoleySound with its flavor 12: the wooden pickup, and the wooden drop for a slow drop
        # and a contact. The Attic's grounds are quiet (Yellow Picture Frame RVA 0x11f0-0x1245,
        # babyz/toys.md#the-yellow-red-and-blue-picture-frame).
        sounds.setdefault("woodPickup", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                                   {"pickup": WOOD_PICKUP}) if shared else {})
        sounds.setdefault("wood", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                             {"contact": WOOD_DROP}) if shared else {})
        kind = frame.lower().replace(" ", "-")
        calls += [(f"{kind}-pickup", 'playFoley(toySounds.woodPickup, "pickup")'),
                  (f"{kind}-drop", 'playFoley(toySounds.wood, "contact")'),
                  (f"{kind}-contact", 'playFoley(toySounds.wood, "contact")')]
    if "Flowers" in names:
        # The Flowers' bowl keeps AlpoSprite::PlayFoleySound with its flavor 12, and its own list names no recording:
        # the wooden pickup, and the wooden drop for a slow drop and a contact (Flowers RVA 0x2dbd,
        # babyz/toys.md#the-flowers-and-the-butterflies).
        sounds.setdefault("woodPickup", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                                   {"pickup": WOOD_PICKUP}) if shared else {})
        sounds.setdefault("wood", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                             {"contact": WOOD_DROP}) if shared else {})
        calls += [("flowers-pickup", 'playFoley(toySounds.woodPickup, "pickup")'),
                  ("flowers-drop", 'playFoley(toySounds.wood, "contact")'),
                  ("flowers-contact", 'playFoley(toySounds.wood, "contact")')]
    if "Cuckoo Clock" in names:
        # The clock's own foley plays one of its three hooks for foley type 5, when it is hung, and its cuckoo for type
        # 7, and passes the rest to AlpoSprite::PlayFoleySound with its flavor 12: the wooden pickup, and the wooden
        # drop for a slow drop and a contact. Its update plays its tick each time the pendulum starts over. The update
        # runs in a module of its own (Cuckoo Clock RVA 0x15f0, 0x1350, babyz/toys.md#the-cuckoo-clock).
        cuckoo = PeFile(resources / "Toyz/Cuckoo Clock.toy")
        sounds["cuckooClock"] = sound_bank(cuckoo, cuckoo, language, "SOUNDS_CLOC_C1", CLOCK_SOUNDS)
        sounds.setdefault("woodPickup", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                                   {"pickup": WOOD_PICKUP}) if shared else {})
        sounds.setdefault("wood", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                             {"contact": WOOD_DROP}) if shared else {})
        calls += [("cuckoo-clock-pickup", 'playFoley(toySounds.woodPickup, "pickup")'),
                  ("cuckoo-clock-drop", 'playFoley(toySounds.wood, "contact")'),
                  ("cuckoo-clock-contact", 'playFoley(toySounds.wood, "contact")'),
                  ("cuckoo-clock-hook", 'playFoley(toySounds.cuckooClock, "hook")'),
                  ("cuckoo-clock-cuckoo", 'playFoley(toySounds.cuckooClock, "cuckoo", 0)'),
                  ("cuckoo-clock-tick", 'playFoley(toySounds.cuckooClock, "tick", 0)')]
        keeper = Path(__file__).resolve().parents[2] / "web/babyz/cuckoo-clock.mjs"
        layer += f'\n<script type="module">{keeper.read_text(encoding="utf-8")}</script>'
    if "Sponge" in names:
        # The Sponge has five drops, six wipes and flavor 8's contact
        # (babyz/toys.md#the-sponge).
        sponge = PeFile(resources / "Toyz/Sponge.toy")
        sounds["sponge"] = sound_bank(sponge, sponge, language, "SOUNDS_SPONGE_X1", SPONGE_SOUNDS)
        sounds.setdefault("plastic", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                                {"contact": PLASTIC_DROP}) if shared else {})
        calls += [("sponge-pickup", 'playFoley(toySounds.sponge, "own")'),
                  ("sponge-drop", 'playFoley(toySounds.sponge, "own")'),
                  ("sponge-scrub", 'playFoley(toySounds.sponge, "wipe")'),
                  ("sponge-contact", 'playFoley(toySounds.plastic, "contact")')]
    if "Rag" in names:
        # The Rag's foley is the Sponge's code: one of its five drops for a pickup and a slow drop, one of its six wipes
        # for a scrub, and flavor 8's contact (babyz/toys.md#the-rag).
        rag = PeFile(resources / "Toyz/Rag.toy")
        sounds["rag"] = sound_bank(rag, rag, language, "SOUNDS_RAG_X1", RAG_SOUNDS)
        sounds.setdefault("plastic", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                                {"contact": PLASTIC_DROP}) if shared else {})
        calls += [("rag-pickup", 'playFoley(toySounds.rag, "own")'),
                  ("rag-drop", 'playFoley(toySounds.rag, "own")'),
                  ("rag-scrub", 'playFoley(toySounds.rag, "wipe")'),
                  ("rag-contact", 'playFoley(toySounds.plastic, "contact")')]
    if "Towel" in names:
        # The Towel's foley has the Rag's bytes and its list the Rag's layout: five drops, then six wipes
        # (babyz/toys.md#the-towel).
        towel = PeFile(resources / "Toyz/Towel.toy")
        sounds["towel"] = sound_bank(towel, towel, language, "SOUNDS_TOWEL_X1", RAG_SOUNDS)
        sounds.setdefault("plastic", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                                {"contact": PLASTIC_DROP}) if shared else {})
        calls += [("towel-pickup", 'playFoley(toySounds.towel, "own")'),
                  ("towel-drop", 'playFoley(toySounds.towel, "own")'),
                  ("towel-scrub", 'playFoley(toySounds.towel, "wipe")'),
                  ("towel-contact", 'playFoley(toySounds.plastic, "contact")')]
    if "Blue Brush" in names:
        # The Blue Brush's own foley plays one of the four strokes of its own list for foley type 5, a stroke on the
        # baby's head, and passes the rest to AlpoSprite::PlayFoleySound with its flavor 12: the wooden pickup, and the
        # wooden drop for a slow drop and a contact (Blue Brush RVA 0x1270, babyz/toys.md#the-blue-brush).
        brush = PeFile(resources / "Toyz/Blue Brush.toy")
        sounds["blueBrush"] = sound_bank(brush, brush, language, "SOUNDS_BRUS_D1", {"stroke": range(4)})
        sounds.setdefault("woodPickup", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                                   {"pickup": WOOD_PICKUP}) if shared else {})
        sounds.setdefault("wood", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                             {"contact": WOOD_DROP}) if shared else {})
        calls += [("blue-brush-pickup", 'playFoley(toySounds.woodPickup, "pickup")'),
                  ("blue-brush-drop", 'playFoley(toySounds.wood, "contact")'),
                  ("blue-brush-contact", 'playFoley(toySounds.wood, "contact")'),
                  ("blue-brush-stroke", 'playFoley(toySounds.blueBrush, "stroke")')]
    if "Medicine Bottle" in names:
        # The Medicine Bottle keeps AlpoSprite::PlayFoleySound with its flavor 13: one of global slots 39 to 41 for a
        # pickup and one of slots 23 to 25 for a slow drop and a contact (babyz/toys.md#the-medicine-bottle).
        sounds["flavor13"] = (sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL", FLAVOR_13_SOUNDS)
                              if shared else {})
        calls += [("medicine-bottle-pickup", 'playFoley(toySounds.flavor13, "pickup")'),
                  ("medicine-bottle-drop", 'playFoley(toySounds.flavor13, "contact")'),
                  ("medicine-bottle-contact", 'playFoley(toySounds.flavor13, "contact")')]
    if "Medicine Dropper" in names:
        # The dropper's own foley plays one of its three contacts, droppercontact1 to 3, for a pickup, a slow drop and
        # a contact, one of slots 3 and 4, dropperin1 and 2, for type 5 and one of slots 5 and 6, dropperout1 and 2,
        # for type 7 (module RVA 0x1270, jump table at RVA 0x1344, babyz/toys.md#the-medicine-dropper).
        dropper = PeFile(resources / "Toyz/Medicine Dropper.toy")
        sounds["dropper"] = sound_bank(dropper, dropper, language, "SOUNDS_DROPPER_X1",
                                       {"contact": range(3), "in": (3, 4), "out": (5, 6)})
        calls += [("medicine-dropper-pickup", 'playFoley(toySounds.dropper, "contact")'),
                  ("medicine-dropper-drop", 'playFoley(toySounds.dropper, "contact")'),
                  ("medicine-dropper-contact", 'playFoley(toySounds.dropper, "contact")'),
                  ("medicine-dropper-in", 'playFoley(toySounds.dropper, "in")'),
                  ("medicine-dropper-out", 'playFoley(toySounds.dropper, "out")')]
    if "Thermometer" in names:
        kind = "thermometer"
        # The Thermometer keeps AlpoSprite::PlayFoleySound with its flavor 8: the plastic pickup, and the plastic drop
        # for a slow drop and a contact. Each step of its reading plays sound 0 of its own list, the beep
        # (Thermometer RVA 0x165d, babyz/toys.md#the-thermometer).
        thermometer = PeFile(resources / "Toyz/Thermometer.toy")
        sounds["thermometer"] = sound_bank(thermometer, thermometer, language, "SOUNDS_THERMOMETER_X1",
                                          {"beep": range(1)})
        sounds.setdefault("plasticPickup", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                                      {"pickup": PLASTIC_PICKUP}) if shared else {})
        sounds.setdefault("plastic", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                                {"contact": PLASTIC_DROP}) if shared else {})
        calls += [(f"{kind}-pickup", 'playFoley(toySounds.plasticPickup, "pickup")'),
                  (f"{kind}-drop", 'playFoley(toySounds.plastic, "contact")'),
                  (f"{kind}-contact", 'playFoley(toySounds.plastic, "contact")'),
                  (f"{kind}-beep", 'playFoley(toySounds.thermometer, "beep")')]
    if "Cracker Box" in names:
        # One of the box's two pickups for a pickup, and one of its four drops for a slow drop, a contact and the next
        # treat it makes. The Kitchen's grounds are quiet, so the ground's contact before a drop plays nothing
        # (babyz/toys.md#the-cracker-box-and-the-cookie-jar).
        box = PeFile(resources / "Toyz/Cracker Box.toy")
        sounds["crackerBox"] = sound_bank(box, box, language, "SOUNDS_CRACKER_BOX_X1", CRACKER_BOX_SOUNDS)
        calls += [("cracker-box-pickup", 'playFoley(toySounds.crackerBox, "pickup")'),
                  ("cracker-box-drop", 'playFoley(toySounds.crackerBox, "drop")'),
                  ("cracker-box-contact", 'playFoley(toySounds.crackerBox, "drop")')]
    if "Cookie Jar" in names:
        # The Cookie Jar's foley is the Cracker Box's with its own lists: one of its four pickups and one of its eight
        # drops (babyz/toys.md#the-cracker-box-and-the-cookie-jar).
        jar = PeFile(resources / "Toyz/Cookie Jar.toy")
        sounds["cookieJar"] = sound_bank(jar, jar, language, "SOUNDS_COOKIE_JAR_X1", COOKIE_JAR_SOUNDS)
        calls += [("cookie-jar-pickup", 'playFoley(toySounds.cookieJar, "pickup")'),
                  ("cookie-jar-drop", 'playFoley(toySounds.cookieJar, "drop")'),
                  ("cookie-jar-contact", 'playFoley(toySounds.cookieJar, "drop")')]
    for kind in sorted({TREATS[name][1] for name in names if name in TREATS}):
        # A treat keeps AlpoSprite::PlayFoleySound. Its flavor, adjective 7, keeps the -1 of AlpoSprite's constructor
        # (VA 0x63f1b2) and takes the default case: global slot 26 or 27 for a pickup, a slow drop and a contact
        # (VA 0x643791, babyz/toys.md#the-cracker-box-and-the-cookie-jar).
        sounds.setdefault("pickup", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                               {"pickup": STAR_BALL_PICKUP}) if shared else {})
        calls += [(f"{kind}-{event}", 'playFoley(toySounds.pickup, "pickup")') for event in ("pickup", "drop", "contact")]
    if rattles:
        rattle = PeFile(resources / "Toyz/Rattle.toy")
        sounds["rattle"] = sound_bank(rattle, rattle, language, "SOUNDS_RATTLE_X1", RATTLE_SOUNDS)
        # A shake waits for the last one to finish (babyz/toys.md#the-rattle).
        state += "  let rattleShake = null;\n"
        for name in rattles:
            kind = TURNING_TOYS[name][0]
            calls += [(f"{kind}-pickup", 'playFoley(toySounds.rattle, "pickup")'),
                      (f"{kind}-drop", 'playFoley(toySounds.rattle, "drop")'),
                      (f"{kind}-plastic", 'playFoley(toySounds.plastic, "contact")'),
                      (f"{kind}-contact", 'playFoley(toySounds.plastic, "contact")'),
                      (f"{kind}-shake",
                       '{ if (rattleShake?.paused !== false) rattleShake = playFoley(toySounds.rattle, "pickup"); }')]
    if set(SURPRISE_TOYS) & set(names) and (resources / "Toyz/Surprise.toy").is_file():
        surprise = PeFile(resources / "Toyz/Surprise.toy")
        sounds["surpriseBox"] = sound_bank(surprise, surprise, language, "SOUNDS_PRES_W1", SURPRISE_BOX_SOUNDS)
        sounds["surpriseLid"] = sound_bank(surprise, surprise, language, "SOUNDS_PLID_W1", SURPRISE_LID_SOUNDS)
        calls += [("surprise-box-pickup", 'playFoley(toySounds.surpriseBox, "pickup")'),
                  ("surprise-box-drop", 'playFoley(toySounds.surpriseBox, "drop")'),
                  ("surprise-box-contact", 'playFoley(toySounds.surpriseBox, "drop")'),
                  ("surprise-box-lid-off", 'playFoley(toySounds.surpriseBox, "lidOff")'),
                  ("surprise-box-lid-on", 'playFoley(toySounds.surpriseBox, "lidOn")'),
                  ("surprise-box-insert", 'playFoley(toySounds.surpriseBox, "insert", 0)'),
                  ("surprise-lid-pickup", 'playFoley(toySounds.surpriseLid, "pickup")'),
                  ("surprise-lid-drop", 'playFoley(toySounds.surpriseLid, "drop")'),
                  ("surprise-lid-contact", 'playFoley(toySounds.surpriseLid, "drop")')]
        surprise_module = Path(__file__).resolve().parents[2] / "web/babyz/surprise.mjs"
        layer += f'\n<script type="module">{surprise_module.read_text(encoding="utf-8")}</script>'
    if "Watering Can" in names:
        # The Watering Can's own foley plays one of its three pickups, and one of its three drops for a slow drop and
        # a contact. Its update starts the loop of the water as it starts to pour and plays the last of the water once
        # the loop has stopped (babyz/toys.md#the-watering-can).
        can = PeFile(resources / "Toyz/Watering Can.toy")
        sounds["wateringCan"] = sound_bank(can, can, language, "SOUNDS_WCAN_X1", WATERING_CAN_SOUNDS)
        state += "  let canWater = null;\n"
        calls += [("watering-can-pickup", 'playFoley(toySounds.wateringCan, "pickup")'),
                  ("watering-can-drop", 'playFoley(toySounds.wateringCan, "drop")'),
                  ("watering-can-contact", 'playFoley(toySounds.wateringCan, "drop")'),
                  ("watering-can-pour",
                   '{ canWater?.pause(); canWater = playFoley(toySounds.wateringCan, "pour", 0); '
                   'if (canWater) canWater.loop = true; }'),
                  ("watering-can-pour-end",
                   '{ canWater?.pause(); canWater = null; playFoley(toySounds.wateringCan, "pourEnd", 0); }')]
    for flower, (box, seed) in SEEDS.items():
        if box not in names:
            continue
        # A seed box's foley is the Cracker Box's with its own list: one of its two pickups, and one of its four drops
        # for a slow drop and a contact. A seed keeps AlpoSprite::PlayFoleySound, and its flavor 27 takes the default
        # case: global slot 26 or 27 for a pickup, a slow drop and a contact (VA 0x643791,
        # babyz/toys.md#the-seed-boxes-and-their-seeds).
        module = PeFile(resources / f"Toyz/{box}.toy")
        bank, kind = f"{flower.lower()}Seeds", box.lower().replace(" ", "-")
        sounds[bank] = sound_bank(module, module, language, f"SOUNDS_SBOX_{flower[0]}1", CRACKER_BOX_SOUNDS)
        sounds.setdefault("pickup", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                               {"pickup": STAR_BALL_PICKUP}) if shared else {})
        calls += [(f"{kind}-pickup", f'playFoley(toySounds.{bank}, "pickup")'),
                  (f"{kind}-drop", f'playFoley(toySounds.{bank}, "drop")'),
                  (f"{kind}-contact", f'playFoley(toySounds.{bank}, "drop")'),
                  *((f"{seed}-{event}", 'playFoley(toySounds.pickup, "pickup")')
                    for event in ("pickup", "drop", "contact"))]
    if "Red Toy Car" in names:
        # The car's own foley and update play its pickup, slow drop, engine and one of twelve beeps.
        # Floor contacts and bumps share the three crash sounds (babyz/toys.md#the-red-toy-car).
        car = PeFile(resources / "Toyz/Red Toy Car.toy")
        sounds["toyCar"] = sound_bank(car, car, language, "SOUNDS_AUTO_R1", CAR_SOUNDS)
        calls += [*((f"toy-car-{event}", f'playFoley(toySounds.toyCar, "{event}")')
                    for event in ("pickup", "drop", "crash", "start", "run", "stop")),
                  *((f"toy-car-beep{beep}", f'playFoley(toySounds.toyCar, "beep", {beep})') for beep in range(12))]
        driver = Path(__file__).resolve().parents[2] / "web/babyz/toy-car.mjs"
        layer += f'\n<script type="module">{driver.read_text(encoding="utf-8")}</script>'
    if "Bubble Machine" in names:
        # The machine's own foley plays slot 0 of its list for a pickup and slot 1 for a slow drop and a contact, and
        # its update one of slots 2 and 3, its pumps, with each bubble. A bubble pops with one of the first four
        # recordings of SOUNDS_BUBBLE, its small pops, or for the two larger classes one of the first six. The
        # machine's update runs in a module of its own, and the bubbles are drawn in a layer above the room's toys
        # (babyz/toys.md#the-bubble-machine).
        machine = PeFile(resources / "Toyz/Bubble Machine.toy")
        sounds["bubbleMachine"] = sound_bank(machine, machine, language, "SOUNDS_BMACHINE_X1", BUBBLE_MACHINE_SOUNDS)
        calls += [("bubble-machine-pickup", 'playFoley(toySounds.bubbleMachine, "pickup", 0)'),
                  ("bubble-machine-drop", 'playFoley(toySounds.bubbleMachine, "drop", 0)'),
                  ("bubble-machine-contact", 'playFoley(toySounds.bubbleMachine, "drop", 0)'),
                  ("bubble-machine-pump", 'playFoley(toySounds.bubbleMachine, "pump")')]
        if shared:
            sounds["bubble"] = sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_BUBBLE", BUBBLE_SOUNDS)
            calls += [("bubble-small-pop", 'playFoley(toySounds.bubble, "smallPop")'),
                      ("bubble-pop", 'playFoley(toySounds.bubble, "pop")')]
            layer += "\n" + bubble_layer(game_dir, room, width, height, colors)
        blower = Path(__file__).resolve().parents[2] / "web/babyz/bubbles.mjs"
        layer += f'\n<script type="module">{blower.read_text(encoding="utf-8")}</script>'
    if set(BLOCKS) & set(names):
        # A block's own foley plays one of the first ten recordings of its list, block1 to block10, for type 5, a
        # block that comes to rest on a structure, and one of the next nine, blocksfall1 to blocksfall9, for type 7, a
        # bounce. It gives the other types to AlpoSprite::PlayFoleySound with its flavor 8: the plastic pickup, and the
        # plastic drop for a slow drop and a contact (Sprite_Block_X1::PlayFoleySound, VA 0x61681f). The blocks' rules
        # run in a module of their own (babyz/toys.md#the-blocks).
        blocks = PeFile(resources / "Toyz/Block.toy")
        sounds["block"] = sound_bank(blocks, blocks, language, "SOUNDS_BLOCK_X1", BLOCK_SOUNDS)
        sounds.setdefault("plasticPickup", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                                      {"pickup": PLASTIC_PICKUP}) if shared else {})
        sounds.setdefault("plastic", sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL",
                                                {"contact": PLASTIC_DROP}) if shared else {})
        calls += [("block-pickup", 'playFoley(toySounds.plasticPickup, "pickup")'),
                  ("block-drop", 'playFoley(toySounds.plastic, "contact")'),
                  ("block-contact", 'playFoley(toySounds.plastic, "contact")'),
                  ("block-stack", 'playFoley(toySounds.block, "stack")'),
                  ("block-fall", 'playFoley(toySounds.block, "fall")')]
        stacker = Path(__file__).resolve().parents[2] / "web/babyz/blocks.mjs"
        layer += f'\n<script type="module">{stacker.read_text(encoding="utf-8")}</script>'
    data, lines = toy_audio(room, sounds, calls, state)
    return layer, data, lines


def toy_audio(room: str, sounds: dict, calls: list, state: str = "") -> tuple[str, str]:
    slug = room.lower().replace(" ", "-")
    data = f'<script type="application/json" id="{slug}-toy-audio">{json.dumps(sounds)}</script>\n'
    listeners = "".join(f'  toyScene.addEventListener("babyz-{event}", () => {call});\n' for event, call in calls)
    lines = f"""{{
  const toyScene = document.querySelector('.scene[data-room="{room}"]');
  const toySounds = JSON.parse(document.getElementById("{slug}-toy-audio").textContent);
{state}{listeners}}}"""
    return data, lines


def resting_toy_view(toy: dict, width: int, height: int, live: bool = False) -> str:
    """A resting toy's element. A live one leaves its shapes to the page, which draws them from the toy's converted
    model (live_dolls)."""
    # AlpoSprite::RunClicks tests clicks and grabs against the draw rectangle, left and top inclusive.
    left, top, right, bottom = toy["rect"]
    x, y = toy["origin"]
    content = f' data-live-model="{toy["name"]}">' if live else f'>{toy["shapes"]}'
    return (f'<svg class="nursery-prop" viewBox="0 0 {width} {height}"><g id="{toy["id"]}" role="img" '
            f'aria-label="{toy["name"]}" data-hit-rect="{left},{top},{right},{bottom}" '
            f'transform="translate({x} {y})"{content}</g></svg>')


def movable_dolls(game_dir: Path, colors: list[str], names) -> str:
    """One DOLL skeleton per appearance across the rooms of a prepared page."""
    from tools.babyz.doll_model import playable_dolls
    if not names:
        return ""
    data = json.dumps(playable_dolls(game_dir, colors, sorted(names)), separators=(",", ":")).replace("<", "\\u003c")
    return f'<script type="application/json" id="movable-dolls">{data}</script>'


def live_dolls(game_dir: Path, colors: list[str], names) -> str:
    """The converted models of the dolls the page draws live, each by its name, with their palette once
    (tools/babyz/doll_model.py, web/babyz/live-models.mjs)."""
    models = {name: {key: value for key, value in doll_model(game_dir, colors, name).items() if key != "palette"}
              for name in sorted(names)}
    # The page's data, which no "<" of it may end early.
    data = json.dumps({"palette": colors, "models": models}, separators=(",", ":")).replace("<", "\\u003c")
    return f'<script type="application/json" id="live-dolls">{data}</script>\n'


def flac_sounds() -> bool:
    """Whether a page carries its recordings as FLAC: with the reference flac program (PETZ_FLAC_TOOLS), or when a test
    asks for the project's own encoder (PETZ_FLAC_ENCODER=own). Without either, as PCM WAV
    (babyz/README.md#sounds-of-the-prepared-pages)."""
    return sounds_flac.tools() is not None or os.environ.get(sounds_flac.OWN) == "own"


def clip_sources(waves: list[bytes]) -> list[str]:
    """Each decoded recording, a PCM WAV file, as a data URL: its FLAC stream, which sounds_flac.pack unpacks and
    compares with the WAV before it answers, or the WAV itself without FLAC or where FLAC is not smaller."""
    packed = sounds_flac.pack(waves) if flac_sounds() else [None] * len(waves)
    sources = []
    for wave, made in zip(waves, packed):
        if isinstance(made, sounds_flac.SoundError):
            raise made
        mime, data = ("audio/flac", made[1]) if made is not None and len(made[1]) < len(wave) else ("audio/wav", wave)
        sources.append(f"data:{mime};base64," + b64encode(data).decode("ascii"))
    return sources


# The CR speech table uses CU recordings for these syllables. Keep the original
# slot and timing, including on installations that supply the missing recordings.
# See babyz/bugs/original/silent-syllables.md.
_CU_SYLLABLES = {
    "TALK_DEE_ANGR01": "CU_DEE_ANGR01", "TALK_GEE_ANGR01": "CU_GEE_ANGR01",
    "TALK_KA_ANGR01": "CU_KA_ANGR01", "TALK_MEE_ANGR01": "CU_MEE_ANGR01",
    "CU_PA_SAD09": "CU_PA_SAD07", "CU_PA_SAD10": "CU_PA_SAD08",
}
_SYLLABLES = {"CUSND": _CU_SYLLABLES, "CRSND": _CU_SYLLABLES, "SHSND": {"TALK_GEE_SAD08": "SH_GEE_SAD06"}}


def sound_bank(list_module: PeFile, wave_module: PeFile, language: str, list_name: str, actions: dict,
               more_waves=(), *, more_lists=()) -> dict:
    """The recordings of `actions`, each a list of sound-list slots, from `wave_module` or, for a name it lacks, from
    the first of `more_waves` that holds it, in the form clip_sources gives them. Each (table, actions) in
    `more_lists` uses that table's slots and shares the same recording index."""
    listing = next((r for r in list_module.resources
                    if (r.kind, r.name, r.language) == ("TXT", list_name, language)), None)
    if listing is None:
        return {}
    waves = {}
    for module in (wave_module, *more_waves):
        for r in module.resources:
            if r.kind == "WAV" and r.language == language:
                waves.setdefault(r.name.upper(), (module, r))

    def requests():
        # The stock house shares one clip index across child lists. In particular many CR
        # speech actions use the very same recordings as CU.
        for table, wanted in ((list_name, actions), *more_lists):
            source = listing if table == list_name else next((r for r in list_module.resources
                      if (r.kind, r.name, r.language) == ("TXT", table, language)), None)
            if source is None:
                continue
            _, paths = sound_paths(list_module, source)
            names = [PureWindowsPath(row.strip()).stem.upper() for row in paths]
            if table in _SYLLABLES:
                alternatives = _SYLLABLES[table]
                names = [name if name in waves else alternatives.get(name, name) for name in names]
            for action, slots in wanted.items():
                yield action, slots, names

    clips = []
    clip_ids = {}
    groups = {}
    for action, slots, names in requests():
        groups[action] = []
        for slot in slots:
            name = names[slot] if slot < len(names) else None
            if name in waves and name not in clip_ids:
                module, wave = waves[name]
                _, pcm = decode_wave(module.data[wave.offset:wave.offset + wave.size])
                clip_ids[name] = len(clips)
                clips.append(pcm)
            groups[action].append(clip_ids.get(name))
    # A room plays its own WAVs on its area sound player. The baby's movement slots also come from
    # a SOUNDS_AREA list, but use the shared sound library and follow the baby to the next room.
    if list_name.startswith("SOUNDS_AREA_") and wave_module is list_module:
        groups["areaSound"] = True
    return {"clips": clip_sources(clips), **groups}


WINDOW_SCRIPT = Path(__file__).resolve().parents[2] / "web/babyz/window-state.mjs"


def food_stain_layer(width: int, height: int) -> str:
    """The Kitchen supplies the house's stain pictures. Each room keeps its own marks behind the toys."""
    return f'<svg class="food-stains" viewBox="0 0 {width} {height}" aria-hidden="true"></svg>'


def window_audio(room: PeFile, backdrop: str = "NURSERY") -> dict:
    language = next(r.language for r in room.resources if (r.kind, r.name) == ("BMP", backdrop))
    return sound_bank(room, room, language, f"SOUNDS_AREA_{backdrop}_WINDOW", WINDOW_FOLEY_SLOTS)


SOUND_LIBRARIES = ("BabyzSnd", "Babyz2Snd", "Babyz3Snd", "Babyz4Snd", "Babyz5Snd")


def script_sounds(pose_view: str, child: str = "") -> list[tuple[int, ...]]:
    """The slot lists of the soundPlay commands that the pose view's frames play, those of the groups the page makes
    from the live frames' list among them (babyz/live-drawing.md#on-the-pages)."""
    if child:
        return sorted({tuple(map(int, slots.split(",")))
                       for slots in re.findall(fr' data-sound="{child}:([0-9,]+)"', pose_view)})
    found = re.findall(r' data-sound="([0-9,]+)"|"data-sound":"([0-9,]+)"', pose_view)
    return sorted({tuple(map(int, (attribute or listed).split(","))) for attribute, listed in found})


def held_audio(game_dir: Path, room: PeFile, language: str, load_type: int = 0,
               sound_list: str = "SOUNDS_AREA_NURSERY", script_sounds=(), other_voices=None) -> dict:
    """The baby's movement sounds. Each of `script_sounds`, the slot list of a script's soundPlay command, becomes a
    group of the "script" bank under its slots joined by commas."""
    # Every room's sound list starts with the same 259 shared slots, so the baby's slots match in each room.
    waves = game_dir / "Resource/Babyz2Snd.dll"
    if not waves.is_file():
        return {}
    library = PeFile(waves)
    bank = sound_bank(room, library, language, sound_list,
                      {"diaper": range(240, 255), "squish": range(255, 259)})
    listing = game_dir / "Resource/BabyzRez.dll"
    if listing.is_file():
        name = {2: "SHSND", 3: "CRSND"}.get(load_type, "CUSND")
        bank["scuffle"] = sound_bank(PeFile(listing), library, language, name,
                                     {"first": range(2445, 2449), "otherwise": range(2449, 2452)})
        if script_sounds:
            # The greeting recordings for CU, SH and CR are in Babyz4Snd, Babyz5Snd and Babyz3Snd respectively.
            # The game loads the libraries in this order (CShlGlobals::LoadResourcesAndInitMode, VA 0x4ccac3).
            others = [PeFile(path) for path in (game_dir / f"Resource/{library_name}.dll"
                                                for library_name in SOUND_LIBRARIES)
                      if path != waves and path.is_file()]
            extra = [(child + "SND", {child + ":" + ",".join(map(str, slots)): slots for slots in commands})
                     for child, commands in (other_voices or {}).items() if commands]
            bank["script"] = sound_bank(PeFile(listing), library, language, name,
                                        {",".join(map(str, slots)): slots for slots in script_sounds}, others,
                                        more_lists=extra)
    return bank


def play_foley(room: str) -> str:
    """The page's player for one recording of a sound bank action, or a random one of its slots. It returns the
    playing recording."""
    return f"""function playFoley(bank, action, index, group = "effect") {{
  const slots = bank[action];
  if (!slots) return;
  const clip = slots[index ?? ((Math.floor(Math.random() * 32768) >> 2) % slots.length)];
  if (clip === null) return;
  const audio = new Audio(bank.clips[clip]);
  document.dispatchEvent(new CustomEvent("babyz-audio", {{detail: {{audio, group}}}}));
  const playing = audio.play();
  if (bank.areaSound) document.dispatchEvent(new CustomEvent("babyz-area-sound", {{detail: {{audio, playing}}}}));
  playing.catch(error => {{
    if (error.name !== "AbortError" || !audio.paused) console.warn("{room} audio:", error);
  }});
  return audio;
}}"""


class RoomParts(NamedTuple):
    """One room as a prepared page shows it: its size, its instructions, its scene and the outputs below the scene,
    then its data blocks, the lines it adds to the page's script after the baby's sounds, and its own scripts."""
    room: str
    size: tuple[int, int]
    instructions: str
    scene: str
    below: str = ""
    data: str = ""
    lines: str = ""
    scripts: str = ""
    dolls: tuple[str, ...] = ()
    care: str = ""


class HouseRoom(NamedTuple):
    """A room of the house page (house_browser.py), with the pose view and the baby's sounds it was prepared with."""
    parts: RoomParts
    pose_view: str
    held_sounds: dict


# Pixel-art search glyphs matching Petz's closet search strip (web/petz/browser-clothes-closet-filter.js),
# painted as CSS box-shadows on a 1px span so hosted pages need no data: URLs under style-src 'self'.
_MAGNIFIER_GLYPH = ("..XXXX......", ".XXXXXX.....", "XXX..XXX....", "XX....XX....", "XX....XX....", "XXX..XXX....",
                    ".XXXXXXX....", "..XXXXXXX...", ".......XXX..", "........XXX.", ".........XXX")
_CLEAR_GLYPH = ("XX...XX", "XXX.XXX", ".XXXXX.", "..XXX..", ".XXXXX.", "XXX.XXX", "XX...XX")
_DOWN_GLYPH = ("XXXXXXX", ".XXXXX.", "..XXX..", "...X...")


def _pixel_glyph(rows: tuple[str, ...]) -> str:
    lit, dark = [], []
    for y, row in enumerate(rows):
        for x, cell in enumerate(row):
            if cell == "X":
                lit.append(f"{x}px {y}px var(--closet-text)")
                dark.append(f"{x + 1}px {y + 1}px var(--closet-shadow)")
    return ",".join(lit + dark)


_CLOSET_SEARCH_CSS = f"""
.scene .closet-search {{ position:absolute; inset:0; display:block; box-sizing:border-box; z-index:4; pointer-events:none }}
.scene .closet-search[hidden], .scene .closet-search-bar[hidden], .scene .closet-search-empty[hidden] {{ display:none }}
.scene .closet-search[data-closet-theme="playroom"], .scene .closet-search-empty[data-closet-theme="playroom"] {{
  --closet-frame:#e24a3e; --closet-rail:#a8150e; --closet-inset:#4e0907; --closet-line:#280403; --closet-text:#fde2df; --closet-shadow:#280403; --closet-active:#ffd34d }}
.scene .closet-search[data-closet-theme="clothes"], .scene .closet-search-empty[data-closet-theme="clothes"] {{
  --closet-frame:#ca8464; --closet-rail:#8f4c36; --closet-inset:#482419; --closet-line:#2a140d; --closet-text:#f7e6de; --closet-shadow:#2a140d; --closet-active:#ffd34d }}
.scene .closet-search[data-closet-theme="kitchen"], .scene .closet-search-empty[data-closet-theme="kitchen"] {{
  --closet-frame:#ffffff; --closet-rail:#d8d8d8; --closet-inset:#f6f6f6; --closet-line:#6e6e6e; --closet-text:#1e1e1e; --closet-shadow:#ffffff; --closet-active:#b91c1c }}
.scene .closet-search[data-closet-theme="attic"], .scene .closet-search-empty[data-closet-theme="attic"] {{
  --closet-frame:#9698cc; --closet-rail:#5a5c8a; --closet-inset:#2b2c48; --closet-line:#161626; --closet-text:#ececf7; --closet-shadow:#161626; --closet-active:#ffe066 }}
.scene .closet-search[data-closet-theme="records"], .scene .closet-search-empty[data-closet-theme="records"] {{
  --closet-frame:#ffffff; --closet-rail:#e2dac4; --closet-inset:#fbf8ee; --closet-line:#787162; --closet-text:#24201a; --closet-shadow:#ffffff; --closet-active:#1f7a1f }}
.scene .closet-search-toggle {{ position:absolute; display:flex; align-items:center; justify-content:center;
  box-sizing:border-box; margin:0; padding:0; min-width:0; min-height:0;
  border:1px solid; border-radius:2px; background:var(--closet-rail); color:var(--closet-text); cursor:pointer; pointer-events:auto;
  border-color:var(--closet-frame) var(--closet-line) var(--closet-line) var(--closet-frame);
  box-shadow:0 1px 2px rgba(0,0,0,.35) }}
.scene .closet-search-toggle:hover {{ filter:brightness(1.08) }}
.scene .closet-search-toggle[aria-expanded="true"], .scene .closet-search[data-filtering="true"] .closet-search-toggle {{
  background:var(--closet-inset); border-color:var(--closet-line) var(--closet-frame) var(--closet-frame) var(--closet-line);
  box-shadow:inset 1px 1px 1px rgba(0,0,0,.35), 0 0 0 1px var(--closet-active) }}
.scene .closet-search-toggle-icon {{ display:block; width:72%; height:72%; pointer-events:none; filter:drop-shadow(1px 1px 0 var(--closet-shadow)) }}
.scene .closet-search-bar {{ position:absolute; box-sizing:border-box; min-height:22px; display:flex; gap:3px; padding:2px; border:1px solid;
  background:var(--closet-rail); border-color:var(--closet-frame) var(--closet-line) var(--closet-line) var(--closet-frame);
  box-shadow:0 2px 6px rgba(0,0,0,.45); pointer-events:auto }}
.scene .closet-search-field {{ position:relative; display:block; flex:1 1 0; min-width:0; pointer-events:none }}
.scene .closet-search-field input {{ position:absolute; inset:0; width:100%; height:100%; box-sizing:border-box; margin:0;
  padding:0 16px 0 17px; border:1px solid; border-radius:0; outline:none;
  font:700 12px/1 Tahoma,"Microsoft Sans Serif",Arial,sans-serif; background:var(--closet-inset); color:var(--closet-text);
  caret-color:var(--closet-text); border-color:var(--closet-line) var(--closet-frame) var(--closet-frame) var(--closet-line);
  pointer-events:auto; user-select:text; -webkit-user-select:text }}
.scene .closet-search-field input::placeholder {{ color:var(--closet-text); opacity:.6 }}
.scene .closet-search-icon {{ position:absolute; left:4px; top:50%; margin-top:-6px; width:1px; height:1px; z-index:2; pointer-events:none;
  box-shadow:{_pixel_glyph(_MAGNIFIER_GLYPH)} }}
.scene .closet-search-clear {{ right:0; top:0; width:16px; height:100%; z-index:2; outline:none; pointer-events:auto }}
.scene .closet-search-clear-icon {{ position:absolute; left:4px; top:50%; margin-top:-4px; width:1px; height:1px; pointer-events:none;
  box-shadow:{_pixel_glyph(_CLEAR_GLYPH)} }}
.scene .closet-search-kind {{ position:relative; display:block; flex:0 0 auto; min-width:0; pointer-events:none }}
.scene .closet-search-kind select {{ display:block; width:auto; height:100%; box-sizing:border-box; margin:0;
  padding:0 16px 0 4px; border:1px solid; border-radius:0; outline:none; appearance:none; -webkit-appearance:none; cursor:pointer;
  font:700 12px/1 Tahoma,"Microsoft Sans Serif",Arial,sans-serif; background:var(--closet-inset); color:var(--closet-text);
  border-color:var(--closet-line) var(--closet-frame) var(--closet-frame) var(--closet-line); pointer-events:auto }}
.scene .closet-search-kind option {{ background:var(--closet-inset); color:var(--closet-text) }}
.scene .closet-search-arrow {{ position:absolute; right:12px; top:50%; margin-top:-2px; width:1px; height:1px; z-index:2; pointer-events:none;
  box-shadow:{_pixel_glyph(_DOWN_GLYPH)} }}
.scene .closet-search :focus-visible {{ outline:2px solid #235adb; outline-offset:-2px; z-index:auto }}
.scene .closet-search input:focus-visible {{ outline:none }}
.scene .closet-search-empty {{ position:absolute; display:block; transform:translate(-50%,-50%); box-sizing:border-box; z-index:4;
  padding:4px 8px; white-space:nowrap; border:1px solid; font:700 12px Tahoma,"Microsoft Sans Serif",Arial,sans-serif;
  background:var(--closet-rail); color:var(--closet-text);
  border-color:var(--closet-line) var(--closet-frame) var(--closet-frame) var(--closet-line); pointer-events:none }}
.scene[data-held-toy] .closet-search :is(input, select, button, [role="button"]), .scene:has([data-held="true"]) .closet-search :is(input, select, button, [role="button"]) {{ pointer-events:none }}
@media (pointer:coarse) and (max-width:1055px) {{
  .scene .closet-search-bar {{ min-height:36px !important; min-width:min(240px, 78%) }}
  .scene .closet-search-field input, .scene .closet-search-kind select {{ font-size:16px }}
}}""".strip()


def room_page(title: str, width: int, main: str, tail: str, modules=(), *, extra_head: str = "", extra_style: str = "") -> str:
    """A prepared room's page: the import map of its modules that import others, the shared style, the room's main
    element, then its data blocks and scripts. The map comes first: a browser can refuse one added after a module."""
    # The first room's movable-toy module binds toys throughout a house. Register the live doll drawing
    # before that module starts, whichever room comes first.
    dolls = inline_module(DOLL_MODULE) if 'id="movable-dolls"' in tail else ""
    return f"""<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
{import_map(modules) if modules else ""}<title>{title}</title>{extra_head}
<style>
body {{ margin:0; padding:1rem; background:#f6f2e9; color:#332c24; font:1rem system-ui,sans-serif }}
main {{ max-width:{width}px; margin:auto }}
h1 {{ font:normal 2rem Georgia,serif; margin:.25em 0 }}
p {{ margin:.4em 0 1em }}
.sound-options {{ margin:.4em 0 1em }}
.sound-options summary {{ width:fit-content; cursor:pointer }}
.sound-options label {{ display:inline-block; padding:.35em 1em .25em 0; cursor:pointer }}
svg[width="0"][height="0"] {{ position:absolute; width:0; height:0; overflow:hidden; pointer-events:none }}
.scene {{ position:relative; overflow:clip; isolation:isolate; user-select:none; -webkit-user-select:none }}
.scene img {{ display:block; position:absolute; pointer-events:none; image-rendering:pixelated }}
.scene .backdrop {{ position:static; width:100%; height:auto }}
.scene input[type=checkbox], .scene button {{ position:absolute; appearance:none; cursor:pointer; background:transparent; padding:0; border:0; margin:0 }}
.scene :focus-visible {{ outline:3px solid #235adb; outline-offset:-3px; z-index:1 }}
.scene :focus:not(:focus-visible) {{ outline:none }}
.scene img[hidden], .scene canvas[hidden] {{ display:none }}
.scene canvas {{ position:absolute; pointer-events:none; image-rendering:pixelated }}
.scene #babyz-chest, .scene .movable-toy {{ position:absolute; inset:0; width:100%; height:100%; pointer-events:none; image-rendering:pixelated }}
.movable-toy image, .movable-toy [data-toy-frame] rect {{ pointer-events:all; cursor:grab }}
.movable-toy [aria-pressed=true] :is(image, rect) {{ cursor:grabbing }}
.movable-toy [data-clock-swing] {{ pointer-events:none }}
.scene .food-stains, .scene .toy-bubbles {{ position:absolute; inset:0; width:100%; height:100%; pointer-events:none; image-rendering:pixelated }}
.scene .nursery-prop {{ position:absolute; inset:0; width:100%; height:100%; pointer-events:none; shape-rendering:crispEdges }}
.scene .fridge-contents, .scene .closet-contents, .scene .diaper-genie, .scene .mirror, .scene .butterflies, .scene .fireplace {{ position:absolute; inset:0; width:100%; height:100%; pointer-events:none; image-rendering:pixelated }}
{_CLOSET_SEARCH_CSS}
.scene .butterflies[data-butterfly-foreground] {{ z-index:998 }}
.scene .entry-centers {{ position:absolute; inset:0; width:100%; height:100%; pointer-events:none; shape-rendering:crispEdges }}
.scene [data-chest] {{ cursor:grab; touch-action:none }}
.scene .house-bar, .scene .house-nav {{ position:absolute; z-index:999 }}
.scene .house-nav {{ overflow:hidden }}
.house-panel:not(.nd-window) {{ box-sizing:border-box; width:min(26rem, 94vw); max-height:90dvh; overflow:auto;
  background:#f6f2e9; color:inherit; border:2px solid #735838; border-radius:.5rem; padding:1rem }}
.house-panel:not(.nd-window)::backdrop {{ background:#20180866 }}
.house-panel:not(.nd-window) h2 {{ font:normal 1.5rem Georgia,serif; margin:0 0 .75rem }}
.house-panel:not(.nd-window) label, .house-panel:not(.nd-window) output {{ display:block; margin:.5rem 0 }}
.house-panel:not(.nd-window) :is(input, select, button) {{ padding:.4rem; font:inherit; max-width:100%; box-sizing:border-box }}
.house-panel:not(.nd-window) :is(input, select) {{ display:block; width:100% }}
.house-panel:not(.nd-window) button {{ min-width:6rem; cursor:pointer }}
.house-panel:not(.nd-window) form[method=dialog] {{ text-align:right }}
.house-panel:not(.nd-window) #house-options-form {{ text-align:left }}
.house-panel:not(.nd-window) #house-options-form input {{ display:inline-block; width:auto; vertical-align:middle }}
.house-panel:not(.nd-window) #house-options-form fieldset {{ min-width:0; margin:.6rem 0; padding:.25rem .65rem }}
.house-panel:not(.nd-window) #house-options-form p {{ margin:.6rem 0 }}
.house-panel:not(.nd-window) #house-options-form footer {{ text-align:right; margin-top:1rem }}
#house-options-chest select {{ width:auto; display:inline-block }}
#house-options-chest img {{ max-width:45%; height:auto; vertical-align:middle }}
#house-adopt-error, #adoption-error {{ color:#8c200a }}
#babyz-certificate {{ width:min(641px,96vw); container-type:inline-size }}
.adoption-paper {{ position:relative; text-align:center; color:#362203; font:2.5cqw/1.22 Georgia,serif }}
.adoption-paper img {{ display:block; width:100%; height:auto }}
.adoption-paper :is(strong, p, div) {{ position:absolute; inset-inline:10%; overflow:auto; margin:0 }}
#adoption-names {{ top:25%; height:7%; font-size:4cqw; white-space:nowrap }}
#adoption-portraits {{ top:33%; height:22%; display:flex; justify-content:center; gap:4% }}
#adoption-portraits svg {{ width:35%; height:100% }}
#adoption-pledge {{ top:56%; height:24%; overflow-wrap:anywhere }}
#adoption-date {{ top:81%; height:6% }}
@container (max-width:510px) {{
  .adoption-paper {{ font-size:1rem; line-height:1.4 }}
  .adoption-paper :is(strong, p) {{ position:static; display:block; padding-top:.5rem }}
  #adoption-names {{ font-size:1.1rem; white-space:normal; overflow-wrap:anywhere }}
  #adoption-portraits {{ top:21cqw; height:40cqw }}
  #adoption-portraits svg {{ width:48% }}
}}
#house-adopt-portrait:not([hidden]) {{ display:block; margin:auto; max-width:100%; height:auto }}
#house-adopt-variation {{ display:block; margin:0 auto .6rem }}
#house-adopt:not(.nd-window) div {{ display:flex; justify-content:space-between; flex-wrap:wrap; gap:.5rem }}
#house-bar-grip {{ cursor:grab; touch-action:none }}
#house-bar-grip:active {{ cursor:grabbing }}
.scene:has([data-held="true"]) {{ cursor:grabbing }}
.scene:has(#room-entry-pose[data-entry-floors]) {{ touch-action:none }}
.scene input[type=checkbox]:checked + img, .scene input[type=checkbox]:not(:checked) + img + img {{ display:none }}
#babyz-photos {{ color-scheme:light; position:fixed; inset:0; width:100%; height:100%; max-width:none; max-height:none; margin:0; padding:.75rem; border:0; background:transparent; pointer-events:none; z-index:2 }}
#babyz-photos > p, #babyz-photos > button {{ pointer-events:auto }}
#babyz-storage > #babyz-book-open, #babyz-storage > #babyz-local-files-open {{ margin-left:.25em }}
{extra_style}</style>
{dolls}{main}
{tail}</html>
"""


# The Rubber Star Ball's flavor 9 picks its pickup from global slots 26 and 27 (babyz/nursery.md).
STAR_BALL_PICKUP = range(26, 28)
# Flavor 8, the Intercom's and the Firetruck's, gives a slow drop and a contact one of global slots 29 to 31
# (AlpoSprite::PlayFoleySound, VA 0x643899-0x6438c3, 0x643933-0x64395d).
PLASTIC_DROP = range(29, 32)
# Flavor 8 gives a pickup one of global slots 42 to 44 (VA 0x643865-0x64388f).
PLASTIC_PICKUP = range(42, 45)
# Flavor 10, the plushes', gives a pickup one of global slots 35 to 38 and a slow drop and a contact one of slots 16 to
# 22 (VA 0x64398a-0x6439f4, 0x643a62-0x643a8f).
CLOTH_PICKUP = range(35, 39)
CLOTH_DROP = range(16, 23)
# Flavor 12, the picture frames', gives a pickup one of global slots 45 to 47 and a slow drop and a contact one of slots
# 32 to 34 (VA 0x643abc-0x643aee, 0x643af3-0x643b25, 0x643b96-0x643bc8).
WOOD_PICKUP = range(45, 48)
WOOD_DROP = range(32, 35)
# The Cuckoo Clock's own list: its cuckoo, its three hooks and its tick (Cuckoo Clock RVA 0x15f0, 0x1350,
# babyz/toys.md#the-cuckoo-clock).
CLOCK_SOUNDS = {"cuckoo": [0], "hook": range(1, 4), "tick": [4]}
# The Floor Piano's play_key plays slot key - 1 of its own list (Floor Piano RVA 0x1840-0x1863,
# babyz/toys.md#the-floor-piano).
PIANO_SOUNDS = {"key": range(7)}
# A beat plays slot 0 of the Drum's own list (Drum RVA 0x151a-0x1534, babyz/toys.md#the-drum).
DRUM_SOUNDS = {"beat": range(1)}
# The Firetruck's PlayFoleySound plays its own slots: 5 to 9 for a pickup, and for a slow drop one of 0 to 4 with the
# horn of slot 10 or 11. A contact goes to AlpoSprite::PlayFoleySound (Firetruck RVA 0x1350-0x1411,
# babyz/toys.md#the-firetruck).
FIRETRUCK_SOUNDS = {"pickup": range(5, 10), "drop": range(5), "horn": range(10, 12)}
# The Red Toy Car's PlayFoleySound plays slot (rand() >> 2) % 5 of its own list for a pickup, slot 5 plus that draw for
# a slow drop and slot 10 + (rand() >> 2) % 3 for a contact, which its update also plays for a crash. Its engine starts
# with slot 13 or 14, runs with 15 or 16 and stops with 17 or 18, and its beep is slot 19 plus the beep its constructor
# drew (Red Toy Car RVA 0x2da0-0x2e45, 0x2225-0x2311, 0x21a4-0x21e2, babyz/toys.md#the-red-toy-car).
CAR_SOUNDS = {"pickup": range(5), "drop": range(5, 10), "crash": range(10, 13), "start": range(13, 15),
              "run": range(15, 17), "stop": range(17, 19), "beep": range(19, 31)}
# The Rattle's PlayFoleySound plays one of its slots 2 to 5 for a pickup and for a shake, and for a slow drop one of
# slots 0 and 1 before flavor 8's drop. A contact goes to AlpoSprite::PlayFoleySound (Rattle RVA 0x1290-0x133e,
# babyz/toys.md#the-rattle).
RATTLE_SOUNDS = {"pickup": range(2, 6), "drop": range(2)}
# The Beach Ball's PlayFoleySound plays slot (rand() >> 2) % 2 of its own list for foley types 0 and 2, and slot 2 plus
# that draw for types 1 and 4, after PlaySurfaceContactSound (Beach Ball RVA 0x16a0-0x1741).
BEACH_BALL_SOUNDS = {"pickup": range(2), "drop": range(2, 4)}
# The Sponge's PlayFoleySound plays slot (rand() >> 2) % 5 of its own list for foley types 0 and 1, slot 5 plus
# (rand() >> 2) % 6 for type 5, a scrub, and gives the other types to AlpoSprite::PlayFoleySound (Sponge RVA
# 0x1570-0x1601, babyz/toys.md#the-sponge).
SPONGE_SOUNDS = {"own": range(5), "wipe": range(5, 11)}
# The Rag's PlayFoleySound has the Sponge's bytes, and its update plays type 5 for each scrub (Rag RVA 0x1640-0x16d1,
# 0x15db-0x15eb, babyz/toys.md#the-rag).
RAG_SOUNDS = SPONGE_SOUNDS
# Flavor 13, the Medicine Bottle's, gives a pickup one of global slots 39 to 41 and a slow drop and a contact one of
# slots 23 to 25 (AlpoSprite::PlayFoleySound, VA 0x643791).
FLAVOR_13_SOUNDS = {"pickup": range(39, 42), "contact": range(23, 26)}
# The Cracker Box's PlayFoleySound plays slot 4 + (rand() >> 2) % 2 of its own list for foley type 0, a pickup, and
# for types 1 and 4, a slow drop and a contact, PlaySurfaceContactSound and then slot (rand() >> 2) % 4. It gives the
# other types to AlpoSprite::PlayFoleySound (Cracker Box RVA 0x21a0-0x2244).
CRACKER_BOX_SOUNDS = {"drop": range(4), "pickup": range(4, 6)}
# A block's PlayFoleySound plays slot (rand() >> 2) % 10 of its own list for foley type 5 and slot 10 + (rand() >> 2) %
# 9 for type 7 (Sprite_Block_X1::PlayFoleySound, VA 0x61681f).
BLOCK_SOUNDS = {"stack": range(10), "fall": range(10, 19)}
# The Cookie Jar's PlayFoleySound plays slot 8 + (rand() >> 2) % 4 for a pickup, and PlaySurfaceContactSound and then
# slot (rand() >> 2) % 8 for a slow drop and a contact (Cookie Jar RVA 0x1bf0-0x1c94).
COOKIE_JAR_SOUNDS = {"drop": range(8), "pickup": range(8, 12)}
# The Watering Can's PlayFoleySound plays slot 3 + (rand() >> 2) % 3 of its own list for foley type 0, a pickup, and
# for types 1 and 4, a slow drop and a contact, PlaySurfaceContactSound and then slot (rand() >> 2) % 3. Type 7 starts
# slot 6 as a loop, the water, and type 6 plays slot 7, the last of the water (Watering Can RVA 0x11d0-0x12bf).
WATERING_CAN_SOUNDS = {"drop": range(3), "pickup": range(3, 6), "pour": range(6, 7), "pourEnd": range(7, 8)}
# The Bubble Machine's list: its pickup, its drop and its two pumps (Bubble Machine RVA 0x16a0, 0x161c-0x1647). A
# bubble's list, SOUNDS_BUBBLE of BabyzRez.dll: four small pops and two big ones, of which Sprite_Bubble::Pop plays
# one of the first four for the two smaller size classes and one of all six for the two larger (VA 0x65abd0).
BUBBLE_MACHINE_SOUNDS = {"pickup": range(1), "drop": range(1, 2), "pump": range(2, 4)}
BUBBLE_SOUNDS = {"smallPop": range(4), "pop": range(6)}
# PlaySurfaceContactSound plays global slot 77 + (rand() >> 2) % 7 on a wet ground and 70 + (rand() >> 2) % 7 on a
# sandy one (VA 0x64402b-0x644080).
GROUND_SOUNDS = {"wet": range(77, 84), "sandy": range(70, 77)}
# The materials of a surface map, as its hex digits, whose ground PlaySurfaceContactSound sounds: DownloadArea's table
# gives 1, 2, 6 and 11 a sandy ground and 12 a wet one (VA 0x688b27-0x688bf3, 0x6894c1-0x689526,
# babyz/toys.md#the-ground-under-a-toy).
GROUND_MATERIALS = {"wet": set("c"), "sandy": set("126b")}


def room_grounds(game_dir: Path, room: str) -> dict:
    """The slots of GROUND_SOUNDS for each sounding ground the room's surface map holds."""
    module = PeFile(game_dir / "Resource/Area" / f"{room}.env")
    materials = set("".join(decode_surface_map(module.get("SRF", room.upper().replace(" ", "")))["materials"]))
    return {ground: slots for ground, slots in GROUND_SOUNDS.items() if GROUND_MATERIALS[ground] & materials}


def global_prop_audio(game_dir: Path, language: str, *, mobile: bool, movable_toys: bool,
                      wall_frame: bool = False) -> dict:
    actions = {}
    if mobile:
        actions["spin"] = range(63, 67)
    if movable_toys:
        actions["intercomPickup"] = range(42, 45)
        actions["intercomDrop"] = PLASTIC_DROP
        actions["starBallPickup"] = STAR_BALL_PICKUP
    if wall_frame:
        actions["framePickup"] = WOOD_PICKUP
        actions["frameDrop"] = WOOD_DROP
    resources = game_dir / "Resource"
    listing, waves = resources / "BabyzRez.dll", resources / "BabyzSnd.dll"
    if not actions or not listing.is_file() or not waves.is_file():
        return {}
    return sound_bank(PeFile(listing), PeFile(waves), language, "SOUNDS_GLOBAL", actions)


def write_browser_preview(game_dir: Path, output: Path | None, *, first_fill_toys: bool = False,
                          entry_index: int | None = None, load_type: int = 0, variant: int = 0,
                          adopted_count: int | None = None, room_pose: bool = False, entry_rotation: int = 0,
                          tear_level: int = 0, look_at_user: bool = False,
                          gaze_target: tuple[int, int] | None = None, play_nursery: bool = False,
                          diaper_status: int | None = None, saved_baby: Path | None = None,
                          hosted: bool = False, toy_placements: Path | None = None,
                          frame_pictures: dict[int, Path] | None = None, window_settings: Path | None = None,
                          house: list | None = None, pose_view: str | None = None,
                          smaller_layout: bool = False, crawl: bool = True, floor_bottle: bool = False) -> None:
    """Write the Nursery's page to `output`. With `house`, the list of the house page's rooms (house_browser.py), the
    Nursery joins it instead, showing the house's `pose_view`. With `smaller_layout` the first fill is that of a shell
    no wider than 1000 or no taller than 680 pixels, on the whole backdrop, as the other rooms' pages take it. With
    `crawl`, the default, the playable page's pose view holds the idle goal's crawl (babyz/autonomous-play.md#the-crawl),
    and the baby turns back into the room where it crawls out of it
    (babyz/autonomous-play.md#turning-back-into-the-room)."""
    play_nursery = play_nursery or hosted or toy_placements is not None
    host = toy_placements.read_bytes() if toy_placements is not None else None
    placements = saved_toy_placements(host, (*CARRIED_MODULES, "Milk Bottle")) if host is not None else {}
    carried = [name for name in placements if name not in SAVED_TOYS
               and (game_dir / "Resource/Toyz" / f"{name}.toy").is_file()]
    other_frames = any(name in FRAME_PICTURES for name in carried)
    frame_pictures = frame_pictures or {}
    window_states = saved_window_states(window_settings.read_bytes()) if window_settings is not None else {}
    for session_id in frame_pictures:
        matches = [p for p in placements.get("Red Picture Frame", []) if p.session_id == session_id]
        if len(matches) != 1:
            raise AssetError(f"Frame picture ID {session_id} must match one Red Picture Frame in --toy-placements")
    baby_name = save = None
    portraits = ()
    saved_appearance, worn = None, [WHITE_DIAPER]
    if saved_baby is not None:
        save = saved_baby.read_bytes()
        baby_name, load_type = saved_baby_identity(save)
        body, portraits = saved_body_and_portraits(save)
        saved_appearance = matching_saved_appearance(body)
        worn = saved_clothes(body, saved_appearance)
        play_nursery = True
    if diaper_status and not play_nursery:
        raise AssetError("Choose --play-nursery to set the baby's diaper status")
    if play_nursery:
        room_pose = first_fill_toys = True
        if entry_index is None:
            entry_index = 0
    if room_pose and entry_index is None:
        raise AssetError("Choose an entry index for the room pose")
    if entry_rotation and not room_pose:
        raise AssetError("Choose --room-pose to set the baby entry rotation")
    if tear_level and not room_pose:
        raise AssetError("Choose --room-pose to show the baby tear level")
    if look_at_user and not room_pose:
        raise AssetError("Choose --room-pose to preview the baby looking at the user")
    if gaze_target is not None and (not room_pose or look_at_user):
        raise AssetError("Choose --room-pose and a single gaze mode to preview a target")
    room = PeFile(game_dir / NURSERY_MODULE)
    width, height, indices, colors = indexed_bitmap(room.get("BMP", "NURSERY"))
    backdrop = image_source(png_image(width, height, indices, colors))
    layers = [f'<img class="backdrop" width="{width}" height="{height}" src="{backdrop}" alt="Nursery">']

    def placement(left, top, w, h):
        return f"left:{100 * left / width}%;top:{100 * top / height}%;width:{100 * w / width}%;height:{100 * h / height}%"

    def frame_image(frame, attributes=""):
        w, h = frame["width"], frame["height"]
        src = frame_source(frame, colors)
        return f'<img {attributes} style="{placement(frame["left"], frame["top"], w, h)}" src="{src}" alt="">'

    has_spin = False
    crib_drop = ""
    for name, comment in STARTUP_PROPS:
        frames = decode_legacy_filmstrip(room.get("FLH", name), room.get("FLM", name))["frames"]
        index = named_frame(frames, name, comment)
        initial = frames[index]
        if name == "NURSERY_SPACE_MOBILE" and any(frame["name"] == "Spin" for frame in frames):
            has_spin = True
            for group, start in (("normal", index), ("spin", named_frame(frames, name, "Spin"))):
                for part, frame in enumerate(filmstrip_group(frames, start)):
                    hidden = "" if group == "normal" and part == 0 else " hidden"
                    layers.append(frame_image(frame, f'data-mobile-frame="{group}"{hidden}'))
            hit = placement(initial["left"], initial["top"] + 20, initial["width"], max(0, initial["height"] - 20))
            layers.append(f'<button type="button" id="spin-mobile" aria-label="Spin the mobile" style="{hit}"></button>')
            continue
        if not comment.endswith("_State0"):
            # A baby in the crib is drawn before the crib's front (babyz/sleep.md#putting-the-baby-to-bed).
            front = play_nursery and name == CRIB_FRONT[0]
            if front:
                crib_drop = crib_toy_attribute(initial)
            layers.append(frame_image(initial, "data-crib-front" if front else ""))
            continue
        alternate = frames[named_frame(frames, name, comment.removesuffix("0") + "1")]
        # Sprite_Bi_State_Alpo initializes its draw (and click) rectangle from State1.
        hit = placement(alternate["left"], alternate["top"], alternate["width"], alternate["height"])
        side = "Left" if name == "NURSERY_L_WIND" else "Right"
        saved_window = f' data-nursery-window="{name}"' if play_nursery else ""
        if window_settings is not None:
            imported = int(window_states[name]) if name in window_states else "missing"
            saved_window += f' data-imported-window="{imported}"'
            if window_states.get(name):
                saved_window += " checked"
        x, y, w, h = (alternate[key] for key in ("left", "top", "width", "height"))
        layers.append(f'<input type="checkbox" aria-label="{side} window"{saved_window} '
                      f'data-stain-area="{x},{y},{x + w},{y + h}" style="{hit}">')
        for frame in (initial, alternate):
            layers.append(frame_image(frame))

    if house is not None:
        layers.append(food_stain_layer(width, height))
    window_script = inline_module(WINDOW_SCRIPT) if play_nursery else ""
    picture_controls = picture_script = ""
    has_picture = first_fill_toys and (toy_placements is None or "Red Picture Frame" in placements)
    # The Rattle is carried too, at its first-fill point or at its saved rectangle (babyz/toys.md#the-rattle).
    # Host::InitFillToyz creates no toy whose module is missing (VA 0x5e3709).
    movable_toys = [name for name in ("Rubber Star Ball", "Intercom", "Rattle")
                    if play_nursery and (toy_placements is None or name in placements)
                    and (name not in TURNING_TOYS or (game_dir / "Resource/Toyz" / f"{name}.toy").is_file())]
    fill = first_fill_points(*((min(width, 1000), min(height, 680)) if smaller_layout else (width, height)))
    points = dict(fill)
    # A Nursery with the full DOLL script uses the same movable dolls as the other rooms. A model with only
    # action 4 still has the original resting view.
    doll_source = points if toy_placements is None else placements
    dolls = tuple(name for name in doll_source if play_nursery and name in DOLLS and
                  (game_dir / "Resource/Toyz" / f"{name}.toy").is_file())
    larger_only = (larger_layout_toys(game_dir, first_fill_points(width, height), fill)
                   if house is not None and smaller_layout and toy_placements is None else [])
    if (dolls or larger_only) and not has_doll_actions(game_dir):
        dolls = ()
        larger_only = []
    movable_toys.extend(dolls)
    movable_toys.extend(carried)
    picture_records = placements.get("Red Picture Frame", [None]) if has_picture else []
    frame_path = game_dir / "Resource/Toyz/Red Picture Frame.toy"
    # A preview or a filmstrip with only the hanging picture keeps the fixed chooser.
    pictures = (toy_filmstrip(game_dir, "Red Picture Frame", "PICT_R1")
                if picture_records and play_nursery and frame_path.is_file() else [])
    wall_frame = any(frame["name"] == "GrabbedA" for frame in pictures)
    if wall_frame:
        inside = pictures[named_frame(pictures, "PICT_R1", "HangingA") + 9]
        stock = PeFile(game_dir / "Resource/BabyzRez.dll").get("BMP", "PICTURE2")
    for number, (picture, suffix) in enumerate(toy_instances(picture_records), start=1):
        photo_key = f"babyz:Nursery:picture:red{suffix}"
        source = None
        if picture and picture.session_id in frame_pictures:
            source = frame_pictures[picture.session_id].read_bytes()
            photo_key += ":import:" + sha256(source).hexdigest()
        label = "Choose a picture for the red frame" + (f" {number}" if len(picture_records) > 1 else "")
        button = f'<button id="choose-picture{suffix}" data-picture-frame="{suffix}" type="button"'
        if wall_frame:
            layers.append(movable_toy_view(game_dir, width, height, colors, "Red Picture Frame", picture, suffix,
                                           points["Red Picture Frame"], nursery_picture=stock if source is None else source))
            w, h = inside["width"], inside["height"]
            style = ""
            picture_controls += f'{button}>{label}</button>'
        else:
            foreground = [None] * (width * height)
            frame, inset = draw_red_picture_frame(game_dir, foreground, width, height, colors, points["Red Picture Frame"],
                                                  saved_rect=picture.rect if picture else None)
            x, y, w, h = inset
            if source is not None:
                photo = frame_photo(source, w, h, colors)
                for row in range(h):
                    start = (y + row) * width + x
                    foreground[start:start + w] = photo[row * w:(row + 1) * w]
            frame_png = image_source(sprite_png({"width": width, "height": height, "indices": foreground}, colors))
            layers.append(f'<img style="inset:0;width:100%;height:100%" src="{frame_png}" alt="">')
            layers.append(f'{button} aria-label="{label}" style="{placement(*frame)}"></button>')
            style = f' style="{placement(*inset)}"'
        picture_key = f' data-storage-key="{photo_key}"' if play_nursery else ""
        layers.append(f'<canvas hidden id="chosen-picture{suffix}"{picture_key} width="{w}" height="{h}" '
                      f'data-mat="{colors[40]}" data-border="{colors[96]}" data-palette="{",".join(colors)}"{style}></canvas>')
        picture_controls += (f'<input hidden id="picture-file{suffix}" type="file" accept=".bmp,image/bmp">'
                             f'<span role="status" id="picture-status{suffix}"></span>')
    # In the house the Attic installs the shared chooser before any room binds its toys.
    if other_frames and house is None:
        layers.append(picture_tools(colors))
    elif has_picture and house is None:
        picture_script = Path(__file__).with_name("picture_frame.mjs").read_text(encoding="utf-8")
    # The bookshelf shows its books below the other props, and its buttons scroll it (babyz/nursery.md). The closets'
    # module imports this one, so it is imported here.
    from tools.babyz.closet import closet_scripts, closet_toys, room_closets
    books = [toy for toy in closet_toys(game_dir, "Nursery", room) if toy in PICTURE_BOOKS] if play_nursery else []
    movable_toys.extend(book for book in PICTURE_BOOKS
                        if book in placements and (game_dir / "Resource/Toyz" / f"{book}.toy").is_file())
    book_names = [book for book in PICTURE_BOOKS if book in books or book in movable_toys]
    bookshelf = room_closets(game_dir, "Nursery", room, colors, width, height, books) if play_nursery else ""
    if bookshelf:
        layers.insert(1, bookshelf)
    seeds, blocks, droppers, treats, lids = container_models(game_dir, set(carried))
    models = seeds + blocks + droppers + treats + lids
    # The dolls are drawn live from their converted models (babyz/doll-models.md#on-the-nursery-page).
    live_names = set()
    has_bottle = False
    if play_nursery:
        def nursery_toy(toy, suffix="", record=None):
            nonlocal has_bottle
            name = toy["name"]
            toy = {**toy, "id": toy["id"] + suffix}
            if house is not None and (record is None or name == "Milk Bottle"):
                toy["id"] = "nursery-" + toy["id"]
            if floor_bottle and name == "Milk Bottle":
                from tools.babyz.kitchen_feeding import carried_bottle
                has_bottle = True
                settings = ' data-nursery-bottle=""'
                if record:
                    key = (*record.rect, record.friction, record.elasticity, record.gravity, record.floor_offset)
                    settings += (f' data-placement="{",".join(map(str, key))}" data-elasticity="{record.elasticity}"'
                                 f' data-gravity="{record.gravity}" data-floor-offset="{record.floor_offset}"')
                return carried_bottle(game_dir, colors, width, height, toy, settings=settings)
            return resting_toy_view(toy, width, height, name in DOLLS)

        views = {}
        for toy_name in movable_toys:
            instances = placements.get(toy_name, [None])
            for placement_data, suffix in toy_instances(instances):
                views.setdefault(toy_name, []).append(movable_toy_view(
                    game_dir, width, height, colors, toy_name, placement_data, suffix, points.get(toy_name)))
        if toy_placements is None:
            # A first fill draws each toy in the order Host::FixZOrder gives it (VA 0x5e61fc).
            toys = []
            for creation, (toy_name, center) in enumerate(fill):
                if toy_name in views and (toy_name in TURNING_TOYS or toy_name in DOLLS):
                    rect = resting_3d_toy(game_dir, colors, toy_name, center, width, height)["rect"]
                    toys.append((rect[3], creation, views[toy_name][0]))
                elif toy_name in views:
                    frame, _, dy = resting_2d_toy(game_dir, toy_name, center)
                    toys.append((frame["bottom"] + dy, creation, views[toy_name][0]))
                elif toy_name in RESTING_3D_TOYS and (toy := resting_3d_toy(game_dir, colors, toy_name, center,
                                                                            width, height)):
                    toys.append((toy["rect"][3], creation, nursery_toy(toy)))
                    live_names |= {toy_name} & DOLLS
        else:
            # A saved Nursery's records hold its toys (babyz/rooms.md#saved-room-records). Oberon::Run sorts them by
            # their rectangles' bottoms on every frame, keeping the order of equal ones, the records' order on loading
            # (Host::FixZOrder, VA 0x5f32f8, 0x5e61fc). The resting toys lie about their saved rectangles' midpoints,
            # as the Rattle does.
            toys = []
            for toy_name in movable_toys:
                for (record, _), view in zip(toy_instances(placements[toy_name]), views[toy_name], strict=True):
                    toys.append((saved_toy_bottom(game_dir, colors, toy_name, record.rect, width, height),
                                 record.record, view))
            for toy_name in ("Milk Bottle", "Panda Bear", "Pink Rag Doll"):
                if toy_name in views:
                    continue
                for record, suffix in toy_instances(placements.get(toy_name, [])):
                    center = saved_center(record.rect, toy_name)
                    if toy := resting_3d_toy(game_dir, colors, toy_name, center, width, height):
                        toys.append((toy["rect"][3], record.record, nursery_toy(toy, suffix, record)))
                        live_names |= {toy_name} & DOLLS
        # The shelf copies the first model of its kind. Keep the new book ahead of saved books of the same kind
        # so a fresh copy cannot inherit a saved spread, session ID or physics.
        layers.extend(movable_toy_view(game_dir, width, height, colors, model, center=(width // 2, height // 2),
                                       hidden=True, larger_only=model in larger_only) for model in (*books, *models, *larger_only))
        layers.extend(view for _, _, view in sorted(toys, key=lambda toy: toy[:2]))
    if movable_toys or books or wall_frame:
        intercom = Path(__file__).resolve().parents[2] / "web/babyz/intercom.mjs"
        layers.append(f'<script type="module">{intercom.read_text(encoding="utf-8")}</script>')
    language = next(r.language for r in room.resources if (r.kind, r.name) == ("BMP", "NURSERY"))
    toy_data = toy_lines = ""
    if dolls or larger_only or wall_frame or carried:
        extra, toy_data, toy_lines = room_toy_effects(game_dir, "Nursery", [*dolls, *carried, *models, *larger_only], width,
                                                       height, colors, language, nursery_frame=wall_frame)
        if extra:
            layers.append(extra)
    if first_fill_toys and not play_nursery:
        foreground = [None] * (width * height)
        draw_resting_toys(game_dir, foreground, width, height, colors)
        props = image_source(sprite_png({"width": width, "height": height, "indices": foreground}, colors))
        layers.append(f'<img style="inset:0;width:100%;height:100%" src="{props}" alt="">')
    if entry_index is not None:
        if adopted_count is None:
            adopted_count = max(1, entry_index + 1)
        layers.append(entry_center_overlay(room, width, height, entry_index, adopted_count,
                                           room_pose=room_pose, play_nursery=play_nursery))
    content = "\n".join(layers)
    if pose_view is None:
        pose_view = (entry_pose_view(game_dir, colors, entry_index, load_type, variant,
                                     room_pose=room_pose, entry_rotation=entry_rotation,
                                     tear_level=tear_level, look_at_user=look_at_user,
                                     gaze_target=gaze_target, interactive=play_nursery,
                                     saved_appearance=saved_appearance, crib=play_nursery,
                                     reach=bool(movable_toys or books or wall_frame), live=play_nursery, crawl=crawl, worn=worn,
                                     books=bool(book_names), blocks=bool(blocks))
                     if entry_index is not None else "")
    # The crib takes the baby when the pose view holds its frames (babyz/sleep.md).
    crib = crib_attribute(pose_view) if play_nursery else ""
    instructions = "Press either window to open or close it." + (" Press the mobile to spin it." if has_spin else "")
    if books:
        instructions += (" Drag a book off the shelf and let go to open it. Press its left or right edge to turn a "
                         "page. Drag the middle to move it or put it back on the shelf.")
    if dolls:
        instructions += " Pick up a doll and drag it to carry it. Let go to put it down or throw it."
    if wall_frame:
        instructions += (" Drag the red picture frame. Hold it still high on the right wall and let go to hang it. "
                         "Right-click the frame or use the button below to choose an 8-bit BMP picture.")
    elif has_picture:
        instructions += " Press the red picture frame to choose a picture for it. It takes an 8-bit BMP file."
    if play_nursery:
        instructions += " Press the baby near the neck and drag to carry it. Release to let go."
    if has_bottle:
        instructions += " Hold the Milk Bottle at the baby's mouth while the baby is on the floor."
    if crib:
        instructions += (" Release the baby above the crib to put it to bed. A tired baby falls asleep there, and the "
                         "line below the room shows its energy. Press the baby to lift it out.")
    if entry_index is not None and not play_nursery:
        instructions += f" The shaded area shows possible baby entry centers for adopted index {entry_index} with {adopted_count} adopted."
    if room_pose:
        # The playable room tells the player how to play. Only a preview says how its pose was made.
        if not play_nursery:
            instructions += (f" The room pose uses the model’s default scales and a rotation of {entry_rotation} "
                             "units (256 per turn) at the midpoint of the entry range.")
        if tear_level:
            instructions += f" The eyes show tears at {tear_level}%."
        if look_at_user:
            instructions += " The baby is looking at the user."
        if gaze_target is not None:
            instructions += f" Gaze target relative to the entry center: ({gaze_target[0]}, {gaze_target[1]}) pixels."
    prop_sounds = global_prop_audio(game_dir, language, mobile=has_spin, movable_toys=bool(movable_toys or books),
                                    wall_frame=wall_frame)
    star_sounds = {}
    if "Rubber Star Ball" in movable_toys:
        star_ball = PeFile(game_dir / "Resource/Toyz/Rubber Star Ball.toy")
        star_sounds = sound_bank(star_ball, star_ball, language, "SOUNDS_BALL_S1", {"drop": [0]})
    # The pose view's soundPlay commands, the baby's voice among them, play from the script bank
    # (tools/babyz/pose_preview.py), as on the Kitchen's page.
    held_sounds = (held_audio(game_dir, room, language, load_type, script_sounds=script_sounds(pose_view))
                   if play_nursery else {})
    portrait_image = "".join(
        f'<img src="{image_source(png)}" alt="Saved baby portrait {index}">'
        for index, dib in enumerate(portraits, start=1) if (png := saved_baby_portrait(dib))
    )
    save_controls = save_copy_panel() if play_nursery else ""
    storage_controls = storage_panel("Nursery", save, diaper_status=diaper_status) if play_nursery else ""
    mobile_script = (Path(__file__).resolve().parents[2] / "web/babyz/mobile.mjs").read_text(encoding="utf-8") if has_spin else ""
    # Area_Nursery::SetAdjRegion appends this rectangle to row 3 (Nursery.env RVA 0x1e00).
    wall_toys = wall_frame or other_frames or "Cuckoo Clock" in carried
    wall = ' data-wall="548,0,992,138"' if wall_toys or house is not None else ""
    scene = f'<div class="scene" data-room="Nursery"{crib}{crib_drop}{wall}{saved_stains(host, width, height)}>{content}</div>'
    energy = energy_output(save) if crib else ""
    data = f"""<script type="application/json" id="window-audio">{json.dumps(window_audio(room))}</script>
<script type="application/json" id="prop-audio">{json.dumps(prop_sounds)}</script>
<script type="application/json" id="star-ball-audio">{json.dumps(star_sounds)}</script>
"""
    if crib:
        crib_sounds = sound_bank(room, room, language, "SOUNDS_AREA_NURSERY_CRIB", CRIB_SOUNDS)
        data += f'<script type="application/json" id="crib-audio">{json.dumps(crib_sounds)}</script>\n'
    if live_names:
        data += live_dolls(game_dir, colors, live_names)
    if house is None:
        data += movable_dolls(game_dir, colors, dolls)
    if "Rattle" in movable_toys:
        rattle = PeFile(game_dir / "Resource/Toyz/Rattle.toy")
        rattle_sounds = sound_bank(rattle, rattle, language, "SOUNDS_RATTLE_X1", RATTLE_SOUNDS)
        data += f'<script type="application/json" id="rattle-audio">{json.dumps(rattle_sounds)}</script>\n'
    # The Nursery's own sounds, which follow the baby's in the page's script. Its toys' sounds are played for the
    # Nursery's scene, so that on the house page another room's toys play their own (room_toys).
    lines = """const sounds = JSON.parse(document.getElementById("window-audio").textContent);
const propSounds = JSON.parse(document.getElementById("prop-audio").textContent);
const nurseryToys = document.querySelector('.scene[data-room="Nursery"]');
nurseryToys.addEventListener("babyz-intercom-pickup", () => playFoley(propSounds, "intercomPickup"));
nurseryToys.addEventListener("babyz-intercom-drop", () => playFoley(propSounds, "intercomDrop"));
nurseryToys.addEventListener("babyz-intercom-contact", () => playFoley(propSounds, "intercomDrop"));
nurseryToys.addEventListener("babyz-star-ball-pickup", () => playFoley(propSounds, "starBallPickup"));
const starSounds = JSON.parse(document.getElementById("star-ball-audio").textContent);
nurseryToys.addEventListener("babyz-star-ball-drop", () => playFoley(starSounds, "drop", 0));
nurseryToys.addEventListener("babyz-star-ball-contact", () => playFoley(starSounds, "drop", 0));
for (const control of nurseryToys.querySelectorAll("input[type=checkbox]")) {
  control.addEventListener("change", () => {
    playFoley(sounds, control.checked ? "open" : "close");
  });
}
document.addEventListener("babyz-mobile-spin", () => playFoley(propSounds, "spin"));"""
    if wall_frame or other_frames or house is not None:
        hook_data, hook_lines = frame_hook_audio(game_dir / "Resource", language, house=house is not None or other_frames)
        data += hook_data
        lines += hook_lines
    if toy_data:
        data += toy_data
        lines += "\n" + toy_lines
    if crib:
        lines += """
const cribSounds = JSON.parse(document.getElementById("crib-audio").textContent);
document.addEventListener("babyz-crib-sound", event => playFoley(cribSounds, "crib", event.detail));"""
    if book_names:
        book_sounds = picture_book_sounds(game_dir / "Resource", language, book_names)
        data += f'<script type="application/json" id="picture-book-audio">{json.dumps(book_sounds)}</script>\n'
        lines += """
for (const [kind, bank] of Object.entries(JSON.parse(document.getElementById("picture-book-audio").textContent))) {
  nurseryToys.addEventListener("babyz-" + kind + "-pickup", () => playFoley(bank, "open"));
  nurseryToys.addEventListener("babyz-" + kind + "-drop", () => playFoley(bank, "open"));
  nurseryToys.addEventListener("babyz-" + kind + "-contact", () => playFoley(propSounds, "intercomDrop"));
  nurseryToys.addEventListener("babyz-" + kind + "-turn", () => playFoley(bank, "turn"));
}"""
    if "Rattle" in movable_toys:
        # The Rattle's own pickup, drop and shake, and flavor 8's slots, which the Intercom's drop plays too. A shake
        # waits for the last one to finish (babyz/toys.md#the-rattle).
        lines += """
const rattleSounds = JSON.parse(document.getElementById("rattle-audio").textContent);
let nurseryRattleShake = null;
nurseryToys.addEventListener("babyz-rattle-pickup", () => playFoley(rattleSounds, "pickup"));
nurseryToys.addEventListener("babyz-rattle-drop", () => playFoley(rattleSounds, "drop"));
nurseryToys.addEventListener("babyz-rattle-plastic", () => playFoley(propSounds, "intercomDrop"));
nurseryToys.addEventListener("babyz-rattle-contact", () => playFoley(propSounds, "intercomDrop"));
nurseryToys.addEventListener("babyz-rattle-shake", () => {
  if (nurseryRattleShake?.paused !== false) nurseryRattleShake = playFoley(rattleSounds, "pickup");
});"""
    # Optional room scripts become separate files in the hosted house. Omit absent ones so
    # they cannot create an empty module in the runtime export.
    scripts = "".join(f'<script type="module">{source}</script>'
                      for source in (mobile_script, picture_script) if source) + window_script
    if bookshelf:
        scripts += closet_scripts(game_dir, language)
    if live_names:
        scripts += module_script(LIVE_MODULE)
    if house is not None:
        house.append(HouseRoom(RoomParts("Nursery", (width, height), instructions, scene, below=picture_controls, care=energy,
                                         data=data, lines=lines, scripts=scripts, dolls=(*dolls, *larger_only)), pose_view, held_sounds))
        return
    main = f"""<main><h1>Nursery</h1>{portrait_image}{f'<p>Baby: {escape(baby_name)}</p>' if baby_name else ''}<p>{instructions}</p>{storage_controls}
{scene}{'<output id="baby-touch" aria-live="polite"></output>' if play_nursery else ''}{energy}{picture_controls}{pose_view}{save_controls}</main>"""
    tail = f"""{data}<script type="application/json" id="held-audio" data-diaper-status="{int(diaper_status or 0)}">{json.dumps(held_sounds)}</script>
<script>
{play_foley("Nursery")}
const heldSounds = JSON.parse(document.getElementById("held-audio").textContent);
document.addEventListener("babyz-held-cue-24", event => playFoley(heldSounds, event.detail.group, event.detail.slot, "pets"));
document.addEventListener("babyz-held-scuffle", event => playFoley(heldSounds.scuffle ?? {{}}, event.detail, undefined, "pets"));
{lines}
</script>{scripts}"""
    modules = ROOM_MODULES if play_nursery else (SPEECH_MODULE,) if pose_view else ()
    page = room_page("Babyz Nursery", width, main, tail, modules)
    if hosted:
        write_hosted_nursery(page, output)
    else:
        with output.open("x", encoding="utf-8") as file:
            file.write(page)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--hosted", action="store_true",
                        help="Prepare a playable static HTTP directory with separately cacheable resources")
    parser.add_argument("--game-dir", type=Path, default=os.getenv("BABYZ_GAME_DIR"))
    parser.add_argument("--first-fill-toys", action="store_true",
                        help="Include the red picture frame, star ball, milk bottle, intercom, both dolls and rattle")
    parser.add_argument("--entry-index", type=int, help="Show the selected adopted-index entry pose below the Nursery")
    parser.add_argument("--room-pose", action="store_true", help="Draw a reference pose at the model's default scales in the Nursery")
    parser.add_argument("--play-nursery", action="store_true", help="Open the first-fill Nursery with a baby at a sampled entry position")
    parser.add_argument("--no-crawl", dest="crawl", action="store_false",
                        help="Leave the idle goal's crawl out of the playable Nursery, so that its baby only sits")
    parser.add_argument("--toy-placements", type=Path, help="Place the first-fill toys from a local Nursery AlpoInfo.lkv")
    parser.add_argument("--smaller-layout", action="store_true",
                        help="Place the first fill of a shell no wider than 1000 or no taller than 680 pixels")
    parser.add_argument("--window-settings", type=Path, metavar="REG", help="Restore Nursery windows from an exported Babyz registry key")
    parser.add_argument("--frame-picture", nargs=2, action="append", default=[], metavar=("SESSION_ID", "BMP"),
                        help="Prepare a saved Red Picture Frame with its local 8-bit BMP (repeat for other frames)")
    parser.add_argument("--diaper-status", type=int, choices=(0, 1),
                        help="Override the initial saved diaper status, 0 for clean or 1 for dirty")
    parser.add_argument("--entry-rotation", type=int, default=0, help="Initial room pose rotation in engine units (-32 to 32)")
    parser.add_argument("--tear-level", type=int, default=0, help="Show the eye attachments at a tear level from 0 to 100 in steps of ten")
    gaze = parser.add_mutually_exclusive_group()
    gaze.add_argument("--look-at-user", action="store_true", help="Center both irises using the immediate look-at-user gaze")
    gaze.add_argument("--gaze-target", nargs=2, type=int, metavar=("X", "Y"),
                      help="Preview the gaze aim target in pixels relative to the room entry center")
    parser.add_argument("--adopted-count", type=int, help="Adopted baby count used for entry placement (defaults to the minimum for the index)")
    child = parser.add_mutually_exclusive_group()
    child.add_argument("--load-type", type=int, default=0, help="Select the baby child script (2 SH, 3 CR, otherwise CU)")
    child.add_argument("--saved-baby", type=Path, help="Open the Nursery with the name and child script from a local .baby header")
    parser.add_argument("--variant", type=int, default=0, help="Select a zero-based entry action variant")
    args = parser.parse_args()
    if not args.game_dir:
        parser.error("Set BABYZ_GAME_DIR or pass --game-dir to identify the Babyz installation")
    try:
        pictures = {}
        for raw_id, bmp in args.frame_picture:
            try:
                session_id = int(raw_id)
            except ValueError:
                parser.error("Frame picture session IDs must be integers")
            if session_id in pictures:
                parser.error(f"Multiple pictures for frame session ID {session_id}")
            pictures[session_id] = Path(bmp)
        write_browser_preview(args.game_dir, args.output, first_fill_toys=args.first_fill_toys,
                              entry_index=args.entry_index, load_type=args.load_type, variant=args.variant,
                              adopted_count=args.adopted_count, room_pose=args.room_pose, entry_rotation=args.entry_rotation,
                              tear_level=args.tear_level, look_at_user=args.look_at_user, gaze_target=args.gaze_target,
                              play_nursery=args.play_nursery, diaper_status=args.diaper_status,
                              saved_baby=args.saved_baby, hosted=args.hosted, toy_placements=args.toy_placements,
                              frame_pictures=pictures, window_settings=args.window_settings,
                              smaller_layout=args.smaller_layout, crawl=args.crawl)
    except (OSError, AssetError) as exc:
        parser.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()
