// Scan x86 SetAdjValue virtual calls (call dword ptr [reg + 0x190]) in .toy and .clo .text sections.
// Extracts constant (push imm8 / push imm32) and random-range (base + rand() % mod) adjective slots
// with their operand byte offsets so retail Tinker edits can be verified against stock code digests
// and C++ SDK modules can report their configured item adjectives without executing module code.

function isRegisterSetupMove(code,at){
 if(at<2||code[at-2]!==0x8b)return false;
 const modrm=code[at-1];
 if(modrm>=0xc8&&modrm<=0xcf)return true;
 return modrm<=0x3f&&(modrm&7)!==4&&(modrm&7)!==5;
}

export function scanSetAdjectiveCalls(code){
 if(!(code instanceof Uint8Array)||code.length<10)return [];
 const view=new DataView(code.buffer,code.byteOffset,code.byteLength);
 const calls=[];
 for(let i=0;i+6<=code.length;i++){
  if(code[i]!==0xff)continue;
  const callModrm=code[i+1];
  if(callModrm<0x90||callModrm>0x97||callModrm===0x94)continue;
  if(code[i+2]!==0x90||code[i+3]!==0x01||code[i+4]!==0x00||code[i+5]!==0x00)continue;
  let p=i;
  while(isRegisterSetupMove(code,p))p-=2;
  let adj=null;
  if(p>=2&&code[p-2]===0x6a){
   adj=view.getInt8(p-1);
   p-=2;
  }else if(p>=5&&code[p-5]===0x68){
   adj=view.getInt32(p-4,true);
   p-=5;
  }else if(p>=1&&code[p-1]===0x51){
   for(let k=p-6;k>=Math.max(0,p-18);k--){
    if(code[k]===0xb9){adj=view.getInt32(k+1,true);p-=1;break;}
   }
  }
  if(adj===null)continue;
  while(isRegisterSetupMove(code,p))p-=2;
  if(p>=2&&code[p-2]===0x6a){
   calls.push({adj,kind:'imm8',value:view.getInt8(p-1),valueOffset:p-1});
  }else if(p>=5&&code[p-5]===0x68){
   calls.push({adj,kind:'imm32',value:view.getInt32(p-4,true),valueOffset:p-4});
  }else if(p>=1&&code[p-1]===0x52){
   let q=p-1,base=0,baseOffset=-1,baseWidth=0,matched=false;
   if(q>=3&&code[q-3]===0x83&&code[q-2]===0xc2){
    base=view.getInt8(q-1);baseOffset=q-1;baseWidth=1;q-=3;
   }else if(q>=6&&code[q-6]===0x81&&code[q-5]===0xc2){
    base=view.getInt32(q-4,true);baseOffset=q-4;baseWidth=4;q-=6;
   }
   while(isRegisterSetupMove(code,q))q-=2;
   if(q>=7&&code[q-7]===0xb9&&code[q-2]===0xf7&&code[q-1]===0xf9){
    calls.push({adj,kind:'rand',value:base,baseOffset,baseWidth,mod:view.getInt32(q-6,true),modOffset:q-6});
    matched=true;
   }
   if(!matched)calls.push({adj,kind:'reg',value:null});
  }else if(p>=1&&code[p-1]>=0x50&&code[p-1]<=0x57){
   calls.push({adj,kind:'reg',value:null});
  }
 }
 return calls;
}

export function primaryAdjectiveSlice(calls){
 let lastAdj2=-1;
 for(let i=0;i<calls.length;i++)if(calls[i].adj===2)lastAdj2=i;
 return lastAdj2>=0?calls.slice(lastAdj2):calls;
}
