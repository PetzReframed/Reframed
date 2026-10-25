export let applicationSession=null;
// Select one owner before importing its handlers or animation loop.
const parameters=new URLSearchParams(location.search);
const prototype=location.pathname==='/original'||parameters.get('runtime')==='prototype'||parameters.get('view')==='workbench';
if(!prototype){
 const {mountNativeApplicationPage}=await import('./native-application-page.js');
 applicationSession=mountNativeApplicationPage(document.body);
}else await import('./prototype-app.js');
