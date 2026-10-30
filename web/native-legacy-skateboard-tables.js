// Explicit P4 -> P5 semantic layout. Original source bytes and vtable RVAs
// stay intact; the P5 ToySprite tail is eight bytes earlier than the P4 tail.
// Its goal key 4e9f is Dogbed's and its state key 6202 is Sled's: both move.
export const NATIVE_LEGACY_SKATEBOARD=Object.freeze({
 container:'Toyz/Skateboard.toy',sha256:'f1948be33c213bb1f250add9936f6b4c8c0e75bdd2a9eb19b82f6386248ea176',prefix:'Sprite_Skateboard_X1',
 sourceVersion:0x44000004,sourceSize:0x3ca4,sourceHead:0x3c98,originalId:10178,compatibleId:14002,
 originalGoalCode:0x4e9f,compatibleGoalCode:0x7001,originalStateCode:0x6202,compatibleStateCode:0x7001,
 size:0x3c9c,head:0x3c90,tables:Object.freeze([0x4508,0x44d4,0x44c4,0x44b4]),vb:Object.freeze([0x4800,0x47f8]),auxiliary:0x48ac,film:Object.freeze([0x482c,0x480c]),
});
