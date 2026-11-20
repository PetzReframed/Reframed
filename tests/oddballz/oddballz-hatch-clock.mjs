// The reference uses the playpen clock even on ticks that change no canvas pixels.
(() => {
 const times=window.hatchUpdateTimes=[];
 const observer=new MutationObserver(records=>{
  for(const {target} of records){
   if(target.id!=='oddballz-playpen')continue;
   const update=Number(target.dataset.updates);
   if(update===times.length-1)continue;
   // Up to two fixed updates can share a single RAF timestamp.
   if(!Number.isInteger(update)||update<times.length||update>times.length+1||(!times.length&&update!==0)){
    throw Error('Missing Oddballz playpen clock update '+update+' after '+(times.length-1));
   }
   const time=performance.now();
   while(times.length<=update)times.push(time);
  }
 });
 observer.observe(document,{subtree:true,attributes:true,attributeFilter:['data-updates']});
})();
