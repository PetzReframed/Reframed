import {caseButtonOverrides} from './browser-case-text-color.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';

// Default ships in the Case resource packet. The other bundled skins are
// loose files, with the picker using the game's Windows paths.
export function installCaseAppearance(world,files,initialColors){
 const originalSkins=['C:/Petz/Skinz/Default.bmp',...files.map(file=>file.path).filter(path=>/^C:\/Petz\/Skinz\/[^/]+\.bmp$/i.test(path))]
  .map(path=>({path:path.replaceAll('/','\\'),label:path.slice(path.lastIndexOf('/')+1,-4)}));
 Object.assign(world,caseButtonOverrides(initialColors));
 function setCaseButtonColors(colors){
  Object.assign(world,caseButtonOverrides(colors));
  world.nativeCaseSearch?.refreshColors?.();
  const actor=world.global66ab54;
  if(actor)createNativeAlpoDrawPoint(actor,world).dirty(1);
 }
 return {originalSkins,setCaseButtonColors};
}
