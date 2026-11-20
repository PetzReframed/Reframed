# Enabled only by the explicit Catnip Plant original-resource test subprocess.
import json
from pathlib import Path
from server.petz.native_family_room_toy_inventory import INVENTORY
for row in json.loads((Path(__file__).parent/'inventory.json').read_text()):
 if not any(r['container']==row['container'] for r in INVENTORY):INVENTORY.append(row)
import server.petz.native_fixed_resources as fixed
from server.petz.native_family_room_toy_resources import COMMON_PICTURE_INVENTORY
fixed.MAX_RESOURCES=max(fixed.MAX_RESOURCES,sum(len(m['resources']) for m in [*INVENTORY,COMMON_PICTURE_INVENTORY]))
