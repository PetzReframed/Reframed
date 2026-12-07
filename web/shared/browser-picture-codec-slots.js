export const BROWSER_PICTURE_KEEP_SLOTS=2;
let pageLimit=BROWSER_PICTURE_KEEP_SLOTS;

// A game worker cannot inspect the page's touch points. Apply its limit
// before any file store or asset loader obtains the realm's shared keeper.
export function limitBrowserPictureCodecSlots(slots){
 pageLimit=slots===1?1:BROWSER_PICTURE_KEEP_SLOTS;
}

export function browserMobileDevice(navigator){
 const mobile=navigator?.userAgentData?.mobile===true||/Mobi|Android|iPhone|iPad|iPod/.test(String(navigator?.userAgent??''));
 const appleTouch=navigator?.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 return mobile||appleTouch;
}

export function browserPictureKeepSlots(navigator){
 const cores=Number(navigator?.hardwareConcurrency)||1,memory=Number(navigator?.deviceMemory)||8;
 return browserMobileDevice(navigator)||cores<=4||memory<=4?1:pageLimit;
}
