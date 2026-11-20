# Enabled only by explicit test-process PYTHONPATH. Family bounds derive from rows.
import json
from pathlib import Path
from server.petz.native_family_room_toy_inventory import INVENTORY
for row in json.loads((Path(__file__).parent/'inventory.json').read_text()):
 old=next((r for r in INVENTORY if r['container']==row['container']),None)
 if old is None:INVENTORY.append(row)
 elif old!=row:raise RuntimeError('Candidate conflicts with published metadata')
