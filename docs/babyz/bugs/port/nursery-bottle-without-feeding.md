# An unresponsive bottle in the Nursery

The Nursery offered a Milk Bottle whenever it was part of a house. A partial
installation could still draw the bottle without the scripts that move it.
For example, a missing High Chair omits the Kitchen's feeding controls.

[The house preparer](../../../../tools/babyz/house_browser.py) now checks for
the feeding bundle, shared live bottle and movement groups before giving
the Nursery bottle a grip and a feeding hint. A partial house keeps the
resting picture when those parts are missing.

[The house tests](../../../../tests/babyz/test_house_travel.py) cover a
missing chair, a missing live model and separate copies in a working house.
