// The game chooser (port addition; PETZ_GAME_CHOOSER, server/shared/game_chooser.py): the page at /games/ when a deployment
// turns it on, one tile per game. index.html works as it is; this puts in the catalogue's texts.
import {createBrowserI18n} from '../shared/browser-i18n.js';
export function mountGameChooser(doc,{t=createBrowserI18n().t,search=''}={}){
 for(const element of doc.querySelectorAll('[data-i18n]'))element.textContent=t(element.dataset.i18n);
 // A query given to the chooser goes on to Petz 5, whose page reads it (?runtime=main, ?assets=all).
 const petz5=doc.querySelector('a[data-game="petz5"]');
 if(petz5&&search)petz5.setAttribute('href',petz5.getAttribute('href')+search);
}
if(globalThis.document)mountGameChooser(document,{search:location.search});
