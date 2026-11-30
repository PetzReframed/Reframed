// The Playpen's tables (port addition: Petz 4's Area_Playpen, docs petz/world/playpen.md). Petz 5 has no such class, so
// these are the port's own objects, compared by identity as the game's tables are, with no Petz 5 address. The Playpen
// is a base Area (0xaf4 bytes, its Host's XSmartObject at +ae8, displaced by the vbtable as Area's own 5b5a30 does).
// This module imports nothing, so every dispatcher that lists Area tables can name the Playpen's.
export const NATIVE_PLAYPEN_AREA_TABLES=Object.freeze({
 root:Object.freeze({name:'Area_Playpen'}),
 head:Object.freeze({name:'Area_Playpen XSmartObject'}),
 vbtable:Object.freeze({name:'Area_Playpen vbtable',field0:-4,field4:0xae4}),
});
export const isNativePlaypenAreaTable=table=>table===NATIVE_PLAYPEN_AREA_TABLES.root;
// Its name, which Go To, SetArea 4ceb10 and the saved "Oberon's Area" use, and its Go To command (Petz 4's menu 122).
export const NATIVE_PLAYPEN_NAME='Playpen';
export const NATIVE_PLAYPEN_COMMAND=0x2b0a;
