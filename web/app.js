import {createBrowserLanguageSettings} from './browser-language-settings.js';
import {createBrowserI18n} from './browser-i18n.js';
import {loadUiConfiguration} from './ui-availability.js';
import {loadBrowserHelpMenu} from './browser-help-content.js';
import {loadIntroPages} from './browser-intro-pages.js';
export let applicationSession=null;
let languageStorage=null;try{languageStorage=window.localStorage;}catch{}
const language=createBrowserLanguageSettings({storage:languageStorage}),i18n=createBrowserI18n({locale:language.locale});
document.documentElement.lang=i18n.locale;
// Load the deployment policy before exposing controls or starting the game.
const bootStatus=document.getElementById('bootstrap-status');
bootStatus.textContent=i18n.t('progress.bootstrapSettings');
try{
 const [uiConfiguration,helpMenu,introPages]=await Promise.all([loadUiConfiguration(),loadBrowserHelpMenu(),loadIntroPages()]);
 bootStatus.textContent=i18n.t('progress.bootstrapInterface');
 const {mountNativeApplicationPage}=await import('./native-application-page.js');
 applicationSession=mountNativeApplicationPage(document.body,{i18n,language,uiConfiguration:{...uiConfiguration,introPages},helpMenu});
}catch(error){
 bootStatus.textContent=i18n.t('error.bootstrap');bootStatus.setAttribute('role','alert');
 // A browser that lacks what the page itself needs is told what (browser-capabilities.js), with the diagnostics page.
 // The plain message above stands whatever becomes of these additions.
 try{
  const missing=globalThis.petzBrowserCapabilities?.probe(window).missing.required??[],diagnostics=document.createElement('a');
  if(missing.length)bootStatus.textContent=i18n.t('capability.unsupported',{names:missing.join(', ')});
  diagnostics.href='/diagnostics.html';diagnostics.textContent=i18n.t('capability.diagnostics');bootStatus.append(' ',diagnostics);
 }catch{}
 document.body.replaceChildren(bootStatus);
 console.error(error);
}
