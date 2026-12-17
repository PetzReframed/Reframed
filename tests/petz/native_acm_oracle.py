import ctypes as c,struct,json,base64,os,sys
from pathlib import Path
if sys.argv[2:]==['-']:
 raw=sys.stdin.buffer.read()
else:
 import pefile
 p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/('Resource/'+(sys.argv[2] if len(sys.argv)>2 else 'Catz 5 Snd.dll'))))
 for t in p.DIRECTORY_ENTRY_RESOURCE.entries:
  for n in t.directory.entries:
   if str(n.name)==(sys.argv[3] if len(sys.argv)>3 else 'KPLAY1'):
    d=n.directory.entries[0].data.struct;raw=p.get_data(d.OffsetToData,d.Size)
a=12
while a+8<=len(raw):
 tag,size=struct.unpack_from('<4sI',raw,a);a+=8
 if tag==b'fmt ':fmt=raw[a:a+size]
 if tag==b'data':data=raw[a:a+size];break
 a+=size+(size&1)
P=c.c_void_p;U=c.c_uint32
class Header(c.Structure):
 _pack_=1
 _fields_=[('size',U),('status',U),('user',P),('src',P),('srclen',U),('srcused',U),('srcuser',P),('dst',P),('dstlen',U),('dstused',U),('dstuser',P),('reserved',U*(15 if c.sizeof(P)==8 else 10))]
api=c.WinDLL('msacm32')
for name,args in [('acmMetrics',[P,U,P]),('acmFormatSuggest',[P,P,P,U,U]),('acmStreamOpen',[P,P,P,P,P,P,P,U]),('acmStreamSize',[P,U,P,U]),('acmStreamPrepareHeader',[P,P,U]),('acmStreamConvert',[P,P,U]),('acmStreamUnprepareHeader',[P,P,U]),('acmStreamClose',[P,U])]:
 f=getattr(api,name);f.argtypes=args;f.restype=U
metric=U();assert api.acmMetrics(None,0x32,c.byref(metric))==0
srcfmt=c.create_string_buffer(fmt);dstfmt=c.create_string_buffer(max(metric.value,20));struct.pack_into('<HHIIHH',dstfmt,0,1,1,22050,0,0,int(sys.argv[1]) if len(sys.argv)>1 else 16)
assert api.acmFormatSuggest(None,srcfmt,dstfmt,len(dstfmt),0xf0000)==0
handle=P();assert api.acmStreamOpen(c.byref(handle),None,srcfmt,dstfmt,None,None,None,0)==0
sizes={}
for n in [0,1,4,511,512,513,1024,len(data)]:
 size=U();rc=api.acmStreamSize(handle,n,c.byref(size),0);sizes[n]=[rc,size.value]
size=U();assert api.acmStreamSize(handle,len(data),c.byref(size),0)==0
src=c.create_string_buffer(data);dst=c.create_string_buffer(size.value);h=Header();h.size=c.sizeof(h);h.src=c.cast(src,P);h.srclen=len(data);h.dst=c.cast(dst,P);h.dstlen=size.value
assert api.acmStreamPrepareHeader(handle,c.byref(h),0)==0
prepared=h.status
assert api.acmStreamConvert(handle,c.byref(h),0)==0
result={'original':base64.b64encode(raw).decode(),'fmt':fmt.hex(),'dstfmt':bytes(dstfmt)[:18].hex(),'metric':metric.value,'sizeCases':sizes,'inputSize':len(data),'headerSize':c.sizeof(h),'prepared':prepared,'status':h.status,'srcused':h.srcused,'dstused':h.dstused,'pcm':base64.b64encode(bytes(dst)).decode(),'data':base64.b64encode(data).decode()}
assert api.acmStreamUnprepareHeader(handle,c.byref(h),0)==0
assert api.acmStreamClose(handle,0)==0
print(json.dumps(result))
