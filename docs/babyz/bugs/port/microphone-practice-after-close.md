# Microphone practice could keep running after its window closed

A player could choose **Practice** in Voice Commands, then close the panel and talk to a baby. The microphone stayed lit and its meter moved, but practice still took every recognized word. Loud sounds could reach the baby during the exercise.

In the original [Voice Recognition Practice Mode](../../voice-recognition.md#the-voice-rec-menu), **Done** and window close clear the dialog handle (VA `0x51cf71`, `0x51d0a1`). The [house microphone](../../../../web/babyz/voice.mjs) now sends recognized words to the exercise only while that dialog is open. It ends a loud sound already reaching the babies and keeps practice from switching the selected listener. Closing the dialog or muting the microphone ends the exercise.

The [voice tests](../../../../tests/babyz/babyz-voice.test.mjs) try a word with playmates, skip a prompt, close practice and address a baby again. The [installed comparison](../../../../tests/babyz/test_installed_media.py) checks the original prompts, random selection and feedback.
