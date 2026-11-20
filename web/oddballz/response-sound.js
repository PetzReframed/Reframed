//1110:2640 (+564): persistent Cat983b header, native choice helpers and1580.
//FilenameFlag represents the first inline filename byte; clearing it leaves
//the historical tail unused. Do not manufacture a complete272-byte queue copy.
const s16=value=>value<<16>>16;
const POSITIVE=new Set([0,2,4,6,8,11,12,13,14,15,16,17,18,71,73,75,77,79,81,83,85]);
const UP=[128,127,55,82],DOWN=[116,116,81,88],SHAPE=[95,96,97];
const ORDINARY=[9,8,19,7,83],OTHER=[84,85,86,89,87];
function draw(context){
 const value=context.random.next();
 if(!Number.isInteger(value))throw Error('Response sound requires a synchronous integer RNG.');
 return s16(value);
}
function choose(context,values){
 const remainder=draw(context)%values.length;
 //1090:1f9a/1fd1/2013 retain the first argument for negative remainders.
 return values[remainder<0?0:remainder];
}
export function prepareOddballzCatSoundRequest(cat){
 const request=cat.responseSoundRequest;
 if(!request)throw Error('Response sound requires the persistent Cat request.');
 //Each native store reloads23a9. Preserve replacements made during prior
 //writes; do not capture one defaults object for the whole operation.
 request.loop=s16(cat.sound.requestDefaults.field3a);
 request.pan=cat.sound.requestDefaults.field3c|0;
 request.pitch=cat.sound.requestDefaults.field40|0;
 request.volume=cat.sound.requestDefaults.field44|0;
 request.filenameFlag=0;
 return request;
}

// Cat +5d4 (10f8:0981) dispatches by the active transformation ID.
const transformSounds=[137,93,54,6,6,100,100,100,101,101,52,90,90,115,115,91,
 91,101,15,15,16,10,91,91,91,23,23,17,17];
export function playOddballzTransformedSound(cat,world){
 const request=prepareOddballzCatSoundRequest(cat),transform=s16(cat.field920d);
 if(transform>=0x240d&&transform<=0x2420)request.id=295+transform-0x240d;
 else if(transform===0x2421||transform===0x2422)request.id=18;
 else request.id=transformSounds[transform-0x23f0]??91;
 return cat.sound.admit(request,world.shell);
}
export function playOddballzResponseSound(cat,response,context){
 const request=prepareOddballzCatSoundRequest(cat);
 const id=s16(response);
 if(id>=26&&id<=61)request.id=choose(context,SHAPE);
 else if(id>=0&&id<=86&&(id<62||id>69))request.id=choose(context,POSITIVE.has(id)?UP:DOWN);
 else request.id=choose(context,draw(context)%101<50?ORDINARY:OTHER);
 //0338 returns the live shell pointer, not a clock. The sound pointer is
 //reloaded after that lookup;1580 itself captures GETTICKCOUNT first.
 const shell=context.readShell();
 if(shell?.then)throw Error('Response sound requires synchronous shell access.');
 return cat.sound.admit(request,shell);
}
