// Shared system cursor resources used by the original arrow/wait calls. CSS
// renders these through the browser's system cursor implementation. The owner
// retains shared identities; callers do not allocate/destroy system cursors.
export function createBrowserCursorPlatform(element){
 const fail=detail=>{throw Error(`Browser cursor adapter requires ${detail}.`);};
 if(!element?.style)fail('game container style');
 const resources=new Map([[32512,Object.freeze({id:32512,css:'default'})],[32514,Object.freeze({id:32514,css:'wait'})]]);
 let current=null;
 function loadCursorA(instance,id){if(instance!==null&&instance!==0)fail('NULL instance for system cursors');if(!resources.has(id))fail(`implemented system cursor ${id}`);return resources.get(id);}
 function setCursor(cursor){if(cursor!==null&&cursor!==0&&resources.get(cursor?.id)!==cursor)fail('shared system cursor or NULL');const previous=current;current=cursor===0?null:cursor;element.style.cursor=current?.css??'none';return previous;}
 return{hostServices:{loadCursorA,setCursor}};
}
