export function observedSource(source){
 const replace=(a,b)=>{if(source.split(a).length!==2)throw Error('Music Box observer source drift: '+a);source=source.replace(a,b);};
 replace(' function* executePlanTask(descriptor,owner,plan){',` function* executePlanTask(descriptor,owner,plan){const probe=globalThis.__musicViewportProbe,row=probe?.begin(owner,plan);try{const value=yield* originalExecutePlanTask(descriptor,owner,plan,row);probe?.complete(row,owner,plan);return value;}catch(error){probe?.fault(row,error);throw error;}}
 function* originalExecutePlanTask(descriptor,owner,plan,observedRow){`);
 replace('    if(((right-left)|0)<30||((bottom-top)|0)<30){',`    globalThis.__musicViewportProbe?.geometry(observedRow,rect,screen,left,top,right,bottom);
    if(((right-left)|0)<30||((bottom-top)|0)<30){`);
 return source;
}
