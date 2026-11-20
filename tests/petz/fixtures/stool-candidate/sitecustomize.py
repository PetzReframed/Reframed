# Explicit test-process PYTHONPATH overlay; never changes the installed catalog.
import json
from pathlib import Path
from server.petz.native_family_room_toy_inventory import INVENTORY
row=json.loads((Path(__file__).parent/'stool-resource-row.json').read_text())
if not any(r['container']==row['container'] for r in INVENTORY):INVENTORY.append(row)
