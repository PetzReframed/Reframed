"""Execute the browser close probe's heap instrumentation without starting the game."""
from pathlib import Path
import subprocess
import unittest

from tests.petz.check_browser_native_application_close import instrument_close_heap


SOURCE = Path(__file__).resolve().parents[2] / 'web/shared/native-runtime-memory.js'
INVENTORY = """
import assert from 'node:assert/strict';
const heap = createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
const services = heap.hostServices;
const stack = heap.registerStackStorage(new Uint8Array(4));
heap.registerStaticStorage(new Uint8Array(4));
const global = services.globalAlloc(2,8);
services.globalReAlloc(global,12,2);
const actor = services.allocateNativePetConstruction(0x3b68);
actor[0] = 19;
const inventory = heap.allocationInventory();
assert.deepEqual(inventory.map(r=>[r.kind,r.size]),[['global',12],['heap',0x3b68]]);
assert.equal(inventory[1].firstBytes[0],19);
assert.match(inventory[1].stack,/allocateNativePetConstruction/);
heap.releaseStackStorage(stack);
services.globalFree(global);
services.freeNativePetConstruction(actor);
assert.deepEqual(heap.allocationInventory(),[]);
"""
RETIRED = """
const previous = services.allocateNativePetConstruction(0x3b68);
const previousToken = heap.token(previous);
services.freeNativePetConstruction(previous);
heap.beginCloseActorAudit();
assert.equal(heap.retiredActorDetails(previousToken),null);
for (const offsets of [[0],[4],[0,4,8]]) {
  const raw = services.allocateNativePetConstruction(0x3b68);
  new DataView(raw.buffer).setInt16(0x3694,-3,true);
  raw.set(new TextEncoder().encode('Test Cat'),0x3696);
  raw.set(new TextEncoder().encode('Cat'),0x3896);
  const keys = offsets.map(offset=>heap.token(offset ? heap.bytes(raw,offset,1) : raw));
  services.freeNativePetConstruction(raw);
  for (const token of keys) {
    const row = heap.retiredActorDetails(token);
    assert.deepEqual([row.id,row.name,row.resource,row.bytes],[-3,'Test Cat','Cat',0x3b68]);
    assert.match(row.allocationStack,/allocateNativePetConstruction/);
    assert.match(row.freedStack,/freeNativePetConstruction/);
    assert.throws(()=>heap.resolvePointer(token),/freed/);
  }
  heap.beginCloseActorAudit();
  assert.equal(heap.retiredActorDetails(keys[0]),null);
}
"""


class NativeApplicationCloseHeapTest(unittest.TestCase):
    def test_instrumented_heap(self):
        for switch_room in (False,True):
            with self.subTest(switch_room=switch_room):
                source = instrument_close_heap(SOURCE.read_text(encoding='utf-8'), switch_room)
                probe = RETIRED if switch_room else "assert.equal(heap.beginCloseActorAudit, undefined);"
                result = subprocess.run(['node','--input-type=module','-'], input=source+INVENTORY+probe,
                                        capture_output=True, text=True, timeout=15)
                self.assertEqual(result.returncode, 0, result.stderr)
