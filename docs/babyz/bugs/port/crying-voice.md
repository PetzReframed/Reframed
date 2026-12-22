# A crying baby finished a request in its ordinary voice

A baby crying for milk, a toy or a diaper can pause its sobs to ask for it. On a page with [spoken words](../../voice-recognition.md), the end of that word sounded the same whether the baby was still crying or had settled.

`BabySprite::HandleCrying` can clear the pending sound and ask for the word at a 20 percent chance (`0x52f5a6–0x52f629`). The request takes the current tone, 0. `HandleVocalization` calls `MapPhonemeToScript` as each syllable reaches the voice layer (`0x434212–0x43425e`). While the crying stage at `+0x5490` is set, the mapper replaces the tone with 3 (`0x435900–0x435909`). Only the final syllable uses a tone. For example, the [stock table](../../../../tools/babyz/entry_animation.py) gives phoneme 0 action 74 within a word, 75 for an ordinary ending and 77 for a crying ending.

[Entry playback](../../../../web/babyz/entry-playback.mjs) keeps the ordinary ending with the word and the crying ending with the cry. If the baby settles before the last syllable, the ordinary ending plays. At speech stage four, `DumbDownVocalization` can turn the whole request into one sound. It can take a babble attempt or map the first phoneme immediately (`0x434b26–0x434b8c`). That sound keeps its choice even if the baby settles before playback.

[Generated cases](../../../../tests/babyz/idle-goal.test.mjs) cover a two-syllable word in both moods and the two stage-four attempts at the 50 percent boundary. The [installation comparisons](../../../../tests/babyz/test_installed_goal_manager.py) check the request, the crying-stage override, the two ways to shorten a word and the columns of the original phoneme table.
