import {createBrowserI18n} from './browser-i18n.js';
import {loadUiConfiguration} from './ui-availability.js';
import {loadBrowserHelpMenu} from './browser-help-content.js';
import {loadIntroPages} from './browser-intro-pages.js';
export let applicationSession=null;
const i18n=createBrowserI18n();
document.documentElement.lang=i18n.locale;
// Load the deployment policy before exposing controls or starting the game.
document.body.hidden=true;
try{
 const [uiConfiguration,helpMenu,introPages]=await Promise.all([loadUiConfiguration(),loadBrowserHelpMenu(),loadIntroPages()]);
 const {mountNativeApplicationPage}=await import('./native-application-page.js');
 applicationSession=mountNativeApplicationPage(document.body,{i18n,uiConfiguration:{...uiConfiguration,introPages},helpMenu});
}catch(error){
 document.body.replaceChildren(document.createTextNode(i18n.t('error.bootstrap')));
 console.error(error);
}finally{document.body.hidden=false;}
