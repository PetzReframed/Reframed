export function observedSource(source){
 const replace=(a,b)=>{if(source.split(a).length!==2)throw Error('Pig rooting source drift: '+a);source=source.replace(a,b);};
 source=`function pigObserve(method,...args){const p=globalThis.__pigRootProbe;if(!p)return;try{return p[method](...args);}catch(error){try{p.error=String(error);}catch{}}}\n`+source;
 replace(' function* executePlanTask(descriptor,input,plan){',` function* executePlanTask(descriptor,input,plan){const row=pigObserve('begin',descriptor,input,plan);try{const value=yield* originalExecutePlanTask(descriptor,input,plan,row);pigObserve('complete',row);return value;}catch(error){pigObserve('fault',row,error);throw error;}finally{pigObserve('end',row);}}
 function* originalExecutePlanTask(descriptor,input,plan,observedRow){`);
 replace(' function rootingPoint(a,point){',' function rootingPoint(a,point,observedRow){');
 replace('inside=()=>{const [l,t,r,b]=bounds();return point.field0>=l&&point.field0<r&&point.field4>=t&&point.field4<b;};',`inside=()=>{const [l,t,r,b]=bounds();const result=point.field0>=l&&point.field0<r&&point.field4>=t&&point.field4<b;pigObserve('point',observedRow,point,l,t,r,b,result);return result;};`);
 replace('if(!rootingPoint(a,point)){','if(!rootingPoint(a,point,observedRow)){');
 replace('s.field3d68=0x40;yield* ownerTask(a,0x6b4,plan.field70,plan.field74);break;',`s.field3d68=0x40;yield* ownerTask(a,0x6b4,plan.field70,plan.field74);pigObserve('movement',observedRow,plan.field70,plan.field74);break;`);
 return source;
}

export function observedQueueSource(source,kind){const anchor=kind==='insert'?'  function* insertTask(gm, input) {':'  function deleteGoal(gm, index, print, dispatch) {';if(source.split(anchor).length!==2)throw Error('Pig queue source drift');return source.replace(anchor,anchor+"\n    try{globalThis.__pigRootProbe?.queue(gm);}catch(error){try{globalThis.__pigRootProbe.error=String(error);}catch{}} ");}
