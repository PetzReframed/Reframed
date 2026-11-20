"""Live Windows DirectSound seek ABI versus the browser adapter; no playback."""
import ctypes,json,os,subprocess,unittest
from ctypes import wintypes as w
from pathlib import Path
ROOT=Path(__file__).parents[2]
@unittest.skipUnless(os.name=='nt','Windows DirectSound oracle')
class DirectSoundSeekOracle(unittest.TestCase):
 def test_stopped_byte_cursor_flooring_invalid_preservation_and_primary_rejection(self):
  class WF(ctypes.Structure):
   _pack_=1
   _fields_=[('tag',w.WORD),('channels',w.WORD),('rate',w.DWORD),('average',w.DWORD),('align',w.WORD),('bits',w.WORD),('extra',w.WORD)]
  class GUID(ctypes.Structure):_fields_=[('a',w.DWORD),('b',w.WORD),('c',w.WORD),('d',ctypes.c_ubyte*8)]
  class DESC(ctypes.Structure):_fields_=[('size',w.DWORD),('flags',w.DWORD),('bytes',w.DWORD),('reserved',w.DWORD),('format',ctypes.POINTER(WF)),('algorithm',GUID)]
  def method(obj,slot,result,*types):return ctypes.WINFUNCTYPE(result,ctypes.c_void_p,*types)(ctypes.cast(obj,ctypes.POINTER(ctypes.POINTER(ctypes.c_void_p))).contents[slot])
  ds=ctypes.WinDLL('dsound');ds.DirectSoundCreate8.argtypes=[ctypes.c_void_p,ctypes.POINTER(ctypes.c_void_p),ctypes.c_void_p];ds.DirectSoundCreate8.restype=ctypes.c_long
  device=ctypes.c_void_p();self.assertEqual(ds.DirectSoundCreate8(None,ctypes.byref(device),None),0);buffer=ctypes.c_void_p()
  cases=[0,1,2,3,7,40063,40064,0xffffffff];expected=[];primary=ctypes.c_void_p()
  try:
   fmt=WF(1,1,22050,44100,2,16,0);desc=DESC(ctypes.sizeof(DESC),0xe0,40064,0,ctypes.pointer(fmt),GUID())
   self.assertEqual(method(device,3,ctypes.c_long,ctypes.POINTER(DESC),ctypes.POINTER(ctypes.c_void_p),ctypes.c_void_p)(device,ctypes.byref(desc),ctypes.byref(buffer),None),0)
   for offset in cases:
    result=method(buffer,13,ctypes.c_long,w.DWORD)(buffer,offset);play=w.DWORD();write=w.DWORD()
    self.assertEqual(method(buffer,4,ctypes.c_long,ctypes.POINTER(w.DWORD),ctypes.POINTER(w.DWORD))(buffer,ctypes.byref(play),ctypes.byref(write)),0)
    expected.append([result,play.value])
   desc=DESC(ctypes.sizeof(DESC),1,0,0,None,GUID())
   self.assertEqual(method(device,3,ctypes.c_long,ctypes.POINTER(DESC),ctypes.POINTER(ctypes.c_void_p),ctypes.c_void_p)(device,ctypes.byref(desc),ctypes.byref(primary),None),0)
   primary_result=method(primary,13,ctypes.c_long,w.DWORD)(primary,0)
  finally:
   for owner in [primary,buffer,device]:
    if owner.value:method(owner,2,w.ULONG)(owner)
  script="import {setupAudio} from './tests/petz/browser-audio-fixture.mjs';import {createAdoptionTestAudioContext} from './tests/petz/native-adoption-audio-fixture.js';const f=setupAudio(createAdoptionTestAudioContext(),{samples:Array(20032).fill(0)});const cases="+json.dumps(cases)+";const rows=cases.map(offset=>[f.invoke(f.buffer,0x34,offset),f.platform.inspect(f.buffer).position*2]);const out=f.cell();f.invoke(f.device,12,{field0:20,field4:1,field8:0,fieldc:0,field10:null},out,null);const primary=f.invoke(out.value,0x34,0);console.log(JSON.stringify({rows,primary}));f.invoke(out.value,8);f.cleanup();"
  result=subprocess.run([str(ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'),'--input-type=module','-'],input=script,cwd=ROOT,text=True,capture_output=True,check=True)
  self.assertEqual(json.loads(result.stdout),{'rows':expected,'primary':primary_result})
  self.assertEqual([row[1] for row in expected],[0,0,2,2,6,40062,40062,40062]);self.assertEqual(primary_result,-2005401550)
