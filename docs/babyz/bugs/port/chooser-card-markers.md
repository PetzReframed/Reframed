# An incomplete Babyz card could replace the wrong part of the chooser

With the [stock house enabled](../../assets.md#offer-the-house-in-the-game-chooser), the
[server](../../../../deploy/server.py) replaces the placeholder between two comments in the
[chooser](../../../../web/games/index.html). A pattern match could span two placeholders
or repeatedly search the rest of the page for a missing closing comment.

The server now looks for one opening comment and one closing comment in order. It leaves the
page alone if either is missing, repeated or out of place. The
[chooser tests](../../../../tests/shared/test_game_chooser.py) check the response for all
three cases and verify the link and response tag on the stock page.
