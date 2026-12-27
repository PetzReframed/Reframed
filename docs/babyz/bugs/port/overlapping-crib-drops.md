# A press could lift the baby behind a playmate

While two babies were settling into the crib, a click on the one in front could pick up the other. Both had the same depth. Each arrival moves just below the bars, so the newest arrival covers the previous one. The click went to the last baby registered for input.

The original [draw and click order checks](../../../../tests/babyz/test_installed_crawl.py) cover the forward draw and reverse hit traversal in `Host::FixZOrder` and `Host::RunClicks`. For equal depths [the house](../../../../web/babyz/entry-playback.mjs) checks the order of the actual drawing layers. The [shared crib test](../../../../tests/babyz/nursery-crib.test.mjs) starts the glides in both orders, lifts the front baby and checks that the other finishes the glide and plays the crib sound.
