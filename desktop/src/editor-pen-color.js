import {openCaseTextColorPicker} from '../../web/petz/browser-case-text-color-picker.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';

const messages={
 'caseText.color.title':'Test Pen Background',
 'caseText.color.help':'Choose Transparent, pick a swatch, use the wheel or enter a color. Default restores the transparent pen background.',
 'caseText.color.saveError':'Could not apply the pen background.'
};
const CHIP_CHECKERBOARD='repeating-conic-gradient(#d8d8d8 0 25%,#fff 0 50%) 0 0/8px 8px';

function paintChip(chip,color){
 chip.style.background=color==='transparent'?CHIP_CHECKERBOARD:color;
}

export function penColorButton(parent,initialColor,onChange){
 const doc=parent.ownerDocument,button=doc.createElement('button'),chip=doc.createElement('span');
 const {t}=createBrowserI18n({messages});
 button.type='button';
 button.textContent='Background…';
 button.setAttribute('aria-haspopup','dialog');
 button.prepend(chip);
 let color=initialColor;
 paintChip(chip,color);
 button.onclick=()=>openCaseTextColorPicker(button,{
  value:{background:color},
  async set({background}){
   await onChange(background);
   color=background;
   paintChip(chip,color);
  }
 },t,{
  defaultColor:initialColor,
  fallbackColor:'#9bc8bc',
  allowTransparent:true,
  // Keep the picker in the editor dialog, outside the shadow root, so it gets the game's window styles.
  container:parent.getRootNode().host?.closest('dialog')??parent
 });
 parent.append(button);
 return button;
}
