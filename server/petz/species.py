"""The species of the game, one row each.

The server's copy of web/petz/species.js, which explains the fields; the asset tree's table is SPECIES of
tools/petz/assets/tree.py. tests/petz/test_species_table.py keeps the three in step.
"""

SPECIES = (
    {'key': 'catz', 'folder': 'Catz', 'extension': '.cat', 'animal': 'cat', 'engine': 'cat'},
    {'key': 'dogz', 'folder': 'Dogz', 'extension': '.dog', 'animal': 'dog', 'engine': 'dog'},
    {'key': 'pigz', 'folder': 'Pigz', 'extension': '.pig', 'animal': 'pig', 'engine': 'dog', 'breed': 'Pig'},
    {'key': 'bunnyz', 'folder': 'Bunnyz', 'extension': '.bunny', 'animal': 'bunny', 'engine': 'cat', 'breed': 'Bunny'},
    {'key': 'horsez', 'folder': 'Horsez', 'extension': '.horse', 'animal': 'horse', 'engine': 'cat', 'port': True},
)
# An engine's number in the original: LoadInfo +310 of a breed or pet file.
ENGINE_TYPES = {'cat': 0, 'dog': 1}
# Multi-breed species added by this port.
PORT_SPECIES = tuple(row for row in SPECIES if row.get('port'))
