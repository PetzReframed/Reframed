# Listening during a sustained sound

While the microphone stayed loud, a baby [repeating a word or learning with a toy](../../voice-recognition.md) could keep cocking an ear at the player instead of looking back at the toy or trying another reply. A noise that ended as the game recognized a word could also prompt an extra reply on the next update.

## A sound lasts one update

`PetModule::HandleVoiceRec` sends event 43 when it has a word. Only without a word does it test for a sound. A level of at least 3 and a frame count strictly greater than the last sound's frame plus 28 produce event 42 (`0x611a8d–0x611af6`). A sustained noise can therefore send the next cue 29 updates later. A word takes precedence and leaves the time of the previous sound unchanged.

`RunUpdate` clears byte `+0x168e` from its incoming `AlpoSprite` pointer at `0x587684`. It subtracts `0x3b50` from that pointer to call `BabySprite::HandleEvents` (`0x587a8b–0x587aa3`). Event 42 sets byte `+0x51de` from the baby (`0x53061f`). Both instructions address the same byte. An earlier search for the full displacement missed the clear.

`HandleVoiceRecognition` can pass concept −2 for that cue (`0x599c41–0x599c6c`). The listening steps of `BabyPlanReactToSound` (`0x575802`, `0x5758bb`) and `BabyPlanTeachingConversation` (`0x57832a`) also test that byte before looking at the player. Other updates still allow spontaneous glances.

## The house

[Entry playback](../../../../web/babyz/entry-playback.mjs) now uses the same sound cue for the listening plans and the ordinary reaction. The [microphone](../../../../web/babyz/voice.mjs) can stay loud between cues. A word no longer leaves a pending noise for a later update.

The [room tests](../../../../tests/babyz/idle-goal.test.mjs) keep the level high through both listening plans, end a noise on a word and count the updates between two ordinary reactions. The [installed comparison](../../../../tests/babyz/test_installed_goal_manager.py) checks the event choice, frame comparison, clear and both listening plans. The tests use generated sound events. They do not compare a physical microphone with the running original game.
