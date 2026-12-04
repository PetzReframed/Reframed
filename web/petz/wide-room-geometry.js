export const CLASSIC_ROOM_WIDTH=1024;
export const CLASSIC_ROOM_HEIGHT=768;
export const WIDE_ROOM_WIDTH=1920;
export const WIDE_ROOM_HEIGHT=1080;
export const WIDE_ROOM_WING=(WIDE_ROOM_WIDTH-CLASSIC_ROOM_WIDTH)/2;

// Both states carry the completed curtain, sill and the wall beside them.
const familyWindow=Object.freeze({x:1303,y:0,width:409,height:264,states:2});
export const wideKitchenDoor=Object.freeze({width:261,height:366,left:25,file:'kitchen-fridge-door'});
export const hasWideKitchenDoor=key=>key==='kitchen'||key==='kitchenn';
export function wideFamilyWindow(key){
 if(/^(?:p4-)?familyroom[nr]?$/.test(key))return familyWindow;
 return null;
}
