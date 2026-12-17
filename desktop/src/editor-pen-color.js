import {openCaseTextColorPicker} from '../../web/petz/browser-case-text-color-picker.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';

const messages={
 'caseText.color.title':'Test Pen Background',
 'caseText.color.help':'Choose a swatch, use the wheel or enter a color. Default restores the original pen background.',
 'caseText.color.saveError':'Could not apply the pen background.'
};

export function penColorButton(parent,initialColor,onChange){
 const doc=parent.ownerDocument,button=doc.createElement('button'),chip=doc.createElement('span');
 const {t}=createBrowserI18n({messages});
 button.type='button';
 button.textContent='Background…';
 button.setAttribute('aria-haspopup','dialog');
 chip.style.cssText='display:inline-block;width:14px;height:14px;border:2px inset #eee;vertical-align:middle;margin-right:5px';
 button.prepend(chip);
 let color=initialColor;
 chip.style.backgroundColor=color;
 button.onclick=()=>openCaseTextColorPicker(button,{
  value:{background:color},
  async set({background}){
   await onChange(background);
   color=background;
   chip.style.backgroundColor=color;
  }
 },t,{
  defaultColor:initialColor,
  // Keep the picker in the editor dialog, outside the shadow root, so it gets the game's window styles.
  container:parent.getRootNode().host?.closest('dialog')??parent
 });
 parent.append(button);
 return button;
}
