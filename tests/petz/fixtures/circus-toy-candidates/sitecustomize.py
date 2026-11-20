# Only enabled by explicit test-process PYTHONPATH.
import json
from pathlib import Path
from server.petz.native_family_room_toy_inventory import INVENTORY
for row in json.loads((Path(__file__).parent/'inventory.json').read_text()):
 if not any(r['container']==row['container'] for r in INVENTORY):INVENTORY.append(row)
