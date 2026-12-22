// Display settings live beside the player's palette choices. They never add records to a classic pet or breed.
export const REFRAMED_HEX_DEFAULTS=Object.freeze({
 eyePairs:1,heads:1,tails:1,
 eyeX:0,eyeY:-110,eyeScale:100,
 headX:95,headY:0,headScale:100,
 tailX:35,tailY:0,tailScale:100,
 ballOpacity:100,addBallOpacity:100,
});

export function reframedHexRange(key){
 if(key==='heads'||key==='tails'||key==='eyePairs')return [1,4];
 if(key.endsWith('Scale'))return [25,200];
 if(key==='opacity'||key.endsWith('Opacity'))return [0,100];
 return [-200,200];
}

const record=value=>value&&typeof value==='object'&&!Array.isArray(value)&&
 (Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
const within=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
export function validReframedHex(value){
 if(!record(value))return false;
 for(const [key,number] of Object.entries(value)){
  if(key==='opacity'){
   if(!record(number))return false;
   for(const [index,percent] of Object.entries(number)){
    if(!/^(?:0|[1-9]\d{0,2})$/.test(index)||Number(index)>511||!within(percent,0,100))return false;
   }
  }else if(!Object.hasOwn(REFRAMED_HEX_DEFAULTS,key)||!within(number,...reframedHexRange(key)))return false;
 }
 return true;
}

// Explicit 100% on one ball can override a translucent group. A personal choice only replaces that index.
export function resolveReframedHex(shared,personal){
 if(!shared&&!personal)return;
 const opacity={...shared?.opacity,...personal?.opacity};
 const value={...REFRAMED_HEX_DEFAULTS,...shared,...personal,opacity};
 if(value.heads===1&&value.tails===1&&value.eyePairs===1&&value.ballOpacity===100&&
    value.addBallOpacity===100&&Object.values(opacity).every(percent=>percent===100))return;
 return value;
}
