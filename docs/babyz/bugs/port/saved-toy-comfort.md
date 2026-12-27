# Saved toys lost their individual comfort and softness

Two copies of the same toy could have different ratings in the original room data. A baby in the house judged both by their type. That could make the baby reject a comforting toy or try to sleep on a hard one.

[Playback](../../../../web/babyz/entry-playback.mjs) reads Comforting from adjective 29 and Soft from adjective 23 of the actual toy. Zero is a real rating. An unset rating keeps the usual behavior of that toy type. A rest needs Soft of at least 75. The comfort check still makes its own draw before testing hunger.

[Goal tests](../../../../tests/babyz/goal-manager.test.mjs) compare the two sides of both thresholds for room events. [Offer tests](../../../../tests/babyz/toy-offer.test.mjs) cover an individual toy in the hand. The [installation checks](../../../../tests/babyz/test_installed_event_search.py) identify the two adjective lookups.
