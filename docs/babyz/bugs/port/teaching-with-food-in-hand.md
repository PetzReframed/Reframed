# A baby could overlook a bottle or food held across the room

With the microphone on, show a Milk Bottle from across the room and say
“milk”. A baby could repeat the word without starting a [lesson](../../voice-recognition.md#teaching-with-a-toy).
The house only checked a bottle, Spoon, jar or bowl in your hand after it
became a [close offer](../../toys.md#the-offer-test).

`ReactToVoiceInterpretation` checks the offered object first. When its word
doesn't match or there is no offer, it searches the room
(`0x59a46a–0x59a4bc`). `GenericFindDesktopConceptMatch` asks each toy for its
word and compares distances between drawing centres (`0x594bcc–0x594e31`).
The first match wins a tie.

The Milk Bottle uses `AlpoSprite::RunClicks`. The Spoon and the food
containers call it too (`0x63d664`, `0x696569`). The cursor grabs the object
while it stays in the room (`0x640643–0x640745`). The bottle's word is 108
(`0x69ffd0`). A Spoon copies its [food's word](loose-feeding-objects.md)
on a dip and keeps it after a bite.

[Entry playback](../../../../web/babyz/entry-playback.mjs) includes the
visible object in the hand when choosing a lesson. The house ends the
lesson if the player releases that feeding object, puts it away or changes
the food word. Teaching leaves the grip with the player. A meal can still
take priority.

[Generated cases](../../../../tests/babyz/idle-goal.test.mjs) cover praise,
distance, ties, withdrawal and stored objects.
The [installed comparison](../../../../tests/babyz/test_installed_goal_manager.py) checks the
original search and the Milk Bottle, Spoon, Banana Food Jar and Oatmeal Food
Bowl methods. The timing hasn't been compared in a running original room.
