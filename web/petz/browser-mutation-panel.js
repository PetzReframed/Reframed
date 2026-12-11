import {classicReframedMark} from '../shared/browser-classic-dialog-style.js';
import {MUTATION_DEFAULTS} from './native-mutation-rates.js';
// Options > Mutation Options (port addition): the controls of the classic port panel made by browser-options-panels.js
// (its helpers are passed in). A note on what the numbers are, then one group box with a line for each mutation of
// native-mutation-rates.js, in its order: the mutation's name, a box with its chance in whole percent (0 to 100), "%",
// the "(Reframed)" mark for the one mutation only the port has (Odd Eyes; its box names the mark as its description),
// and a "?" that shows under the line what can come out different and the default chance, as the "?" of Behavior
// Options does (browser-behavior-panel.js info). The lines are one grid, so the names, the boxes with their "%", the
// marks and the "?" buttons each stand in a column of their own, whatever the length of a name.
// A box is the classic sunken edit box of the port's other number fields (Tools > Breed's, browser-breed-panel.js):
// the classes nd-edit and nd-sunken, 21 pixels high and 60 wide. Without those classes the page's rule for every input
// (web/petz/style.css: border-box sizing, 10 pixels of padding, a 1-pixel border rounded by 8) drew a tall, rounded
// white box, and a width of 4em less that padding and the number's spin buttons left room for one digit. The classic
// rule (.nd-window .nd-edit) takes that padding and border back, and 60 pixels hold "100" whether the spin buttons show
// or not (the style of the classic page dialogs hides them once one of those dialogs has been opened).
// A change applies when the box is left or Enter is pressed, and each step of the spin buttons applies (mutations.apply,
// one write at a time). A box left with anything but a whole number from 0 to 100 shows its chance again. Cancel
// restores the opening chances. The caption's X and Escape keep changes, a number typed and not yet entered too. The
// error line shows a write that failed until a later one succeeds. The rest of the explanation is in the window's Help
// page (web/content/help/mutation-options.md), which the Help button opens. The window is as tall as its lines.
// mutations: {snapshot(), apply(rates), flush()}; rates: {12:10, ..., eyeShade:20, heterochromia:1}.
const PORT_ONLY=new Set(['heterochromia']);
export async function buildBrowserMutationPanel(p,{node,mutations,isActive,i18n,close}){
 const {t}=i18n;let initial=null,edited=false,cancel=false;const boxes=new Map();
 const values=()=>Object.fromEntries([...boxes].map(([key,box])=>[key,Number(box.dataset.rate)]));
 const changed=()=>{if(!isActive()||p.closing||!initial)return;edited=true;void mutations.apply(values()).then(()=>{if(isActive())p.error.textContent='';},error=>{if(isActive())p.error.textContent=String(error.message??error);});};
 // A box's text as its chance: a whole number from 0 to 100 is entered (true when that changes the chance); anything
 // else shows the chance again.
 const entered=box=>{const text=box.value.trim();if(!/^[0-9]+$/.test(text)||Number(text)>100){box.value=box.dataset.rate;return false;}box.value=String(Number(text));if(box.value===box.dataset.rate)return false;box.dataset.rate=box.value;return true;};
 p.body.appendChild(node('p',t('mutation.note')));
 const group=node('fieldset'),grid=node('div');group.appendChild(node('legend',t('mutation.chances')));group.appendChild(grid);p.body.appendChild(group);
 // The columns: name, box, "%", the mark (it takes the room left, so each "?" ends its line), "?".
 Object.assign(grid.style,{display:'grid',gridTemplateColumns:'minmax(0,max-content) 60px max-content 1fr max-content',alignItems:'center',gap:'4px 6px'});
 for(const [key,standard] of Object.entries(MUTATION_DEFAULTS)){
  const name=t('mutation.'+key),label=node('label',name),box=node('input'),b=node('button','?'),about=node('div'),id='mutation-info-'+key;
  box.type='number';box.className='nd-edit nd-sunken';box.id='mutation-rate-'+key;box.min='0';box.max='100';box.step='1';box.disabled=true;box.dataset.mutation=key;box.setAttribute('aria-label',name);Object.assign(box.style,{font:'inherit',height:'21px',width:'60px'});
  label.setAttribute('for',box.id);grid.appendChild(label);grid.appendChild(box);grid.appendChild(node('span','%'));boxes.set(key,box);
  if(PORT_ONLY.has(key)){const mark=classicReframedMark(node,t('dialog.reframed'),'mutation-reframed');mark.style.gridColumn='4';grid.appendChild(mark);box.setAttribute('aria-describedby',mark.id);}
  // The "?": a small push button, and under the line a box of text in the ToolTip colours, shown or hidden by it.
  b.type='button';b.className='nd-push';b.dataset.mutationInfo=key;b.setAttribute('aria-label',t('mutation.infoButton',{name}));b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls',id);Object.assign(b.style,{gridColumn:'5',width:'17px',height:'15px',minWidth:'0',padding:'0',lineHeight:'13px'});
  about.id=id;about.dataset.mutationAbout=key;about.hidden=true;Object.assign(about.style,{display:'none',gridColumn:'1 / -1',margin:'0 0 4px',padding:'2px 4px',background:'#ffffe1',border:'1px solid #000'});for(const line of [t('mutation.info.'+key),t('mutation.default',{rate:standard})])about.appendChild(node('div',line));
  b.addEventListener('click',event=>{event.preventDefault();const open=about.hidden;about.hidden=!open;about.style.display=open?'block':'none';b.setAttribute('aria-expanded',String(open));});
  grid.appendChild(b);grid.appendChild(about);
  box.addEventListener('change',()=>{if(!box.disabled&&entered(box))changed();});
  p.controls.push({element:box,allowed:()=>initial!==null});
 }
 const enable=on=>{for(const box of boxes.values())box.disabled=!on;};
 // The same queue carries the changes and the rollback, including changes still crossing the worker boundary.
 p.dismiss=()=>{if(!isActive()||p.closing)return;cancel=true;return close();};
 p.beforeClose=()=>{
  const typed=!cancel&&initial!==null&&[...boxes.values()].filter(entered).length>0;
  enable(false);p.dialog.setAttribute('aria-busy','true');
  if(typed){edited=true;void mutations.apply(values()).catch(()=>{});}
  return cancel&&edited?mutations.apply(initial):mutations.flush();
 };
 p.closeFailed=()=>{cancel=false;enable(initial!==null);p.dialog.setAttribute('aria-busy','false');};
 try{const rates=await mutations.snapshot();if(!isActive())return;
  for(const [key,box] of boxes)box.value=box.dataset.rate=String(rates[key]);initial=rates;enable(true);}
 catch(error){if(isActive())p.error.textContent=String(error.message??error);}
}
