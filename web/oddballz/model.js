//10c0:34f4/380d combines the valid primary/Little one models by age;1408
//then reconstructs the active model from that saved result as both inputs.
//Only the parsed fields and both-valid paths are represented here. Invalid
//parent copy/reset, external resources and public age lifecycle are separate.
import{ODDBALLZ_KEY_BALLS,ODDBALLZ_SCHEDULE_FIELDS}from './lnz.js';
const s16=value=>(value<<16)>>16;
const pair=(into,from)=>{into[0]=s16(from[0]);into[1]=s16(from[1]);};
function rows(into,from){
 into.length=from.length;
 for(let i=0;i<from.length;i++)into[i]=from[i]===null?null:{...from[i]};
}
//MOVSX WORD operands, IMUL LONG, signed IDIV100, then ADD/store AX.
const blend=(first,second,weight)=>s16(s16(first)+Math.trunc(Math.imul(s16(second)-s16(first),weight)/100));
//5319 overwrites duplicate input keys, then emits the union in ball order.
//A nonzero input pair can produce an output0 row; do not drop that row.
function moves(source,other,weight){
 const values=new Int16Array(350),later=new Int16Array(350);
 for(const [input,into]of [[source,values],[other,later]]){
  if(input.length>128)throw Error('Unsupported native move row capacity.');
  for(const row of input){const ball=s16(row.ball);if(ball<0||ball>=350)throw Error(`Unsupported native move ball ${ball}.`);into[ball]=row.amount;}
 }
 const out=[];for(let ball=0;ball<350;ball++)if(values[ball]!==0||later[ball]!==0)out.push({ball,amount:blend(values[ball],later[ball],weight)});
 return out;
}
//5485 captures pointers/counts before its diagnostic. Equal-count mismatched
//keys leave native raw rows unwritten; that non-retail storage case is strict.
function projects(into,first,second,weight,onMismatch){
 const a=first.length,b=second.length;
 if(a===b){
  for(let i=0;i<a;i++)if(s16(first[i].anchor)!==s16(second[i].anchor)||s16(first[i].ball)!==s16(second[i].ball))throw Error('Mismatched Project keys require unported raw row storage.');
  into.length=a;for(let i=0;i<a;i++)into[i]={anchor:s16(first[i].anchor),ball:s16(first[i].ball),percent:blend(first[i].percent,second[i].percent,weight)};
  return;
 }
 //1090:15f2 does nothing with both diagnostics flags disabled (the default).
 //QP's unequal nonempty lists still take the primary-to100 fallback afterward.
 if(a&&b&&onMismatch)onMismatch();
 const source=a?first:second,count=a||b;into.length=count;
 for(let i=0;i<count;i++){const row=source[i];into[i]={anchor:s16(row.anchor),ball:s16(row.ball),percent:a?blend(row.percent,100,weight):blend(100,row.percent,weight)};}
}
function reconstruct(destination,parent,little,weight,random,onMismatch){
 //4ac3 copies1166..7892 first. Retain the destination model and its inline
 //array containers, never borrowing the loaded parent's mutable storage.
 for(const key of ['colours','coloursBackup','speckleMap','outlines','speckles','outlineTypes','areas','textures','omitted','drawOmitted','dontLayer','lineLists'])destination[key].set(parent[key]);
 for(let i=0;i<destination.limbs.length;i++)destination.limbs[i].set(parent.limbs[i]);
 for(const key of ['linesBefore','circleMode','lineMode','zShadeSlope','extraSounds','pupilColour','eyelidColour','glueBall','vocalType','swatType','singType','learningRate','numTricks','grubLove','favoriteToy','favoriteFlavor','poisonFlavor','clumsiness','jumpToCeiling'])destination[key]=s16(parent[key]);
 //2549 belongs to the bulk copy; undefined retains an unparsed raw owner.
 destination.eyelidColourBackup=parent.eyelidColourBackup;
 for(const key of ODDBALLZ_KEY_BALLS)destination.keyBalls[key]=s16(parent.keyBalls[key]);
 for(const key of ODDBALLZ_SCHEDULE_FIELDS)destination[key].set(parent[key]);
 destination.farminatorSwitches.set(parent.farminatorSwitches);
 pair(destination.eyes,parent.eyes);pair(destination.irises,parent.irises);pair(destination.locomoteTypes,parent.locomoteTypes);
 pair(destination.alignToFoodOffset,parent.alignToFoodOffset);
 for(const key of ['ball','model'])pair(destination.scaleBounds[key],parent.scaleBounds[key]);
 for(const key of ['rotation','tilt'])pair(destination.headLimits[key],parent.headLimits[key]);
 for(let i=0;i<50;i++){destination.textureList[i].name=parent.textureList[i].name;destination.textureList[i].flag=s16(parent.textureList[i].flag);}
 rows(destination.whiskers,parent.whiskers);destination.sounds=parent.sounds;destination.littleOne=parent.littleOne;
 destination.breedName=parent.breedName;destination.oddLoveBreedName=parent.oddLoveBreedName;
 //The line count +256d is inside the bulk region, but its row storage +7c7c
 //is copied later, after the factor rows.
 destination.linez.length=parent.linez.length;
 //The random branch chooses +230d ([Sounds]), not Texture List. Even when
 //both parent pointers are identical, it draws once and then rereads Sounds.
 const choice=s16(random.next())%21;destination.sounds=(weight+10-choice<50?parent:little).sounds;
 for(let i=0;i<100;i++)for(let j=0;j<5;j++)destination.defaultFactors[i][j]=j===3?s16(parent.defaultFactors[i][j]):blend(parent.defaultFactors[i][j],little.defaultFactors[i][j],weight);
 rows(destination.linez,parent.linez);
 for(let i=0;i<350;i++)for(const key of ['sizeDiffs','fuzz','extraFuzz'])destination[key][i]=blend(parent[key][i],little[key][i],weight);
 const into=destination.shape,from=parent.shape,small=little.shape;
 into.legs[0]=blend(from.legs[0],small.legs[0],weight);into.legs[1]=blend(from.legs[1],small.legs[1],weight);
 into.body=blend(from.body,small.body,weight);into.face=blend(from.face,small.face,weight);
 into.head[0]=blend(from.head[0],small.head[0],weight);into.head[1]=blend(from.head[1],small.head[1],weight);
 into.ears=blend(from.ears,small.ears,weight);
 into.feet[0]=blend(from.feet[0],small.feet[0],weight);into.feet[1]=blend(from.feet[1],small.feet[1],weight);
 for(const key of ['moveUp','moveForward','moveSideways']){
  const canonical=moves(from[key],small[key],weight);
  //5319:53b1 ALWAYS zeros +9d5e (Move Up count), even when processing a
  //different list.4ac3 stores the returned count at512d/5175/51bd in turn;
  //the latter calls therefore leave final Move Up count0. Preserve it.
  into.moveUp.length=0;rows(into[key],canonical);
 }
 projects(into.project,from.project,small.project,weight,onMismatch);rows(destination.added,parent.added);
 destination.groupCount=Math.max(s16(parent.groupCount),s16(little.groupCount));
 destination.scale=blend(parent.scale,little.scale,weight);destination.ballScale=blend(parent.ballScale,little.ballScale,weight);
 destination.valid=1;
 return destination;
}

export function reconstructOddballzSameParentModel(destination,parent,random){
 if(!parent||s16(parent.valid??0)===0)throw Error('Model reconstruction requires a valid same-parent source.');
 if(!destination||destination===parent)throw Error('Model reconstruction requires a distinct destination.');
 if(typeof random?.next!=='function')throw Error('Model reconstruction requires the live RNG.');
 return reconstruct(destination,parent,parent,0,random);
}

export function reconstructOddballzAgeModel(destination,primary,secondary,age,random,onProjectMismatch){
 if(!primary||!secondary||s16(primary.valid??0)===0||s16(secondary.valid??0)===0)throw Error('Age reconstruction requires two valid model sources.');
 if(!destination||destination===primary||destination===secondary)throw Error('Age reconstruction requires a distinct destination.');
 if(!Number.isInteger(age))throw Error('Age reconstruction requires an explicit age WORD.');
 if(typeof random?.next!=='function')throw Error('Age reconstruction requires the live RNG.');
 if(onProjectMismatch!==undefined&&typeof onProjectMismatch!=='function')throw Error('Project diagnostic must be a function when enabled.');
 return reconstruct(destination,primary,secondary,s16(100-s16(age)),random,onProjectMismatch);
}
