// The backup reminder (port addition; owner, 2026-11-23: "Backup reminder change to a popup message with option to
// checkbox "Dont show this again" where you can restore it in settings. And a dropdown menu to pick when to show it
// again", "a download option and X (at top). This will replace the backup tip"). Both games use it
// (petz/native-application-page.js, oddballz/backup-page.js); it took the place of the hourly notice over the game.
// The window is a classic one like the port's panels (browser-classic-dialog-style.js classicPortPanel), in a holder
// over the shown game area: in its middle, moved by its caption. It is not modal. The holder takes no press, so a
// press beside the window is the game's; the game runs on, and the window takes the keyboard only once it is pressed
// or tabbed into (what is pressed or typed in it does not reach the game). The holder is marked data-browser-options,
// as the panels' are: a phone lays the window out as it lays them out (browser-mobile-layout.js), the game's modal
// dialogs come above it (petz/browser-port-window-stacking.js) and Oddballz leaves its presses to it. It lies under
// the options panels (9999; theirs is 10000).
// In it: the sentence (sentence: its i18n key), "Remind me again in:" with the lengths of BACKUP_REMINDER_MINUTES,
// "Don't show this again", a status line and Download. The caption's X closes it, and Escape while it has the keyboard.
// - The length is kept the moment it is chosen (interval: createBackupReminderInterval) and is the one chosen in the
//   window next time.
// - Download is the Download of Backup's window (browser-player-transfer-panel.js browserBackupDownloadFlow, with its
//   texts): the press makes the backup (backup()) and starts its download; meanwhile Download is disabled and the
//   status line says so. A started download closes the window. Where the browser no longer lets a download start, the
//   file is kept, the line asks for one more press and the window stays; a failure leaves its reason in the line and
//   Download enabled.
// - "Don't show this again" is applied when the window closes by the player (X, Escape, a started download): the
//   game's Backup reminders setting goes off (setting: {enabled, set(value), subscribe(listener)}), and the game's
//   own option turns it on again.
// - The countdown (createBackupReminderClock) carries on across closing and opening the game (owner, 2026-11-23:
//   "Carry on across restarts"): it is the time of day passed since a kept time stamp (storage, startedKey), so the
//   time the game was closed counts. The stamp is written when the player closes the window, when a backup is made
//   another way (restart()), when the reminders are turned on again, and at the first start ever (so that a new
//   player is not met by the reminder). Choosing another length does not move it.
// begin(), called when the game comes to play, starts nothing anew: a reminder that is already due opens, but not
// before BACKUP_REMINDER_SETTLE_MS of play. sample(), called by the page while its game plays, opens the window when
// the setting is on, the time has come, allowed() says the game can be backed up now and no modal window of the page
// is open (a modal dialog, a panel, or Backup's or Restore's window); a reminder that cannot open waits and opens
// when it can. open() opens it at once whatever the clock and the setting say (Debug Options). There is never a
// second one. close() (the game closes) takes the window away and leaves the stamp, so the reminder is due again at
// the next start.
import {classicPortPanel,classicPushButton} from './browser-classic-dialog-style.js';
import {browserBackupDownloadFlow} from './browser-player-transfer-panel.js';
import {BROWSER_GAME_TOP} from './browser-game-area.js';
export const BACKUP_REMINDER_MINUTES=Object.freeze([15,30,60,120,180,240,300,360]),BACKUP_REMINDER_DEFAULT_MINUTES=60;
// The chosen length in minutes, kept under the game's own key (storage: a Storage, or none: kept for the visit).
export function createBackupReminderInterval({storage=null,key}={}){
 let minutes=BACKUP_REMINDER_DEFAULT_MINUTES;try{const stored=Number(storage?.getItem(key));if(BACKUP_REMINDER_MINUTES.includes(stored))minutes=stored;}catch{}
 return Object.freeze({get minutes(){return minutes;},set(value){value=Number(value);if(!BACKUP_REMINDER_MINUTES.includes(value)||value===minutes)return;minutes=value;try{storage?.setItem(key,String(value));}catch{}}});
}
// How long a game plays before a reminder that was already due at its start may open.
export const BACKUP_REMINDER_SETTLE_MS=60000;
// The countdown: the time of day (now(): milliseconds, Date.now by default) passed since the stamp of when it last
// started, against the length chosen now (minutes()). The stamp is kept under the game's own key (storage, key), so
// the countdown carries on while the game is closed; without storage, or with one that refuses, it is kept for the
// visit. started() answers the stamp: where none is kept, or the kept one cannot be right (not a number, or later than
// now: the computer's clock was set back), it is this moment and is written. restart() writes this moment.
// sample(canShow) answers whether a reminder is due and can show; a due one stays due until restart().
export function createBackupReminderClock({minutes=()=>BACKUP_REMINDER_DEFAULT_MINUTES,now=()=>Date.now(),storage=null,key=null}={}){
 let stamp=null;
 const keep=time=>{stamp=time;try{storage?.setItem(key,String(time));}catch{}};
 function at(time){
  if(stamp===null)try{const kept=storage?.getItem(key);if(typeof kept==='string'&&/^\d+$/.test(kept))stamp=Number(kept);}catch{}
  if(stamp===null||!(stamp<=time))keep(time);
  return stamp;
 }
 return{restart(){keep(now());},started:()=>at(now()),sample(canShow){const time=now();return time-at(time)>=minutes()*60000&&canShow();}};
}
// On a small screen (below 1056 pixels) the window's controls are 44-pixel touch targets, as the phone layout gives
// the panels of a game it fits and as Backup's window has them. A constructed sheet: the page's CSP has no style elements.
const styled=new WeakSet(),W='[data-browser-options=backup-reminder] .nd-window';
function installStyle(doc){
 const view=doc.defaultView;if(styled.has(doc)||typeof view?.CSSStyleSheet!=='function')return;styled.add(doc);
 const sheet=new view.CSSStyleSheet();
 sheet.replaceSync(`@media(max-width:1055px){
 ${W}{font-size:16px!important;line-height:22px!important}
 ${W} .nd-caption{height:48px;line-height:48px;font-size:16px;padding-right:50px}
 ${W} .nd-close,${W} .nd-close:hover:not(:disabled){width:44px;height:44px;background-position:18px 18px}
 ${W} label{min-height:44px}
 ${W} select.nd-combo{height:44px;min-width:0;background-position:right 2px center}
 ${W} .nd-push,${W} .nd-push:hover:not(:disabled){min-height:44px!important;height:auto!important;min-width:96px!important;padding:8px 12px!important;white-space:normal}
 }`);
 doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];
}
export function createBrowserBackupReminder({container,i18n,setting,interval,backup,allowed=()=>true,sentence='backup.reminder',none='backup.none',download,now=()=>Date.now(),storage=null,startedKey=null}){
 const doc=container.ownerDocument,view=doc.defaultView,{t}=i18n,clock=createBackupReminderClock({minutes:()=>interval.minutes,now,storage,key:startedKey});let active=null,settled=null;
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 // A modal window of the page that is shown: a modal dialog, a panel (the port's panels and the game's modal dialogs
 // say aria-modal), or Backup's or Restore's window. One that is in the page but not shown does not count. ":modal" is
 // newer than the oldest browsers the game starts in (Chromium 97 to 104), where the two marks alone are asked.
 const modal=(view.CSS?.supports?.('selector(dialog:modal)')?'dialog:modal,':'')+'[aria-modal="true"],dialog[data-player-transfer]';
 const blocked=()=>[...doc.querySelectorAll(modal)].some(found=>found.getClientRects().length>0);
 // apply: the player closed it, so "Don't show this again" counts and the countdown starts anew. The keyboard goes back
 // to where it was before the window had it.
 function shut(apply){
  const own=active;if(!own)return;active=null;
  const inside=own.dialog.contains(doc.activeElement);own.holder.remove();if(inside&&own.previous?.isConnected)own.previous.focus({preventScroll:true});
  if(!apply)return;
  if(own.never.checked)setting.set(false);
  clock.restart();
 }
 function open(){
  if(active)return false;installStyle(doc);
  const title=t('backup.reminder.title'),holder=node('div'),{dialog,body}=classicPortPanel(doc,title,()=>shut(true),t('transfer.close'));
  const again=node('label'),select=node('select'),line=node('label'),never=node('input'),status=node('p'),row=node('div'),get=classicPushButton(doc,t('transfer.download')),own={holder,dialog,never,previous:doc.activeElement};
  holder.dataset.browserOptions='backup-reminder';
  Object.assign(holder.style,{position:'absolute',inset:`${BROWSER_GAME_TOP}px 0 0`,zIndex:'9999',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',pointerEvents:'none'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-label',title);dialog.tabIndex=-1;Object.assign(dialog.style,{width:'340px',pointerEvents:'auto'});
  const said=node('p',t(sentence));said.style.margin='0 0 8px';
  again.appendChild(node('span',t('backup.reminder.again')));select.className='nd-combo';select.setAttribute('aria-label',t('backup.reminder.again'));
  for(const minutes of BACKUP_REMINDER_MINUTES){const option=node('option',minutes<60?t('backup.reminder.minutes',{count:minutes}):t('backup.reminder.hours',{count:minutes/60}));option.value=String(minutes);select.appendChild(option);}
  select.value=String(interval.minutes);select.addEventListener('change',()=>interval.set(select.value));again.appendChild(select);
  never.type='checkbox';never.setAttribute('aria-label',t('backup.reminder.never'));line.appendChild(never);line.appendChild(node('span',t('backup.reminder.never')));
  for(const label of [again,line])Object.assign(label.style,{display:'flex',alignItems:'center',gap:'6px',margin:'6px 0'});
  status.setAttribute('role','status');status.style.margin='8px 0 0';Object.assign(row.style,{display:'flex',justifyContent:'flex-end',gap:'6px',marginTop:'10px'});row.appendChild(get);
  for(const part of [said,again,line,status,row])body.appendChild(part);
  // A disabled button loses the keyboard: Download has it back when it was pressed with it.
  let held=false;
  const flow=browserBackupDownloadFlow({view,t,status,backup,download,none,live:()=>active===own,started:()=>shut(true),
   working:on=>{if(on)held=doc.activeElement===get;get.disabled=on;if(!on&&held)get.focus({preventScroll:true});}});
  get.addEventListener('click',()=>{if(!get.disabled&&active===own)flow.press();});
  for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keyup'])dialog.addEventListener(type,event=>event.stopPropagation());
  dialog.addEventListener('keydown',event=>{event.stopPropagation();if(event.key==='Escape'){event.preventDefault();shut(true);}});
  holder.appendChild(dialog);container.appendChild(holder);active=own;return true;
 }
 // Off: an open reminder goes. On again: the countdown starts anew.
 setting.subscribe(on=>{if(on)clock.restart();else shut(false);});
 // settled: the moment from which a reminder may open after the game came to play. A clock set back far past it settles nothing.
 const quiet=time=>settled!==null&&time<settled&&settled-time<=BACKUP_REMINDER_SETTLE_MS;
 return Object.freeze({open,close:()=>shut(false),restart:clock.restart,get shown(){return active!==null;},
  begin(){settled=now()+BACKUP_REMINDER_SETTLE_MS;clock.started();},
  sample(){return !active&&setting.enabled&&!quiet(now())&&clock.sample(()=>allowed()&&!blocked())&&open();}});
}
