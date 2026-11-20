//479250..479314: format packed version, not a window-title API.
export function formatNativeShellVersion(destination,version){
 if(!(destination instanceof Uint8Array)||!Number.isInteger(version))throw Error('Native shell version requires writable bytes and DWORD.');
 version>>>=0;const top=version>>>24,stage=top>>>4;
 const base=`${top&15}.${String((version>>>16)&255).padStart(2,'0')}.${String((version>>>8)&255).padStart(2,'0')}`;
 function write(text,offset){for(let i=0;i<=text.length;i++){if(offset+i>=destination.length)throw Error('Native shell version write exceeds supplied storage.');destination[offset+i]=i===text.length?0:text.charCodeAt(i);}}
 write(base,0);if(stage){const suffix=`${({1:'d',2:'a',3:'b',4:'g'})[stage]??'?'}${version&255}`;write(suffix,base.length);}
}
