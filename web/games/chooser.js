// The game chooser (port addition; PETZ_GAME_CHOOSER, server/shared/game_chooser.py): the page at /games/ when a deployment
// turns it on, one tile per game. index.html works as it is; this puts in the catalogue's texts.
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {suppressBrowserContextMenu} from '../shared/browser-game-page.js';

// Desktop Firefox and Safari show a performance notice recommending a Chromium-based browser or a desktop version.
// iOS/iPadOS (where every browser uses WebKit and desktop apps are unavailable) and mobile/tablet browsers are excluded.
export function chooserBrowserNotice(nav=globalThis.navigator){
 const userAgent=String(nav?.userAgent??''),platform=String(nav?.platform??''),touchPoints=Number(nav?.maxTouchPoints??0);
 if(!userAgent)return null;
 if(/iPhone|iPod|iPad|Android|Mobile|Tablet/i.test(userAgent)||/^(?:iPhone|iPod|iPad)/.test(platform)||(platform==='MacIntel'&&touchPoints>1))return null;
 if(/\bFirefox\//i.test(userAgent)&&!/\bSeamonkey\//i.test(userAgent))return 'firefox';
 if(/\bMacintosh\b/i.test(userAgent)&&/\bSafari\//i.test(userAgent)&&/\bVersion\//i.test(userAgent)&&!/(?:Chrome|Chromium|Edg|OPR|Opera|Vivaldi|YaBrowser|SamsungBrowser|Firefox|CriOS|FxiOS)/i.test(userAgent))return 'safari';
 return null;
}

export function mountGameChooser(doc,{t=createBrowserI18n().t,search='',navigator:nav=doc.defaultView?.navigator??globalThis.navigator}={}){
 suppressBrowserContextMenu(doc);
 for(const element of doc.querySelectorAll('[data-i18n]'))element.textContent=t(element.dataset.i18n);
 // A query given to the chooser goes on to Petz 5, whose page reads it (?runtime=main, ?assets=all).
 const petz5=doc.querySelector('a[data-game="petz5"]');
 if(petz5&&search)petz5.setAttribute('href',petz5.getAttribute('href')+search);
 const notice=doc.getElementById?.('browser-notice'),browser=chooserBrowserNotice(nav);
 if(notice){
  const title=doc.getElementById?.('browser-notice-title'),text=doc.getElementById?.('browser-notice-text')??notice;
  if(browser){
   if(title)title.textContent=t('chooser.browserNotice.'+browser+'.title');
   text.textContent=t('chooser.browserNotice.body');
   notice.setAttribute?.('data-browser',browser);
   notice.hidden=false;
  }else{
   if(title)title.textContent='';
   text.textContent='';
   notice.removeAttribute?.('data-browser');
   notice.hidden=true;
  }
 }
}
if(globalThis.document)mountGameChooser(document,{search:location.search});
