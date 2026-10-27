import {loadUiConfiguration} from './ui-availability.js';
export let applicationSession=null;
// Load the deployment policy before exposing controls or starting the game.
document.body.hidden=true;
try{
 const uiConfiguration=await loadUiConfiguration();
 const {mountNativeApplicationPage}=await import('./native-application-page.js');
 applicationSession=mountNativeApplicationPage(document.body,{uiConfiguration});
}catch(error){
 document.body.replaceChildren(document.createTextNode('The game could not load. Check the server configuration and reload.'));
 console.error(error);
}finally{document.body.hidden=false;}
