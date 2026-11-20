// Resource-owned standard DLGTEMPLATE and DIALOGEX decoding. Coordinates stay
// in original dialog units; the browser owner resolves them using the font.
export function parseNativeDialogTemplate(bytes){
 if(!(bytes instanceof Uint8Array))throw Error('Native dialog template requires bytes.');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);let p=0;
 const take=(size,read)=>{if(p+size>bytes.length)throw Error('Truncated native dialog template.');const n=read(p);p+=size;return n;};
 const word=()=>take(2,o=>d.getUint16(o,true)),signed=()=>take(2,o=>d.getInt16(o,true)),long=()=>take(4,o=>d.getUint32(o,true)),byte=()=>take(1,o=>d.getUint8(o));
 const field=()=>{const first=word();if(first===0xffff)return{ordinal:word()};if(first===0)return'';let s=String.fromCharCode(first),n;while((n=word())!==0)s+=String.fromCharCode(n);return s;};
 const extended=bytes.length>=4&&d.getUint16(0,true)===1&&d.getUint16(2,true)===0xffff;
 let helpId=0,style,exStyle,count;if(extended){word();word();helpId=long();exStyle=long();style=long();count=word();}else{style=long();exStyle=long();count=word();}
 const result={extended,helpId,style,exStyle,x:signed(),y:signed(),width:signed(),height:signed(),menu:field(),className:field(),title:field(),font:null,controls:[]};
 if(style&0x40){const size=word(),weight=extended?word():400,italic=extended?byte():0,charset=extended?byte():1,face=field();if(typeof face!=='string')throw Error('Native dialog font requires face name.');result.font={size,weight,italic,charset,face};}
 for(let i=0;i<count;i++){
  p=(p+3)&~3;const helpId=extended?long():0;let exStyle,style;if(extended){exStyle=long();style=long();}else{style=long();exStyle=long();}
  const control={helpId,style,exStyle,x:signed(),y:signed(),width:signed(),height:signed(),id:extended?long():word(),className:field(),title:field()};const extra=word();if(extra!==0)throw Error('Native dialog creation-data owner is not recovered.');result.controls.push(control);
 }
 if(p!==bytes.length)throw Error('Unexpected trailing native dialog template bytes.');return result;
}
