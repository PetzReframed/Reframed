// Stock coat corrections are applied after resource verification. Imported
// modules and saved/custom LNZ text remain unchanged. See docs/petz/pets/breed-appearance.md.
const pins = {
 DL:['cd0f152a3a9b63f0129b0382436cd31fc98fc8d820a5de5cb33b6aad91bf74b5','542600c2848d02f43e8863dfe319d8dfca90c105be5d264eccb70f6c25df84fe'],
 EM:['7120b241b710d9e7ee862e995f9cb15f26ec34c1a19a3bb31eaf788147a1fe7d','fd45256ae75a4b7a1cb593bee59e5919db2bca47168c4ee01cf1fb3207247f34'],
 HB:['4825b3d8e41781d76ef88c9e6358e659d2af6e15bec6245e484984976527e1e2','998ed6b02146a19b6a952cdaab3bbc6310ec465f77fab11fa744b3e5534d76c1'],
 JB:['a8d1ce505d2ff553d66248c4042f988af96c887ba206c5299f1244db7e6dacf3','dc583363967d95bf814558b1e63d900b268eebbbd1f024db1834aba6a0de44ac'],
 SF:['8abb40ab80eaa328841648b6fe3ef778e83801e71fbdcefe4579357581d83fef','0b6c5ccbcaa9da102f18638b1d8782eb2299fa0a6ede2bec82cf673983ed72e6'],
};
const lynxBody = [0,1,2,3,4,5,6,8,10,12,13,24,25,26,29,32,33,36,38,39,40,41,42,63,64];
const lynxPaws = [7,16,17,18,19,20,21,22,23,30,31,34,35,49,50,51,52,53,54];
const lynxDark = [9,11,43,44,45,46,47,48];
const lynxAddedDark = [13,14,15,16,17,18,23,24,27,28,29,30];
const earTexture = [13,14,15,16,17,18,19,21];
function replaceSection(text, name, body) {
 const start = text.indexOf('['+name+']'), end = text.indexOf('\n[', start+1);
 return text.slice(0,start)+'['+name+']\n'+body+'\n'+(end<0?'':text.slice(end));
}
function rewriteRows(text, section, change) {
 let active=false,index=0;
 return text.split('\n').map(line=>{
  if(line.startsWith('[')){active=line.startsWith('['+section+']');index=0;return line;}
  if(!active||!/^\s*-?\d/.test(line))return line;
  const comment=line.search(/;|eBall/),end=comment<0?line.length:comment;
  const values=line.slice(0,end).match(/-?\d+(?:\.\d+)?/g).map(Number),changes=change(index++,values);
  if(!changes)return line;
  let column=0;
  let body=line.slice(0,end).replace(/-?\d+(?:\.\d+)?/g,value=>String(changes[column++]??value));
  while(changes[column]!==undefined)body+=' '+changes[column++];
  return body+line.slice(end);
 }).join('\n');
}
export function correctNativeStockCatAppearance(module, resource, bytes) {
 const name=resource.name?.toUpperCase(),pin=resource.type==='LNZ'&&pins[name];
 if(!pin||module.sha256!==pin[0]||resource.sha256!==pin[1])return bytes;
 let text=new TextDecoder().decode(bytes).replaceAll('\r','');
 text=rewriteRows(text,'Ballz Info',(i,v)=>{
  const c={};
  if(name==='DL'){
   if(lynxBody.includes(i))c[6]=0;
   if(lynxPaws.includes(i))c[6]=1;
   if(lynxDark.includes(i)){c[0]=39;c[6]=2;}
   if(i===27||i===28)c[5]=10;
  }
  if(name==='EM'){
   if(v[0]===115)c[0]=15;
   if(i===27||i===28)c[5]=9;
   if(i===47||i===48){c[0]=35;c[7]=0;}
  }
  if(name==='HB'&&v[0]===105)c[0]=35;
  if((name==='DL'||name==='EM')&&i===7)c[4]=1;
  return c;
 });
 text=rewriteRows(text,'Add Ball',(i,v)=>{
  const c={};
  if(name==='DL'){
   if(lynxAddedDark.includes(i)){c[4]=39;c[8]=2;}
   if(i===20||i===22)c[8]=-1;
  }
  if(name==='EM'){
   if(v[4]===115)c[4]=15;
   if(i>=25)c[13]=0;
  }
  if(name==='HB'){
   if(earTexture.includes(i))c[4]=35;
   if(i===23||i===24)c[4]=12;
  }
  return c;
 });
 if(name==='JB')text=rewriteRows(text,'Paint Ballz',i=>i>=17?{7:1,10:0,11:0}:null);
 if(name==='EM'){
  text=text.replace(/(egyptm03\.bmp\s+)0/i,(_,prefix)=>prefix+'15');
  text=text.replace(';[Fur Pattern Balls]','[Fur Pattern Balls]').replace(/;addballs:\s*92, 93, 94, 95/,'addballs: 92, 93, 94, 95');
 }
 if(name==='HB')text=text.replace(/(honey1\.bmp\s+)105/i,(_,prefix)=>prefix+'35');
 if(name==='SF')text=text.replace(/(scott1\.bmp\s+)0/i,(_,prefix)=>prefix+'60').replace(/addballs:\s*92, 93, 94, 95/,'addballs: 94, 95');
 if(name==='DL'){
  // A named native selector pairs base color and texture without consuming
  // another sequential random choice used by body/leg proportions.
  const colors=[50,90,100,40,120,50],modes=[50,90,100,40,120,1],coatBalls=[...lynxBody,86,88,92,93];
  const choices=body=>[5,4,3,2,1,0].map(i=>'#'+(i+1)+(i===5?'.a':'')+'\n'+body(i)).join('\n')+'\n##';
  text=replaceSection(text,'Color Info Override',choices(i=>coatBalls.map(ball=>ball+' '+colors[i]).join('\n')));
  text=replaceSection(text,'Texture List',choices(i=>'\\art\\textures\\hair6.bmp 1\n\\art\\textures\\lynx04.bmp '+modes[i]));
  text=replaceSection(text,'Fur Color Areas','1 2 0\n2 16 1\n3 43 2\n\n[Fur Markings]\n3 16:0 17:0 18:0 22:0 19:0 20:0 21:0 23:0 49:0 50:0 51:0 34:0 52:0 53:0 54:0 35:0\n1 9 11 43 44 45 46 47 48 80 81 82 83 84 85 90 91 94 95 96 97');
 }
 return new TextEncoder().encode(text);
}
