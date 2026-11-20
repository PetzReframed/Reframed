//1120:0063/1138 and its inherited1098:03db selector. This owns the mutable
//native tables, selection history and1e33/1faa pending-pattern operations,
//The Cat owns the event consumer and passes its current packet to reinforcement.
const s16=value=>value<<16>>16;
const special179=[0,1,2,3,4,5,6,7,8,9,10,11,96,174,176,178];
const special180=[0,1,2,3,4,5,6,7,8,9,174,176,178];

// 1120:02ab restores the learned file only when all three tables fit.
export function completeOddballzLearnedBrain(saved,model){
 return ['events','responses','groups'].every(key=>saved?.[key] instanceof Uint8Array&&
  saved[key].length===model[key]?.length);
}

// 1120:0776 seeds from 0063, skips the two introductory lines in each
// section and reads signed %4d fields until the first -1 in each section.
// Events and responses carry row numbers. Groups occupy consecutive rows.
export function readOddballzSpeciesBrain(bytes,defaults){
 const lines=new TextDecoder('windows-1252').decode(bytes).split(/\r\n|\n|\r/);
 const tables={};let line=0;
 for(const [name,count,width,indexed] of [['events',198,10,true],['responses',179,2,true],['groups',25,12,false]]){
  const table=new Uint8Array(defaults[name]);
  if(table.length!==count*width*2)throw Error('Incomplete common Brain '+name+' table.');
  tables[name]=table;
  const view=new DataView(table.buffer);let sequential=0;
  line+=2;
  for(;;){
   if(line>=lines.length)return null;
   let rest=lines[line++];
   const readWord=()=>{
    const match=/^\s*([+-]\d{1,3}|\d{1,4})/.exec(rest);
    if(!match)return null;
    rest=rest.slice(match[0].length);return Number(match[1]);
   };
   const first=readWord();
   if(first===-1)break;
   const row=indexed?first:sequential++;
   if(first===null||row<0||row>=count)return null;
   for(let col=0;col<width;col++){
    const word=!indexed&&col===0?first:readWord();
    if(word===null)return null;
    view.setInt16((row*width+col)*2,word,true);
   }
  }
  line++; // blank following the sentinel, before the next heading
 }
 return tables;
}

