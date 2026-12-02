// Reconstructed bitmap and converted sprite resources from the Petz 4 Family Room.
const pins = new Map([
  ['BMP:FAMILYROOM', [787508, 'b713b37fbfa385af4a44564300ef5f8ee0467f02b900f6e3b1f928534941a7a3']],
  ['SPR:FAMILYROOM_FIRE', [919933, 'a9a7da6f986a0a4fa3767fed047cd934672d57673a49ee583c15a0e162c5e2cc']],
  ['FLH:FAMILYROOM_FIRE', [1932, 'b79a44373a93e26ddcab12d1c391cb2e20e847243046c25b820466a41dab4b6f']],
  ['SPR:FAMILYROOM_LAIR_A', [2206, 'e13a069c5b6976bbf01927e8fdfccb69ebc3f039fcf7d630a44bc899b05a903a']],
  ['FLH:FAMILYROOM_LAIR_A', [92, '3eeab52415a3030c4e9a5301b0a1e7680238ec75049d94bbc99478e0e2176ad7']],
  ['SPR:FAMILYROOM_LAIR_B', [2206, 'd4aa1adc89b81bb67a6988adc92750cecefe5c087458ce31bb24acf32bf35f63']],
  ['FLH:FAMILYROOM_LAIR_B', [92, '679a14138ad7d6dd49f799aeaa8ed41692e8dcbf4eeb3e775c9999cf3fb68e4e']],
  ['SPR:FAMILYROOM_SEAT', [4048, 'ff416a20682e4f1303c97c7e5004fd6e2b368ef15957ce013bfff003375342e8']],
  ['FLH:FAMILYROOM_SEAT', [52, '43082d96cabd435e32b363b77a5f9d9514c1d573e79d8341151d00b9357c7704']],
  ['SPR:FAMILYROOM_WINDOWA', [28360, 'c69cc0dcf6ef8270cf3d31ce289a91eaa883bff1167a8f1e907d0136a39780c0']],
  ['FLH:FAMILYROOM_WINDOWA', [52, '30f6cf6b6859d6846e23f300996e360cb09a636f0605e0bd5c7d86d2932516eb']],
]);

export async function validateRestoredFamilyRoomArt(rows) {
  if (!Array.isArray(rows) || rows.length !== pins.size) throw Error('Incomplete restored Family Room art.');
  const staged = new Map();
  for (const {type, name, bytes} of rows) {
    const key = type + ':' + name, pin = pins.get(key);
    if (!pin || staged.has(key) || typeof type !== 'string' || typeof name !== 'string' ||
        !(bytes instanceof Uint8Array) || bytes.length !== pin[0]) throw Error('Invalid restored Family Room resource.');
    const resource = Object.freeze({type, name, language:'1033', offset:null, size:pin[0], sha256:pin[1],
      container:'Area/Family Room.env', restored:'Petz 4 Family Room'});
    staged.set(key, {resource, bytes:new Uint8Array(bytes)});
  }
  if (staged.size !== pins.size) throw Error('Incomplete restored Family Room art.');
  for (const {bytes, resource} of staged.values()) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    if (Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('') !== resource.sha256) {
      throw Error('Restored Family Room art SHA-256 mismatch.');
    }
  }
  return staged;
}
