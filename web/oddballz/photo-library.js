import {bindBrowserPhotoLibrary} from '../shared/browser-photo-library.js';
import {oddballzLocalPreferences} from './storage.js';

// File > Picture Gallery... in Oddballz: the dialog both games share for a photo-only gallery, on the page's
// oddballz-photos elements, with the panel's choices kept under Oddballz's names (oddballz.petz-port.gallery-*).
const IDS=Object.freeze({open:'oddballz-photos-open',dialog:'oddballz-photos',status:'oddballz-photos-status',close:'oddballz-photos-close'});
export function bindOddballzPhotoLibrary(doc,win,t,getGallery,createPanel){
 return bindBrowserPhotoLibrary(doc,win,t,getGallery,{ids:IDS,preferences:oddballzLocalPreferences(win),createPanel});
}