export function createOddballzBrain(defaults,random){
 const initial={};
 for(const [name,length]of [['events',3960],['responses',716],['groups',600]]){
  const bytes=defaults?.[name];
  if(!(bytes instanceof Uint8Array)||bytes.length!==length)throw Error(`Brain requires complete ${name} bytes.`);
  initial[name]=new Uint8Array(bytes);
 }
 if(typeof random?.next!=='function')throw Error('Brain requires its live random source.');
 const events=new Uint8Array(3960),responses=new Uint8Array(716),groups=new Uint8Array(600);
 const eventWords=new DataView(events.buffer),responseWords=new DataView(responses.buffer),groupWords=new DataView(groups.buffer);
 const fields=new Int16Array([-1,-1,0x3fff,0x3fff,0x7ff,0]);
 const history=Array.from({length:4},()=>new Array(7)),recent=Array.from({length:5},()=>new Array(2)),pending=new Array(7);
 const q={
  events,responses,groups,history,recent,entries:null,
  get lastSelected(){return fields[0];},set lastSelected(value){fields[0]=value;},
  get forced(){return fields[1];},set forced(value){fields[1]=value;},
  get attenuation(){return fields[2];},set attenuation(value){fields[2]=value;},
  get recovery(){return fields[3];},set recovery(value){fields[3]=value;},
  get threshold(){return fields[4];},set threshold(value){fields[4]=value;},
  get pendingCount(){return fields[5];},set pendingCount(value){fields[5]=value;},
  reset(){
   q.pendingCount=0;
   events.set(initial.events);responses.set(initial.responses);groups.set(initial.groups);
   //0063 writes only these two words in each14-byte history record. The
   //remaining words retain their prior values, or are unknown on construction.
   for(const record of history){record[1]=-1;record[2]=-1;}
   for(const pair of recent){pair[0]=-1;pair[1]=-1;}
   //029d frees/reallocates the302 entries and initializes IDs, not strengths.
   q.entries=Array.from({length:302},()=>({id:-1}));
  },
  recordEvent(event,detail){
   for(let i=4;i>0;i--){recent[i][0]=recent[i-1][0];recent[i][1]=recent[i-1][1];}
   recent[0][0]=s16(event);recent[0][1]=s16(detail);
   for(let row=0;row<25;row++){
    const offset=row*24;
    for(let i=0;i<5;i++){
     if(groupWords.getInt16(offset+4+i*4,true)!==s16(recent[i][0])
      ||groupWords.getInt16(offset+6+i*4,true)!==s16(recent[i][1]))break;
     const next=offset+4+(i+1)*4;
     //The fifth next-event read is the following row's response. After the
     //last row it is history[0].word0, which0063 does not initialize.
     const sentinel=next===600?history[0][0]:groupWords.getInt16(next,true);
     if(sentinel===undefined)throw Error('Unsupported unwritten brain history sentinel.');
     if(s16(sentinel)!==-1)continue;
     q.pendingCount=1;pending[0]=0;pending[1]=-2;pending[5]=100;
     pending[2]=groupWords.getInt16(offset,true);pending[3]=groupWords.getInt16(offset+2,true);
     pending[4]=pending[2]>=179?-1:pending[2]===-1?eventWords.getInt16(3958,true):responseWords.getInt16(pending[2]*4+2,true);
     return 1;
    }
   }
   return 0;
  },
  takePending(){
   if(q.pendingCount!==0){q.pendingCount=0;return pending.slice();}
   const result=new Array(7);result[0]=0;
   for(let i=1;i<6;i++)result[i]=-1;
   return result;
  },
  // 1120:1615 and 2047/206b/208f. Each matching slot receives the
  // model's learning rate. The signed WORD wraps before the ceiling check.
  reinforceResponse(packet,learningRate){
   const event=packet[1],response=packet[2];
   if(!Number.isInteger(event)||event<0||event>=198)throw Error('Unsupported reinforcement event index.');
   if(!Number.isInteger(response)||!Number.isInteger(learningRate))throw Error('Reinforcement requires a response ID and learning rate.');
   for(const offset of [2,8,14]){
    const at=event*20+offset;
    if(eventWords.getInt16(at,true)===s16(response)){
     const weight=s16(eventWords.getInt16(at+2,true)+s16(learningRate));
     eventWords.setInt16(at+2,Math.min(weight,100),true);
    }
   }
  },
  // 1120:19e5 and 20b3/2105/2157. A depleted slot receives its new
  // weight before drawing a replacement from the active Cat's trick range.
  weakenResponse(packet,learningRate,trickCount){
   const event=packet[1],response=packet[2];
   if(!Number.isInteger(event)||event<0||event>=198)throw Error('Unsupported reinforcement event index.');
   if(!Number.isInteger(response)||!Number.isInteger(learningRate))throw Error('Reinforcement requires a response ID and learning rate.');
   const grub=event===25||event===30||event===35,rate=s16(learningRate);
   for(const offset of [2,8,14]){
    const at=event*20+offset;
    if(eventWords.getInt16(at,true)!==s16(response))continue;
    const weight=eventWords.getInt16(at+2,true);
    if(!grub&&weight<=5)continue;
    const decrement=grub?rate:Math.min(rate,weight-6),remaining=s16(weight-decrement);
    eventWords.setInt16(at+2,remaining,true);
    if(remaining<=0){
     eventWords.setInt16(at+2,decrement*2,true);
     const draw=next(),count=s16(trickCount);
     if(!Number.isInteger(trickCount)||count===0)throw Error('Response replacement requires a nonzero Cat trick count.');
     eventWords.setInt16(at,252+draw%count,true);
    }
   }
  },
  // 1120:1d5a. Each of these three Grub event rows contains three
  // response/weight pairs. A tie leaves the earlier response selected.
  selectHatchResponse(){
   let strongest=69,response=-1;
   for(const event of [25,30,35]){
    for(const offset of [2,8,14]){
     const at=event*20+offset,weight=eventWords.getInt16(at+2,true);
     if(weight>strongest){strongest=weight;response=eventWords.getInt16(at,true);}
    }
   }
   return response;
  },
  choose(pairs){
   const plan=[];let weighted=0,base=0;
   for(const pair of pairs){
    const id=s16(pair[0]);if(id<0)break;
    if(q.forced===id){q.forced=-1;q.lastSelected=id;return id;}
    const slot=register(id),weight=s16(pair[1]);
    if(plan.length===350)throw Error('Unsupported native selector pair capacity.');
    plan.push([slot,weight]);
    const strength=eligibleStrength(slot);
    weighted=(weighted+Math.imul(weight,strength))|0;base=(base+weight)|0;
   }
   if(weighted<=0&&base<=0)return -1;
   //Both calls are live and ordered. A failure of the second call leaves
   //registration intact and performs no selection/attenuation.
   const first=next(),draw=((Math.imul(first,0x7fff)+next())|0)%(weighted>0?weighted:base);
   let cumulative=0;
   for(const [slot,weight]of plan){
    cumulative=(cumulative+(weighted>0?Math.imul(weight,eligibleStrength(slot)):weight))|0;
    if(draw<cumulative){q.lastSelected=q.entries[slot].id;break;}
   }
   for(const [slot]of plan){
    const entry=q.entries[slot],strength=s16(entry.strength);
    if(s16(entry.id)===q.lastSelected){
     const amount=q.attenuation;entry.strength=strength>amount?s16(strength-amount):0;
    }else{
     const amount=q.recovery;entry.strength=strength>s16(0x7fff-amount)?0x7fff:s16(strength+amount);
    }
   }
   return q.lastSelected;
  },
  chooseEvent(index){
   const event=s16(index);
   if(!Number.isInteger(index)||event<0||event>=198)throw Error('Unsupported brain event index.');
   const offset=event*20,word=at=>eventWords.getInt16(offset+at,true);
   //The native function initializes six words of a14-byte stack record. Do
   //not invent zero bytes for its unwritten final word or serialize it as such.
   const result=new Array(7);
   result[0]=0;result[1]=event;result[2]=-1;result[3]=-1;result[4]=-1;result[5]=-1;
   result[2]=q.choose([[word(2),word(4)],[word(8),word(10)],[word(14),word(16)]]);
   if(result[2]>=0){
    for(let i=3;i>0;i--)for(let j=0;j<7;j++)history[i][j]=history[i-1][j];
    for(let j=0;j<7;j++)history[0][j]=result[j];
    result[5]=word(0);
    if(result[2]===179||result[2]===180){
     const ids=result[2]===179?special179:special180;
     result[2]=q.choose(ids.map(id=>[id,responseWords.getInt16(id*4,true)]));
    }
    if(result[2]<179){
     for(const at of [2,8,14])if(word(at)===result[2])result[3]=word(at+4);
     //A failed special choice is-1. Native fcc+(-1)*4 aliases the last
     //event-row WORD atfc8; it is still inside this same table owner.
     result[4]=result[2]===-1?eventWords.getInt16(3958,true):responseWords.getInt16(result[2]*4+2,true);
    }
   }
   return result;
  }
 };
 function next(){
  const value=random.next();
  if(!Number.isInteger(value))throw Error('Brain random must return a synchronous integer.');
  return s16(value);
 }
 function register(id){
  let slot=0;
  while(slot<302&&s16(q.entries[slot].id)>=0){if(s16(q.entries[slot].id)===id)return slot;slot++;}
  if(slot===302)throw Error('Unsupported native selector entry capacity.');
  q.entries[slot].id=id;q.entries[slot].strength=0x7fff;return slot;
 }
 function eligibleStrength(slot){
  const strength=s16(q.entries[slot].strength);return strength<q.threshold?0:strength;
 }
 q.reset();return q;
}
