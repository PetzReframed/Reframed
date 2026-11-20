// Exotic Seeds I/II (P4 2000-05-25; code bytes identical except paths).
// Selector 0 Sprite_FlowerBox_E1/E2 is a P4 Sprite_SBox (Petz 4.exe 49e1d0)
// whose module keeps its destructor, FixRects 1db0 (inner height 15 in the
// Case, 36 elsewhere), foley 2070, adjectives 1f70 and DLLNew 2290. Selector 1
// Sprite_Flower_E1/E2 is a module-local copy of every P4 Sprite_Seed slot.
// Both run as explicit compatible P5 owners: box 3c8c/head3c80 becomes
// P5 Sprite_SBox 3c84/head3c78; flower 3ca4/head3c98 becomes P5 Sprite_Seed
// 3c9c/head3c90. The P4 bodies equal P5 4a1cd0..4a2c6b under fields -8 from
// 3c70 (Host-relative 848 -> 840), parent 3b68 -> 3b64, depth 3b70 -> 3b6c,
// root slots +198.. -4 and Area GetAdjRegion +48 -> +b0. Only the flower
// constants and the parent-pot test below differ (tests/petz/test_native_legacy_exotic_seeds.py).
const art=code=>{const folder=`\\Art\\Sprites\\Toyz\\FlowerBox_${code}\\`;return Object.freeze({film:`${folder}Flower_${code}.spr`,away:`${folder}Flower_${code}_Away.spr`,banner:`${folder}BEvent_Flower_${code}.txt`});};
export const NATIVE_LEGACY_EXOTIC_SEEDS=Object.freeze({
 modules:Object.freeze([
  Object.freeze({container:'Toyz/Exotic Seeds I.toy',sha256:'e38477c704ea428e6870988d4dce154ce6cae74f38efec9f560dbfdb4640e361',code:'E1',art:art('E1')}),
  Object.freeze({container:'Toyz/Exotic Seeds II.toy',sha256:'1163d97f3cd13855fd19b2ac1387842dfb2870bbaf2ad303c0c3fcb3220e7b57',code:'E2',art:art('E2')}),
 ]),
 box:Object.freeze({sourceSize:0x3c8c,sourceHead:0x3c80,size:0x3c84,head:0x3c78,tables:Object.freeze([0x3838,0x3804,0x37f4,0x37e4]),vb:Object.freeze([0x3b38,0x3b30])}),
 seed:Object.freeze({sourceSize:0x3ca4,sourceHead:0x3c98,size:0x3c9c,head:0x3c90,tables:Object.freeze([0x3498,0x3464,0x3454,0x3444]),vb:Object.freeze([0x37cc,0x37c4])}),
 auxiliary:0x37d8,films:Object.freeze([0x37bc,0x379c]),inner:Object.freeze([15,36]),
});
export const nativeLegacyExoticSeedsModule=module=>NATIVE_LEGACY_EXOTIC_SEEDS.modules.find(m=>m.container===module?.container&&m.sha256===module?.sha256)??null;
// Module tables 10005144 (Used), 10005150 (growth) and 1000515c (Planted):
// one variety, stages 0..2, row variety*3+stage. Every named group exists in
// both FLOWER_E1/E2 films. Timers 896+rand%112 (normal, rooting, drop and
// restore) and 224+rand%56 (rushed); P4 Sprite_Seed 49d800 drew 112+rand%896
// before the tail. SetLive 1b70 never clears byte 3669.
// RunAlways 1600 also roots a seed whose parent is a toy of type 81 or 82.
const PROFILE=Object.freeze({seedTimer:Object.freeze([112,896]),width:3,used:Object.freeze(['UsedAA','UsedAB','UsedAC']),bloom:Object.freeze(['BloomAA','UsedAB','UsedAC']),planted:Object.freeze(['PlantedAA','PlantedAB','PlantedAC']),grow:Object.freeze([896,112]),rush:Object.freeze([224,56]),live3669:false,pot:Object.freeze([81,82])});
export const NATIVE_LEGACY_EXOTIC_SEED_PROFILE=PROFILE;
export const nativeLegacySeedProfile=module=>nativeLegacyExoticSeedsModule(module)?PROFILE:null;
export function createNativeLegacyExoticSeeds(world){
 const fail=n=>{throw Error('Native legacy Exotic Seeds requires '+n+'.');};
 // Module constructor 100014c0 after P4 Sprite_Seed 49d800 (two draws, as P5
 // 4a1cd0) and the module tables: one variety, stage count 2, then one draw.
 function tail(actor){
  if(!nativeLegacyExoticSeedsModule(actor.execution.field0?.module))fail('verified original module');
  const s=actor.execution;s.flag365e=1;s.flag3661=1;s.flag3662=1;s.flag365c=1;s.flag366a=0;s.field366c=4;
  s.field3c6c=0;s.flag3c68=1;s.flag3c70=0;s.field3c74=2;s.field3c78=2;s.field3c7c=1;s.field3c80=0;
  if(typeof world.nextRandom!=='function')fail('MSVCRT rand');const n=world.nextRandom();if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');
  s.field3c88=10;s.field3c84=((n>>2)%896)+112;return actor;
 }
 return{tail};
}
