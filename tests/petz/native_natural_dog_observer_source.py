from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
LOCAL=Path(__file__).resolve().parent

def source():
 s=(ROOT/'tests/petz/native-browser-family-fixture.js').read_text(encoding='utf8')
 start=s.index('function infoState(');end=s.index('export function inspectFamily',start)
 replacement='''export function infoState(world,heap,info,children=true){
 const ancestry=info.field5bbb4,traits=nativePetzInfoTraits(info.field9b0.field0),identity=a=>nil(a)?null:{name:text(heap.bytes(a.field8)),guid:[...heap.bytes(a,0x1c,16)]};
 return{name:text(heap.bytes(ancestry.field8)),sex:heap.bytes(info,0x5bbb0,1)[0],guid:[...heap.bytes(ancestry,0x1c,16)],age:traits[8].field4,dependent:heap.bytes(info,0x5bbb2,1)[0],offspringCount:info.field5bb8c,pregnant:!nil(info.field5bb90),conceptionTime:info.field5bb98,
 pregnancyMother:nil(info.field5bb94)?null:identity(info.field5bb94.field0),pregnancyFather:nil(info.field5bb94)?null:identity(info.field5bb94.field4),
 offspringLnz:Array.from({length:4},(_,i)=>!nil(info['field'+(0x5bba0+i*4).toString(16)])),
 children:children?Array.from({length:4},(_,i)=>info['field'+(0x5bc10+i*16).toString(16)]).filter(p=>!nil(p)).map(p=>infoState(world,heap,p,false)):[]};
}
'''
 s=s[:start]+replacement+s[end:]
 old='unixTime:world.nextUnixTime(null),goalTime:world.getPettingGoalTime(),'
 assert s.count(old)==1;s=s.replace(old,'')
 # Existing full native deserializer/lifetime checks remain byte-for-byte unchanged.
 s=s[:s.index('// Read-only export of the public Save pets result')]
 return s
if __name__=='__main__':
 print(source(),end='')
