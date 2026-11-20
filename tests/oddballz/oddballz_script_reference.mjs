// A second writing of the Oddballz script sprite for the tests, from Ghidra's decompilation of ODDBALLZ.WAD read again:
// 1068:2d9a (load), 1068:6fb0 (play), 1068:76a6 / 1068:7629 / 1068:7978 (push), 1068:2755 (table), 1068:68b4 / 1068:4ff4
// (transitions), 1068:4eaf / 1068:4e51 (levels), 1068:6cc2 (layered action), 1068:3c8d mode 2, 1068:4283, 1070:0052 (the
// interpreter), 1070:3d8c with 1068:85aa (sounds), 1088:04b4 / 1088:0473 / 1088:0548 (the stack). The object's fields
// are kept under the program's offsets (m[0x26c7] ...), a stack's under the XStack's (+0x8a read, +0x84 top, +0xa2
// words). Events are recorded in the same tuples as web/oddballz/script.js records them, so the two can be compared
// update by update.
const s=v=>(v<<16)>>16;
const COUNTS=[0,0,1,0,3,0,0,2,1,1,1,0,1,1,0,0,0,1,0,0,2,0,1,0,0,2,3,1,2,1,1,2,1,1,5,2,2,2,2,1,1,1,0,1,1,1,2,3,4,5,1,2,3,4,5,1,1,1,0,1,1,1,3,0,0];
const NAMES=['startPos','actionDone0','actionStart1','alignScripts0','alignBallToPtSetup3','alignBallToPtGo0','alignBallToPtStop0','alignFudgeBallToPtSetup2','cueCode1','debugCode1',
 'disableFudgeAim1','disableSwing0','enableFudgeAim1','enableSwing1','endLoop0','endLoopAlign0','glueScripts0','glueScriptsBall1','interruptionsDisable0','interruptionsEnable0',
 'lookAtLocation2','lookAtRandomPt0','lookAtSprite1','lookAtUser0','lookFoward0','playAction2','playLayeredAction3','playTransitionToAction1','rand2','resetFudger1','resumeFudging1',
 'sequence2','sequenceToEnd1','sequenceToStart1','setFudgeAimDefaults5','setFudgerDrift2','setFudgerRate2','setFudgerTarget2','setFudgerNow2','setHeadTrackAcuteness1',
 'setHeadTrackMode1','setReverseHeadTrack1','soundEmptyQueue0','soundLoop1','soundSetPan1','soundPlay1','soundPlay2','soundPlay3','soundPlay4','soundPlay5','soundQueue1',
 'soundQueue2','soundQueue3','soundQueue4','soundQueue5','soundSetDefltVocPitch1','soundSetPitch1','soundSetVolume1','soundStop0','startLoop1','stopFudging1','suspendFudging1',
 'targetSprite4','throwMe0','endPos'];
