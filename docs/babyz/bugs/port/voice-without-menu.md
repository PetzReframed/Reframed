# An individual room could lose its word list

The Nursery can include the word picker without the house's Voice Rec menu. In that configuration the Call by name controls tried to listen to a missing menu. This stopped setup before **Say** could list a word.

[Voice setup](../../../../web/babyz/voice.mjs) now binds Call by name only when both controls exist. The [generated room](../../../../tests/babyz/babyz-voice.test.mjs) and [browser check](../../../../tests/babyz/check_browser_authored_nursery.py) select the second phrase and check its full dictionary index. The browser also checks the baby's two-syllable response.
