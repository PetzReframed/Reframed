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