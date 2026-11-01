import {loadUiConfiguration} from './ui-availability.js';
import {loadBrowserHelpMenu} from './browser-help-content.js';
import {loadIntroPages} from './browser-intro-pages.js';
export let applicationSession=null;
// Load the deployment policy before exposing controls or starting the game.
document.body.hidden=true;
try{
 const [uiConfiguration,helpMenu,introPages]=await Promise.all([loadUiConfiguration(),loadBrowserHelpMenu(),loadIntroPages()]);
 const {mountNativeApplicationPage}=await import('./native-application-page.js');
 applicationSession=mountNativeApplicationPage(document.body,{uiConfiguration:{...uiConfiguration,introPages},helpMenu});
}catch(error){
 document.body.replaceChildren(document.createTextNode('The game could not load. Check the server configuration and reload.'));
 console.error(error);
}finally{document.body.hidden=false;}
