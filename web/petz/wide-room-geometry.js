export const CLASSIC_ROOM_WIDTH=1024;
export const CLASSIC_ROOM_HEIGHT=768;
export const WIDE_ROOM_WIDTH=1920;
export const WIDE_ROOM_HEIGHT=1080;
export const WIDE_ROOM_WING=(WIDE_ROOM_WIDTH-CLASSIC_ROOM_WIDTH)/2;

// OpenA reaches the native right edge in both editions. A stock patch only
// covers the wing. The restored OpenA also contains the lit native panes.
const stockWindow=Object.freeze({x:1472,y:57,width:80,height:153,states:2});
const restoredWindow=Object.freeze({x:1321,y:43,width:211,height:185,states:2});
export const wideKitchenDoor=Object.freeze({width:261,height:366,left:25,file:'kitchen-fridge-door'});
export const hasWideKitchenDoor=key=>key==='kitchen'||key==='kitchenn';
export function wideFamilyWindow(key){
 if(/^familyroom[nr]?$/.test(key))return stockWindow;
 if(/^p4-familyroom[nr]?$/.test(key))return restoredWindow;
 return null;
}
