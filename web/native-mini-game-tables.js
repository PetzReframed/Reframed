// Common MiniGame vtables from the original Petz 5.exe. Identity, not address
// lookalikes, selects the inherited implementation.
const table=address=>Object.freeze({address});
export const NATIVE_MINI_GAME_TABLES=Object.freeze({root:table(0x5c8838),host:table(0x5c8804),member:table(0x5c87f4),head:table(0x5c87e4),vb:Object.freeze({address:0x5c8b68,field0:-0x130,field4:0x4150}),hostVb:Object.freeze({address:0x5c8b60,field0:-4,field4:0xe4c})});
const roots=new WeakSet([NATIVE_MINI_GAME_TABLES.root]);
export const registerNativeMiniGameTable=table=>{roots.add(table);return table;};
export const isNativeMiniGameTable=table=>roots.has(table);
