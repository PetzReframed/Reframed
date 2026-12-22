# A spoken word could lose a syllable

The [speech scripts](../../../../tools/babyz/entry_animation.py) request a recorded syllable by slot. Seven names in the stock lists have no matching WAV in any of the five sound libraries. The problem affects particular takes, so repeating a word may sound different. This finding comes from the original tables and scripts. Playback in a running original game has not been checked.

| Lists | Slots | What the house plays |
| --- | --- | --- |
| CUSND and CRSND | 715, 985, 1165, 1525 | Angry Dee, Gee, Ka and Mee take 01. The lists use the prefix `TALK_` for these four names. The recordings use `CU_`, like the other takes in each group. |
| CUSND and CRSND | 2048, 2049 | Sad Pa takes 07 and 08 in place of the absent takes 09 and 10. All ten mouth sequences last ten frames. |
| SHSND | 1057 | Sad Gee take 06. Action 141 uses takes 01 through 05 and 07, then requests a missing take 08. The unused take 06 has the same voice and tone. All seven sequences last eight frames. |

The [sound bank](../../../../tools/babyz/nursery_browser.py) first looks up the name as written. If a library supplies it, that recording wins. Only the child lists above use these replacements. The slot numbers, mouth frames and sound cues stay unchanged.

The [stock comparison](../../../../tests/babyz/test_installed_goal_manager.py) checks the slots used by all three speech scripts and decodes the replacements. The [generated bank](../../../../tests/babyz/test_baby_voice.py) also exercises supplied recordings and unrelated room sounds.
