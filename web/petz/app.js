import {createBrowserLanguageSettings} from './browser-language-settings.js';
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {suppressBrowserContextMenu} from '../shared/browser-game-page.js';
import {loadUiConfiguration} from '../shared/ui-availability.js';
import {loadBrowserHelpMenu} from './browser-help-content.js';
import {loadIntroPages,notifyPetzUpdateFeed} from './browser-intro-pages.js';
suppressBrowserContextMenu(window);
export let applicationSession=null;
let languageStorage=null;try{languageStorage=window.localStorage;}catch{}
const language=createBrowserLanguageSettings({storage:languageStorage}),i18n=createBrowserI18n({locale:language.locale});
document.documentElement.lang=i18n.locale;
// Load the deployment policy before exposing controls or starting the game.
const bootStatus=document.getElementById('bootstrap-status');
bootStatus.textContent=i18n.t('progress.bootstrapSettings');
try{
 if(window.frameElement?.dataset.petzScreenSaver==='true'&&window.parent.__REFRAMED_INLINE_PETZ_SAVER__===true){
  window.__REFRAMED_DESKTOP__=window.__REFRAMED_DESKTOP_PETZ__=window.__REFRAMED_DESKTOP_RESOURCES__=window.__REFRAMED_PETZ_SAVER_WINDOW__=true;
 }else if(window===window.top&&window.__REFRAMED_INLINE_PETZ_SAVER__===true){
  (await import('./desktop-screen-saver-host.js')).installScreenSaverHost(window);
 }
 const saver=window.__REFRAMED_PETZ_SAVER_WINDOW__===true?await import('./desktop-screen-saver-page.js'):null;
 if(!saver||await saver.startDesktopScreenSaver(window,document)==='showcase'){
 // An Intro page's JPEG XL picture is decoded once the page is up, not before it starts (browser-intro-pages.js), and
 // not at all when the start skips the Intro pages.
 const later=[],[uiConfiguration,helpMenu,introPages]=await Promise.all([loadUiConfiguration(),loadBrowserHelpMenu(),loadIntroPages(undefined,undefined,undefined,{later:work=>later.push(work)})]);
 bootStatus.textContent=i18n.t('progress.bootstrapInterface');
 const {mountNativeApplicationPage}=await import('./native-application-page.js');
 const configuration={...uiConfiguration,introPages};
 if(saver){configuration.desktopSaverMode='showcase';configuration.desktopSaverSound=saver.readScreenSaverSettings(languageStorage).sound;}
 applicationSession=mountNativeApplicationPage(document.body,{i18n,language,uiConfiguration:configuration,helpMenu,autoStart:true,introPictures:configuration.skipPregame===true||saver?null:Promise.all(later.map(work=>work()))});
 if(!uiConfiguration.desktopBuild)notifyPetzUpdateFeed(window,introPages,uiConfiguration.updateFeedUrl);
 }
}catch(error){
 // The reason follows the message, so a player can pass it on without opening the browser's console.
 bootStatus.textContent=i18n.t('error.bootstrap')+' '+String(error?.message??error);bootStatus.setAttribute('role','alert');
 // A browser that lacks what the page itself needs is told what (browser-capabilities.js), with the diagnostics page.
 // The plain message above stands whatever becomes of these additions.
 try{
  const missing=globalThis.petzBrowserCapabilities?.probe(window).missing.required??[],diagnostics=document.createElement('a');
  if(missing.length)bootStatus.textContent=i18n.t('capability.unsupported',{names:missing.join(', ')});
  diagnostics.href='/petz/diagnostics.html';diagnostics.textContent=i18n.t('capability.diagnostics');bootStatus.append(' ',diagnostics);
 }catch{}
 document.body.replaceChildren(bootStatus);
 console.error(error);
}
