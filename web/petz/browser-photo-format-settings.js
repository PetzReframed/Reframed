import {browserPhotoShortcutEvent} from './browser-keybind-settings.js';
// The kept choices themselves (always JPEG XL; Toyz on, Transparent off by default) are web/shared/browser-photo-options.js's,
// which Oddballz's camera uses too; they are exported from here as before.
import {createBrowserPhotoDialogControls,BROWSER_PHOTO_DIALOG} from '../shared/browser-photo-options.js';
export {BROWSER_PHOTO_FORMAT_KEY,BROWSER_PHOTO_TOYS_KEY,BROWSER_PHOTO_TRANSPARENT_KEY,BROWSER_PHOTO_NAME_TAGS_KEY,BROWSER_PHOTO_FORMATS,BROWSER_PHOTO_ALPHA_FORMATS,createBrowserPhotoFormatSettings} from '../shared/browser-photo-options.js';
export {BROWSER_PHOTO_FORMAT_CONTROL,BROWSER_PHOTO_TOYS_CONTROL,BROWSER_PHOTO_TRANSPARENT_CONTROL,BROWSER_PHOTO_NAME_TAGS_CONTROL,BROWSER_PHOTO_GALLERY_CONTROL} from '../shared/browser-photo-options.js';
// The port's controls in the Petz Photo dialog 135 (procedure 417d50): Toyz, Transparent and Gallery, built by the code
// Oddballz's Photo dialog uses too (shared/browser-photo-options.js's createBrowserPhotoDialogControls, at its Petz 5
// places), with this game's camera key. The dialog has no control of its own where Gallery stands (Cancel's place,
// not shown): the button is a port addition in its bottom row, so when the dialog is made larger by its size grip it
// keeps its distance from the bottom edge (data-window-bottom, shared/browser-window-resize.js). Oddballz's dialog has
// the same button as its own control 2, which the template rule moves.
export function createBrowserPhotoFormatExtension(options){const extension=createBrowserPhotoDialogControls({...options,shortcutEvent:browserPhotoShortcutEvent});
 return(doc,more)=>{const node=extension(doc,more),gallery=node&&[...node.children].find(child=>child.dataset?.photoControl==='gallery');if(gallery)gallery.dataset.windowBottom='true';return node;};}
// The dialog's template as the port shows it (only the parsed template's copy changes; ids, styles and the procedure
// are the original's): the Auto Save Photos box 0x41b, Save (1) and Cancel (2) are not shown (every photo is kept as it
// is taken and each box is stored as it is marked: native-photo-dialog.js; the close box closes the dialog), and
// Include Background In Photo 0x41f is named Background and is as wide as its name, leaving room for Toyz.
export function browserPhotoDialogLayout(template,i18n){return{...template,controls:template.controls.map(c=>c.id===0x41b||c.id===1||c.id===2?{...c,style:(c.style&~0x10000000)>>>0}:c.id===0x41f?{...c,title:i18n.t('photo.background'),width:BROWSER_PHOTO_DIALOG.places.background[2]}:c)};}
