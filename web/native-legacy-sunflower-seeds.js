// Sunflower Seeds (P3 1999-02-18; Petz 3.exe ordinals only). Selector 0
// Sprite_SBox_S1 is P3 Sprite_SBox 4fc530 with module foley 1490,
// adjectives 1390 and DLLNew 17b0; selector 1 Sprite_Seed_S1 is P3
// Sprite_Seed 4fbb20 with module resources 1150 and adjectives 1280 (which
// continue into P3 InitToyExtraCode). Explicit compatible P5 owners: box
// 3b74/head3b68 -> Sprite_SBox 3c84/head3c78; seed 3b84/head3b78 -> Sprite_Seed
// 3c9c/head3c90 (P3 variety 3b58, seed/live bytes 3b5c/3b5d, then count..bite
// 3b60..3b74 -> 3c6c, 3c68/3c70, 3c74..3c88). Host, member, banner and Alpo
// flags move +10; parent, depth, film and Away +110. Root slots from +30 move
// +4 and from +274 +8; Area GetAdjRegion +44 -> +b0. The P3 bodies equal P5
// 4a1cd0..4a4d4f except the profile below (tests/petz/test_native_legacy_sunflower_seeds.py).
export const NATIVE_LEGACY_SUNFLOWER_SEEDS=Object.freeze({
 container:'Toyz/Sunflower Seeds.toy',sha256:'fa160f56e8dcf935da7cfbbddca74a1c72a950427d64402e9dc3b7c2865191c2',
 box:Object.freeze({prefix:'Sprite_SBox_S1',sourceSize:0x3b74,sourceHead:0x3b68,size:0x3c84,head:0x3c78,tables:Object.freeze([0x3844,0x380c,0x37fc,0x37ec]),vb:Object.freeze([0x3b38,0x3b30])}),
 seed:Object.freeze({prefix:'Sprite_Seed_S1',sourceSize:0x3b84,sourceHead:0x3b78,size:0x3c9c,head:0x3c90,tables:Object.freeze([0x34e4,0x34ac,0x349c,0x348c]),vb:Object.freeze([0x37e0,0x37d8])}),
 auxiliary:0x347c,films:Object.freeze([0x346c,0x344c]),inner:Object.freeze([15,20]),
 art:Object.freeze({film:'\\Art\\Sprites\\Toyz\\SBox_S1\\Seed_S1.spr',away:'\\Art\\Sprites\\Toyz\\SBox_S1\\Seed_S1_Away.spr',banner:'\\Art\\Sprites\\Toyz\\SBox_S1\\BEvent_Seed_S1.txt'}),
});
export const isNativeLegacySunflowerSeedsModule=module=>module?.container===NATIVE_LEGACY_SUNFLOWER_SEEDS.container&&module.sha256===NATIVE_LEGACY_SUNFLOWER_SEEDS.sha256;
// P3 Sprite_Seed keeps P5's 5-stage tables 61ffe8/620030/620078 (same names as
// 646a4c/646a94/646adc) and stride 6. Its timers are 112+rand%896 (constructor),
// 896+rand%112 (rooting, drop, growth, restore) and 224+rand%56 (rushed);
// SetLive 4fc330 leaves byte 3669 alone; RunAlways 4fbdb0 has no region +2c
// custom test. SEED_S1 has no BloomAA/BA/CA: the recorded Carnation/Violet
// maturity correction selects its existing PlantedxA still.
export const NATIVE_LEGACY_SUNFLOWER_SEED_PROFILE=Object.freeze({seedTimer:Object.freeze([112,896]),grow:Object.freeze([896,112]),rush:Object.freeze([224,56]),live3669:false,customRegion:false,matureStill:true});
export const nativeLegacySunflowerSeedProfile=module=>isNativeLegacySunflowerSeedsModule(module)?NATIVE_LEGACY_SUNFLOWER_SEED_PROFILE:null;
