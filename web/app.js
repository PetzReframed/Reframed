import {createBrowserI18n} from './browser-i18n.js';
import {loadUiConfiguration} from './ui-availability.js';
import {loadBrowserHelpMenu} from './browser-help-content.js';
import {loadIntroPages} from './browser-intro-pages.js';
export let applicationSession=null;
const i18n=createBrowserI18n();
document.documentElement.lang=i18n.locale;
// Load the deployment policy before exposing controls or starting the game.
const bootStatus=document.getElementById('bootstrap-status');
bootStatus.textContent=i18n.t('progress.bootstrapSettings');
try{
 const [uiConfiguration,helpMenu,introPages]=await Promise.all([loadUiConfiguration(),loadBrowserHelpMenu(),loadIntroPages()]);
 bootStatus.textContent=i18n.t('progress.bootstrapInterface');
 const {mountNativeApplicationPage}=await import('./native-application-page.js');
 applicationSession=mountNativeApplicationPage(document.body,{i18n,uiConfiguration:{...uiConfiguration,introPages},helpMenu});
}catch(error){
 bootStatus.textContent=i18n.t('error.bootstrap');bootStatus.setAttribute('role','alert');
 document.body.replaceChildren(bootStatus);
 console.error(error);
}
