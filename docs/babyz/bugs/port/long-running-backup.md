# Back Up could fail in a tab left open across updates

A player who kept the house open through several server updates could lose the ability to make a first ZIP before reloading. The browser still had the running game, but **Back Up** needed to fetch a script from the old build. Reloading could lose [care the browser could not save](backup-unsaved-care.md).

The [server](../../../../deploy/web_releases.py) keeps assets for three distinct stock builds. After three newer builds, a script unique to the first can disappear. Replacing a separately mounted house can remove it sooner.

The [hosted house](../../../../tools/babyz/hosted_nursery.py) now loads the [ZIP module](../../../../web/babyz/backup.mjs) and its static imports in a separate asynchronous script when the player enters. The button imports the same URL, so the browser can use the module already in that tab. Starting the game does not depend on the ZIP script succeeding. The server still keeps the same number of builds. Pictures and sounds that load later may still need a connection.

The [module tests](../../../../tests/babyz/test_page_modules.py) compare the two URLs and check that other pages load the ZIP code on demand. The [browser check](../../../../tests/babyz/check_built_house.py) enters from the chooser, saves a baby and blocks further requests for the house's script and JSON files during the first backup. It later restores that ZIP and checks the baby's progress.
