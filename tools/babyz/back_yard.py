"""The Back Yard's outdoor recordings on the prepared pages (babyz/rooms.md#the-outdoor-recordings): the recordings of
the room's sound list that Area_BackYard::RunUpdate plays, the listeners that play them at their pans and stop them,
and the module that chooses them."""

import json
from pathlib import Path

from server.petz.assets import PeFile
from tools.babyz.nursery_browser import sound_bank
from tools.babyz.page_modules import inline_module

WEB = Path(__file__).resolve().parents[2] / "web/babyz"
SOUND_LIST = "SOUNDS_AREA_BACKYARD"
# The slots of Sounds_Area_Backyard.txt that RunUpdate plays, after the 259 that every room's list shares, by the kind
# web/babyz/back-yard.mjs names: 13 and 5 bird recordings, six of a dog barking far away, frogs, two of insects, two of
# wind, a chainsaw, three of hammering, a lawnmower, a plane and a sprinkler (Back Yard RVA 0x1488-0x19ce).
SOUNDS = {"birds": range(259, 272), "other-birds": range(272, 277), "barks": range(277, 283), "frogs": range(283, 284),
          "insects": range(284, 286), "wind": range(286, 288), "chainsaw": range(288, 289),
          "hammering": range(289, 292), "lawnmower": range(292, 293), "plane": range(293, 294),
          "sprinkler": range(294, 295)}


def back_yard_scripts(room: PeFile, language: str, *, bunny: bool = False) -> str:
    """The recordings, the listeners that play them, which use the page's playFoley, and the yard module.
    Its timer also runs the bunny on a page that has the model but no recordings."""
    sounds = sound_bank(room, room, language, SOUND_LIST, SOUNDS)
    if not sounds:
        return inline_module(WEB / "back-yard.mjs") if bunny else ""
    # A keyboard press or pointer release can start audio and resume a suspended context. A touch counts on release.
    # Each recording plays through two gains, one for each channel, and leaves the audio graph when it ends or stops.
    return f"""<script type="application/json" id="back-yard-audio">{json.dumps(sounds)}</script>
<script>
const yardSounds = JSON.parse(document.getElementById("back-yard-audio").textContent);
const yardRecordings = new Map();
let yardAudio = null;
function unlockYardAudio() {{
  (yardAudio ??= new AudioContext()).resume();
}}
document.addEventListener("pointerup", unlockYardAudio, {{capture: true}});
document.addEventListener("keydown", unlockYardAudio, {{capture: true}});
function hushYardRecording(audio) {{
  audio.pause();
  yardRecordings.get(audio)?.disconnect();
  yardRecordings.delete(audio);
}}
document.addEventListener("babyz-back-yard-sound", event => {{
  if (!yardAudio) return;
  const audio = playFoley(yardSounds, event.detail.action, event.detail.index, "area");
  if (!audio) return;
  const source = yardAudio.createMediaElementSource(audio), merger = yardAudio.createChannelMerger(2);
  event.detail.gains.forEach((gain, channel) =>
    source.connect(new GainNode(yardAudio, {{gain}})).connect(merger, 0, channel));
  merger.connect(yardAudio.destination);
  yardRecordings.set(audio, merger);
  audio.addEventListener("ended", () => hushYardRecording(audio));
  event.detail.recording = audio;
}});
document.addEventListener("babyz-back-yard-quiet", () => {{
  for (const audio of [...yardRecordings.keys()]) hushYardRecording(audio);
}});
</script>{inline_module(WEB / "back-yard.mjs")}"""
