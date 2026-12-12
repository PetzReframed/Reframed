const hexColor=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value.toUpperCase():null;

export function caseTextRgb(value){
 const hex=hexColor(value);
 return hex?[1,3,5].map(start=>parseInt(hex.slice(start,start+2),16)):null;
}

export function createCaseButtonColors(storage,apply){
 const key='petz.case.buttonColors';
 const normalize=colors=>({text:hexColor(colors?.text),background:hexColor(colors?.background),divider:hexColor(colors?.divider)});
 let value=normalize(null);
 try{
  const saved=storage?.getItem(key);
  value=normalize(saved?JSON.parse(saved):{
   text:storage?.getItem('petz.case.buttonTextColor'),background:storage?.getItem('petz.case.buttonBackgroundColor'),
  });
 }catch{}
 return {
  get value(){return {...value};},
  async set(next){
   const colors=normalize(next);
   for(const part of Object.keys(colors))if(next[part]!==null&&!colors[part])throw TypeError('Expected a six-digit Case button color.');
   storage?.setItem(key,JSON.stringify(colors));
   try{await apply(colors);}catch(error){storage?.setItem(key,JSON.stringify(value));throw error;}
   value=colors;
  },
 };
}

export function caseButtonOverrides(colors){
 return {nativeCaseTextRgb:caseTextRgb(colors?.text),nativeCaseBackgroundRgb:caseTextRgb(colors?.background),
  nativeCaseDividerRgb:caseTextRgb(colors?.divider)};
}

export function rgbToHsv([red,green,blue],previousHue=0){
 const max=Math.max(red,green,blue),min=Math.min(red,green,blue),delta=max-min;
 let h=previousHue;
 if(delta){
  const sector=max===red?(green-blue)/delta:max===green?2+(blue-red)/delta:4+(red-green)/delta;
  h=(sector*60+360)%360;
 }
 return {h,s:max?delta/max:0,v:max/255};
}

export function hsvToRgb({h,s,v}){
 const channel=n=>{
  const k=(n+h/60)%6;
  return Math.round(255*v*(1-s*Math.max(0,Math.min(k,4-k,1))));
 };
 return [channel(5),channel(3),channel(1)];
}
