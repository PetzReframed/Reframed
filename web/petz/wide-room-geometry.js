export const CLASSIC_ROOM_WIDTH=1024;
export const CLASSIC_ROOM_HEIGHT=768;
export const WIDE_ROOM_WIDTH=1920;
export const WIDE_ROOM_HEIGHT=1080;
export const WIDE_ROOM_WING=(WIDE_ROOM_WIDTH-CLASSIC_ROOM_WIDTH)/2;

// Both states carry the completed curtain, sill and the wall beside them.
const familyWindow=Object.freeze({x:1303,y:0,width:409,height:264,states:2});
// Each open fridge picture holds the whole open cabinet, its door completed `left` columns past the
// classic left edge. The stock night picture barely changes around the fridge, so one picture serves
// both lighting states. The restored night picture darkens the fridge and the wall around it, most
// toward the ceiling, so its door has a night picture in the same light.
const kitchenDoor=Object.freeze({width:261,height:366,left:25,file:'kitchen-fridge-door'});
const restoredKitchenDoor=Object.freeze({width:236,height:397,left:14,file:'p4-kitchen-fridge-door'});
const restoredKitchenNightDoor=Object.freeze({...restoredKitchenDoor,file:'p4-kitchenn-fridge-door'});
const snowSmoke=Object.freeze({width:192,height:320,columns:6,frameWidth:32,frameHeight:80,frames:24,file:'p4-snowscene-smoke'});
// Five frames each for the pump handle and two dials, in 128px cells with an 8px inset.
const circusFixtures=Object.freeze({width:640,height:384,file:'p4-circus-fixtures'});
export function wideCircusFixtures(key){return key==='p4-circus'||key==='p4-circusn'?circusFixtures:null;}
// The night sheet keeps all smoke cells, followed by 256 authored goose colours.
const snowNightFixtures=Object.freeze({...snowSmoke,height:322,file:'p4-snowscenen-fixtures',lightingOffset:192*320*4});
const yardTwigs=Object.freeze(Object.fromEntries(['p4-backyard','p4-backyardn','p4-backyardr'].map(key=>
 [key,Object.freeze({x:1440,y:0,width:32,height:48,file:key+'-twig'})])));
export function wideYardTwig(key){return yardTwigs[key]??null;}
const beachLighting=Object.freeze(Object.fromEntries(['p4-beachn','p4-beachr','p4-wildwestn'].map(key=>
 [key,Object.freeze({width:256,height:1,file:key+'-lighting'})])));
// Both coastlines share native fixture lighting. Wild West supplies its own
// night lookup for stationary props using the same indexed sprite palette.
export function wideBeachLighting(key){
 const source=key==='p4-southseasn'?'p4-beachn':key==='p4-southseasr'?'p4-beachr':key;
 return beachLighting[source]??null;
}
const southSeasWater=Object.freeze(Object.fromEntries(['p4-southseas','p4-southseasn','p4-southseasr'].map(key=>
 [key,Object.freeze({x:0,y:560,source:'beach'})])));
export function wideSouthSeasWater(key){return southSeasWater[key]??null;}
export function wideSnowSmoke(key){
 return key==='p4-snowscene'?snowSmoke:key==='p4-snowscenen'?snowNightFixtures:null;
}
export function wideKitchenDoor(key){
 if(key==='kitchen'||key==='kitchenn')return kitchenDoor;
 if(key==='p4-kitchen')return restoredKitchenDoor;
 if(key==='p4-kitchenn')return restoredKitchenNightDoor;
 return null;
}
export function wideFamilyWindow(key){
 if(/^(?:p4-)?familyroom[nr]?$/.test(key))return familyWindow;
 return null;
}
