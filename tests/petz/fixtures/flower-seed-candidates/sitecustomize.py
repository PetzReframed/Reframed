# Only enabled by explicit test-process PYTHONPATH.
import json
from pathlib import Path
from server.petz.native_family_room_toy_inventory import INVENTORY
for row in json.loads((Path(__file__).parent/'inventory.json').read_text()):
 if not any(r['container']==row['container'] for r in INVENTORY):INVENTORY.append(row)

# Candidate resources use their exact combined byte ceiling.
# Scope the exact increased bound to this test process and this provider only.
import server.petz.native_family_room_toy_resources as family
_original_packet=family.native_fixed_resource_packet
_limit=sum(r['size'] for m in [*INVENTORY,family.COMMON_PICTURE_INVENTORY] for r in m['resources'])
def _candidate_packet(*args,**kwargs):
 kwargs['max_total_bytes']=_limit
 return _original_packet(*args,**kwargs)
family.native_fixed_resource_packet=_candidate_packet

import server.petz.native_fixed_resources as fixed
fixed.MAX_RESOURCES=sum(len(m["resources"]) for m in [*INVENTORY,family.COMMON_PICTURE_INVENTORY])