export const REFERENCE_VERB_COUNTS=COUNTS,REFERENCE_VERB_NAMES=NAMES;
const xstack=()=>({0x8a:0,0x84:0,0xa2:new Int16Array(5000),0x8c:[],0xa0:0,0x3a:0,0x3c:0});
// rand: a function answering the C library's rand(); body: as for stepOddballzScript (state, frameFlags, defaultGlue,
// ballCount, stage, alignedFrame, endOfUpdate).
export function referenceScriptSprite(rand,body){
 const m={0x2633:0,0x2635:new Int16Array(150),0x2671:new Int16Array(10),0x25ff:0,0x25e1:Array.from({length:6},xstack),0x2601:Array.from({length:5},xstack),
  0x2615:new Int16Array(5).fill(-1),0x261f:new Int16Array(5).fill(-1),0x2629:new Int16Array(5),0x26a3:0,0x268f:new Int16Array(16),0x26a5:new Int16Array(16),
  0x26c1:0,0x26c3:-12,0x26c5:-11,0x26c7:-12,0x26c9:-12,0x26cb:-1,0x268d:0,0x26b9:0,0x26bb:0,0x25fd:0,0x7e2d:0,0x7e31:0,0x26bd:null,actions:null,pool:null,
  0x26d7:4,0x26d9:4,0x26db:0,0x26dd:0,0x263d:0,0x263f:0,trace:[]};
 for(let i=0;i<150;i++)m[0x2635][i]=rand();
 const st=body.state,rec=a=>m.actions[a],cur=()=>m[0x25e1][m[0x25ff]],log=(...e)=>m.trace.push(e);
 const t2755=()=>{if(0x95<m[0x2633])m[0x2633]=0;return m[0x2635][m[0x2633]++];};
 const r04b4=k=>{k[0x8a]++;const lo=k[0xa2][k[0x8a]++],hi=k[0xa2][k[0x8a]++];const n=s(hi-lo+1);if(n<0)return s(rand()%s(-n)+hi);return s(rand()%(n<1?1:n)+lo);};
 const ARG=k=>k[0xa2][k[0x8a]]===0x754c?r04b4(k):k[0xa2][k[0x8a]++];
 const r0473=(k,n)=>{for(let i=0;i<n;i++){const v=k[0xa2][k[0x8a]++];if(v===0x754c)k[0x8a]+=2;}};
 const r0548=k=>{if(k[0x8a]!==0){for(let i=0;i<k[0x84]-k[0x8a];i++)k[0xa2][i]=k[0xa2][k[0x8a]+i];k[0x84]-=k[0x8a];k[0x8a]=0;}};
 const put=(k,v)=>{if(k[0x84]>=5000)throw Error('stack full');k[0xa2][k[0x84]++]=v;};
 function r76a6(words,p,count,k){
  r0548(k);
  const r7629=()=>{let v=words[p++];if(v===0x754c){const lo=words[p++];let n=s(words[p++]-lo+1);if(n<1)n=1;v=s(t2755()%n+lo);}return v;};
  let done=false;
  do{
   const v=words[p++];
   if(v===0x754f){const a=r7629(),b=r7629();if(a<=b){for(let x=a;x<=b;x++)put(k,x);}else for(let x=a;x>=b;x--)put(k,x);}
   else if(v===0x7550){let x=s(r7629()-1);for(;;){x=s(x+1);put(k,x);if(body.frameFlags(x)&2)break;}}
   else if(v===0x7551){let x=s(r7629()+1);for(;;){x=s(x-1);put(k,x);if(body.frameFlags(x)&1)break;}}
   else if(v===0x7570)done=true;
   else put(k,v);
   count=(count-1)&0xffff;
  }while(!done&&count!==0);
 }
 const r7978=(...list)=>r76a6(Int16Array.from(list),0,0,cur());
 function r4ff4(out,from,to){
  const S=m[0x26c1],T=(r,c)=>m[0x26bd][r*S+c];
  if(T(from,to)!==0){out[0]=T(from,to);return 1;}
  for(let i=0;i<S;i++){if(T(from,i)!==0){const e=T(i,to),x=T(from,i),y=T(i,to);if(e!==0&&rec(x).end===rec(y).start){out[0]=x;out[1]=y;return 1;}}}
  for(let i=0;i<S;i++)if(T(from,i)!==0)for(let j=0;j<S;j++){
   if(T(j,to)===0)continue;
   if(rec(T(from,i)).end!==rec(T(i,j)).start)continue;
   if(rec(T(i,j)).end!==rec(T(j,to)).start)continue;
   out[0]=T(from,i);out[1]=T(i,j);out[2]=T(j,to);return 1;
  }
  for(let i=0;i<S;i++)if(T(from,i)!==0)for(let j=0;j<S;j++)if(T(j,to)!==0)for(let a=0;a<S;a++){
   if(T(i,a)===0)continue;
   if(rec(T(from,i)).end===rec(T(i,a)).start&&rec(T(i,a)).end===rec(T(a,j)).start&&rec(T(a,j)).end===rec(T(j,to)).start){out[0]=T(from,i);out[1]=T(i,a);out[2]=T(a,j);out[3]=T(j,to);return 1;}
  }
  for(let i=0;i<S;i++)if(T(from,i)!==0)for(let j=0;j<S;j++)if(T(j,to)!==0)for(let a=0;a<S;a++)if(T(i,a)!==0)for(let c=0;c<S;c++){
   if(T(a,c)===0)continue;
   if(rec(T(from,i)).end===rec(T(i,a)).start&&rec(T(i,a)).end===rec(T(a,c)).start&&rec(T(a,c)).end===rec(T(c,j)).start&&rec(T(c,j)).end===rec(T(j,to)).start){
    out[0]=T(from,i);out[1]=T(i,a);out[2]=T(a,c);out[3]=T(c,j);out[4]=T(j,to);return 1;}
  }
  return 0;
 }
 function r68b4(target){
  if(m[0x26c7]===target||m[0x26bb]!==0||m[0x26c5]===target||m[0x26c7]===m[0x26c5])return 0;
  if(m[0x26c3]===target||m[0x26c7]===m[0x26c3]){m[0x26c7]=m[0x26c3];return 0;}
  const c=new Int16Array(5).fill(-1);
  if(!r4ff4(c,m[0x26c7],target))log('warning','no transition',m[0x26c7],target);
  for(let i=0;i<5;i++)if(c[i]>=0)r6fb0(c[i],-1);
  return 1;
 }
 function r6fb0(a,k){
  for(let i=9;i>0;i--)m[0x2671][i]=m[0x2671][i-1];m[0x2671][0]=a;
  if(k===-1)k=t2755();
  let p=rec(a).offset;for(let i=0;i<k%rec(a).count;i++)p+=m.pool[p];
  log('play',a,k%rec(a).count);
  r68b4(rec(a).start);
  m[0x26bb]=0;
  r7978(0x7532,a,0x7570);
  r76a6(m.pool,p+1,0,cur());
  r7978(0x7533,0x7531,0x7570);
  if(rec(a).end!==m[0x26c5])m[0x26c7]=rec(a).end;
 }
 function r4eaf(){const k=cur();k[0x3a]=m[0x26c7];k[0x3c]=m[0x26cb];m[0x25ff]++;if(m[0x25ff]>5)throw Error('levels');const n=cur();n[0x8a]=0;n[0x84]=0;m[0x26c7]=m[0x26c9];}
 function r4e51(){m[0x25ff]--;const k=cur();m[0x26c7]=k[0x3a];m[0x26cb]=k[0x3c];}
 function r6cc2(a,k,n,layer){
  if(n===0)return;
  m[0x2629][layer]=n;m[0x261f][layer]=a;
  if(k===-1)k=t2755();
  let p=rec(a).offset;for(let i=0;i<k%rec(a).count;i++)p+=m.pool[p];
  log('layer play',layer,a,k%rec(a).count,n);
  const L=m[0x2601][layer];
  r76a6(m.pool,p+1,0,L);
  L[0xa0]++;L[0x8c][L[0xa0]]=L[0x8a];
  let c,last=0;
  for(c=L[0x84];c!==0;c=c-COUNTS[last]-1){
   m[0x2615][layer]=ARG(L);
   if(m[0x2615][layer]<30000)break;
   last=m[0x2615][layer]-30000;r0473(L,COUNTS[last]);
  }
  if(L[0x8a]>L[0x84])log('error','layer look-ahead past its words',layer);
  L[0x8a]=L[0x8c][L[0xa0]];L[0xa0]--;
  if(c===0)m[0x2615][layer]=0;
 }
 function r3c62(){m[0x26d7]=m[0x26d9];st[0x2f]=1;st[0x20]=0;}
 function r3c8d2(){
  m[0x26a3]=0;
  if(m[0x26cb]>=0)throw Error('mode 2 with an action');
  m[0x26c7]=m[0x26c9];m[0x26a3]=0;m[0x26bb]=0;m[0x25ff]=0;const k=cur();k[0x8a]=0;k[0x84]=0;m[0x263d]=0;m[0x263f]=0;
  let g=body.defaultGlue;if(g<0||body.ballCount<=g)g=body.defaultGlue;
  r7978(0x753a,0,0x7541,g,0x7570);
 }
 function r4283(){m[0x26a3]=0;m[0x26bb]=0;m[0x25ff]=0;const k=cur();k[0x8a]=0;k[0x84]=0;r3c62();m[0x263d]=0;m[0x263f]=0;m[0x26b9]=1;}
 // 1070:3d8c.
 function r3d8c(v,k){
  const n=NAMES[v-30000];
  switch(v){
   case 0x756a:rand(); //1018:1f02 writes the shared epoch even without playback.
   case 0x755a:log('sound',n);return 1;
   case 0x755b:case 0x755c:case 0x7567:case 0x7568:case 0x7569:log('sound',n,ARG(k));return 1;
  }
  if(v>=0x755d&&v<=0x7566){
   const reads=v<=0x7561?v-0x755d+1:v-0x7562+1,kept=[];
   for(let i=0;i<reads;i++){const x=ARG(k);if(-1<x)kept.push(x);}
   if(kept.length){const pick=kept[rand()%kept.length];if(!(v<0x755d||0x7561<v))rand();log('sound',n,pick);}else log('sound',n,-1);
   return 1;
  }
  return 0;
 }
 const api={m,
  load(lib){
   m[0x2633]=rand()%150;m.actions=lib.actions;m.pool=lib.pool;m[0x26c1]=lib.states;m[0x26c3]=lib.start;m[0x26c5]=lib.any;
   for(let a=0;a<m.actions.length;a++){
    if(rec(a).start!==m[0x26c5]&&rec(a).end!==m[0x26c5])continue;
    for(let k=0;k<rec(a).count;k++){
     r3c8d2();m[0x26bb]=1;r6fb0(a,k);
     const K=cur();
     do{
      const v=ARG(K);
      if(v<30000){const x=m[0x26c1]<0x86?0:0x84;rec(a).end=x;rec(a).start=x;log('error','Bad AUTO frame',a,k);break;}
      for(let i=0;i<COUNTS[v-30000];i++){if(K[0xa2][K[0x8a]]===0x754c)r04b4(K);else K[0x8a]++;}
     }while(K[0x84]!==K[0x8a]);
    }
   }
   const S=m[0x26c1];m[0x26bd]=new Int16Array(S*S);
   for(let a=0;a<m.actions.length;a++){const r=rec(a);if(r.start!==r.end&&r.transition!==0&&m[0x26bd][r.start*S+r.end]===0)m[0x26bd][r.start*S+r.end]=a;}
   r3c8d2();m[0x26c7]=m[0x26c3];m[0x26c9]=m[0x26c3];m[0x26cb]=-1;m[0x26db]=0;r4283();
  },
  play:(a,k)=>r6fb0(a,k),
  // 1070:0052.
  step(){
   let glue=-1,ans=0,user=0,go=0,thr=0;
   m[0x7e2d]=0;m[0x7e31]=0;
   for(;;){
    if(cur()[0x84]===cur()[0x8a]){if(m[0x25ff]!==0){r4e51();continue;}break;}
    const K=cur(),v=ARG(K);
    if(v<30000){
     if(m[0x25fd]===0){st[0]=v;log('frame',v);break;}
     m[0x25fd]=0;body.alignedFrame(v,user===1);log('aligned frame',v);continue;
    }
    switch(v-30000){
     case 0:case 64:break;
     case 1:if(-1<m[0x26cb]&&rec(m[0x26cb]).end!==m[0x26c5])m[0x26c9]=rec(m[0x26cb]).end;m[0x26b9]=1;log('action done',m[0x26cb]);m[0x26cb]=-1;break;
     case 2:m[0x26cb]=ARG(K);m[0x268d]=0;m[0x26b9]=rec(m[0x26cb]).glue!==body.ballCount+1?1:0;if(rec(m[0x26cb]).start!==m[0x26c5])m[0x26c9]=rec(m[0x26cb]).start;log('action start',m[0x26cb]);break;
     case 3:m[0x25fd]=1;break;
     case 4:{const b=ARG(K),x=ARG(K),y=ARG(K);go=0;m[0x263f]=1;log('verb',NAMES[4],b,x,y);break;}
     case 5:if(m[0x263f]!==0){go=1;m[0x263f]=0;}log('verb',NAMES[5]);break;
     case 6:break;
     case 8:{const c=ARG(K);m[0x7e2d]=(m[0x7e2d]|(1<<(c&31)))>>>0;log('cue',c);break;}
     case 9:log('debug',ARG(K));break;
     case 11:break;
     case 14:case 15:
      if(m[0x26a3]!==0){
       if(m[0x268f][m[0x26a3]]!==999)m[0x268f][m[0x26a3]]--;
       if(m[0x268f][m[0x26a3]]<1)m[0x26a3]--;else{K[0x8a]=m[0x26a5][m[0x26a3]];if(v===0x753f)glue=body.defaultGlue;}
      }
      break;
     case 16:glue=body.defaultGlue;break;
     case 17:{const b=ARG(K);glue=b<0?body.defaultGlue:b===body.ballCount?body.defaultGlue:b;break;}
     case 21:{r3c62();const x=rand()%body.stage.width,y=rand()%body.stage.height;log('verb',NAMES[21],x,y);break;}
     case 23:user=1;r3c62();st[0x2f]=2;st[0x20]=0;log('verb',NAMES[23]);break;
     case 24:r3c62();log('verb',NAMES[24]);break;
     case 25:{const a=ARG(K),n=ARG(K);log('verb',NAMES[25],a,n);if(n!==0){r4eaf();for(let i=n;0<i;i--)r6fb0(a,-1);r68b4(m[0x26c7]);}break;}
     case 26:{const a=ARG(K),n=ARG(K),l=ARG(K);log('verb',NAMES[26],a,n,l);r6cc2(a,-1,n,l);break;}
     case 27:{const a=ARG(K);log('verb',NAMES[27],a);r4eaf();r68b4(rec(a).start);break;}
     case 39:m[0x26d7]=ARG(K);if(m[0x26d7]<1)m[0x26d7]=m[0x26d9];break;
     case 40:m[0x26db]=ARG(K);break;
     case 41:m[0x26dd]=ARG(K);break;
     case 59:{
      const n=ARG(K);
      if(n===0){
       let d=0;
       do{const x=ARG(K);if((x===0x753e||x===0x753f)&&d--===0)break;if(x===0x756b)d++;if(29999<x)r0473(K,COUNTS[x-30000]);}while(K[0x84]!==K[0x8a]);
      }else{m[0x26a3]++;m[0x268f][m[0x26a3]]=n;m[0x26a5][m[0x26a3]]=K[0x8a];if(9<m[0x26a3])log('error','loop nesting overflow');}
      break;
     }
     case 62:{const a=ARG(K),x=ARG(K),y=ARG(K),z=ARG(K);log('verb',NAMES[62],a,x,y,z);break;}
     case 63:thr=1;log('verb',NAMES[63]);break;
     case 7:case 10:case 12:case 13:case 20:case 22:case 29:case 30:case 34:case 35:case 36:case 37:case 38:case 60:case 61:{
      if(v===0x7544||v===0x7546)r3c62();
      const vals=[];for(let i=0;i<COUNTS[v-30000];i++)vals.push(ARG(K));
      if(v===0x7537)m[0x263f]=1;
      log('verb',NAMES[v-30000],...vals);break;
     }
     default:if(!r3d8c(v,K))log('warning','verb not recognized',v);
    }
   }
   m[0x268d]++;
   if(cur()[0x84]===cur()[0x8a]){m[0x26c7]=m[0x26c9];ans|=1;}
   for(let i=0;i<5;i++){
    if(m[0x2615][i]<0)continue;
    const L=m[0x2601][i];let framed=false;
    if(L[0x84]!==L[0x8a]){
     do{
      const x=ARG(L);
      if(x<30000){st[0x41+i]=m[0x2615][i];st[0x46+i]=x;log('layer frame',i,x);framed=true;break;}
      if(x===0x7538){const c=ARG(L);m[0x7e31]=(m[0x7e31]|(1<<(c&31)))>>>0;log('layer cue',i,c);}
      else if(!r3d8c(x,L))r0473(L,COUNTS[x-30000]);
     }while(L[0x84]!==L[0x8a]);
    }
    if(framed)continue;
    m[0x2629][i]--;
    if(m[0x2629][i]<=0){st[0x46+i]=-1;st[0x41+i]=-1;m[0x2615][i]=-1;m[0x261f][i]=-1;log('layer off',i);}
    else{if(m[0x2629][i]===0x3e6)m[0x2629][i]++;r6cc2(m[0x261f][i],-1,m[0x2629][i],i);}
   }
   body.endOfUpdate(glue,{lookUser:user===1,alignGo:go===1,throwMe:thr===1});
   if(ans&1){r7978(0x7533,0x7570);log('done');}
   return ans;
  }};
 return api;
}
