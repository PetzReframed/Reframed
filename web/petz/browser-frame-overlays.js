// Keep the last placement for each control. A style tuple can target a child
// shared with another record, so retain styled records in publication order.
// Earlier bitmap promises still own their records, including their slide.
function supersedesPlacement(previous,current){
 return previous.element===current.element&&!previous.styles.length&&current.seq>=previous.seq;
}
export function carryBrowserFrameOverlays(previous,current){
 const before=previous?.length??0,after=current?.length??0;
 if(!before&&after<=1)return after?current:null;
 if(before===1&&after===1&&supersedesPlacement(previous[0],current[0]))return current;
 // Two distinct controls in the same order can use the incoming batch
 // directly when it replaces every older placement and no styles are pending.
 if(after===2&&current[0].element!==current[1].element){
  if(!before)return current;
  if(before===2&&supersedesPlacement(previous[0],current[0])&&supersedesPlacement(previous[1],current[1]))return current;
 }
 // A frame without new controls carries the Case and search placements at rest.
 if(!after&&before===2&&previous[0].element!==previous[1].element){
  const first=previous[0],second=previous[1];
  if(!(first.dx||first.dy||second.dx||second.dy))return previous;
  return [first.dx||first.dy?{...first,dx:0,dy:0}:first,second.dx||second.dy?{...second,dx:0,dy:0}:second];
 }
 if(before===1&&!after){
  const o=previous[0];return o.dx||o.dy?[{...o,dx:0,dy:0}]:previous;
 }
 const records=[],last=new Map();
 for(let i=0;i<before+after;i++){
  const prior=i<before,record=prior?previous[i]:current[i-before],index=last.get(record.element);
  if(index!==undefined){
   const earlier=records[index];
   if(record.seq<earlier.seq)continue;
   if(!earlier.styles.length)records[index]=null;
  }
  last.set(record.element,records.length);
  records.push(prior&&(record.dx||record.dy)?{...record,dx:0,dy:0}:record);
 }
 let n=0;for(const record of records)if(record)records[n++]=record;
 records.length=n;return records;
}
