import {loadUiConfiguration} from './ui-availability.js';
export let applicationSession=null;
// Load the deployment policy before exposing controls or starting either runtime.
document.body.hidden=true;
try{
 const uiConfiguration=await loadUiConfiguration();
 const parameters=new URLSearchParams(location.search);
 const prototype=location.pathname==='/original'||parameters.get('runtime')==='prototype'||parameters.get('view')==='workbench';
 if(prototype&&!uiConfiguration.allowPrototype){
  document.body.replaceChildren(document.createTextNode('The workbench is disabled for this deployment.'));
 }else if(!prototype){
  const {mountNativeApplicationPage}=await import('./native-application-page.js');
  applicationSession=mountNativeApplicationPage(document.body,{uiConfiguration});
 }else{
  const {installPrototypeUiAvailability}=await import('./prototype-ui-availability.js');
  installPrototypeUiAvailability(document,uiConfiguration);
  await import('./prototype-app.js');
 }
}catch(error){
 document.body.replaceChildren(document.createTextNode('The game could not load. Check the server configuration and reload.'));
 console.error(error);
}finally{document.body.hidden=false;}
