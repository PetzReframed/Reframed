"""Independent live DirectSound COM ABI oracle; never starts playback."""
import ctypes,json,os,subprocess,unittest
from ctypes import wintypes as w
from pathlib import Path
ROOT=Path(__file__).parents[2]
@unittest.skipUnless(os.name=='nt','Windows DirectSound oracle')
class DirectSoundOracle(unittest.TestCase):
 def test_original_vtable_pan_and_frequency_slots(self):
  class WF(ctypes.Structure):
   _pack_=1
   _fields_=[('tag',w.WORD),('channels',w.WORD),('rate',w.DWORD),('average',w.DWORD),('align',w.WORD),('bits',w.WORD),('extra',w.WORD)]
  class GUID(ctypes.Structure):_fields_=[('a',w.DWORD),('b',w.WORD),('c',w.WORD),('d',ctypes.c_ubyte*8)]
  class DESC(ctypes.Structure):_fields_=[('size',w.DWORD),('flags',w.DWORD),('bytes',w.DWORD),('reserved',w.DWORD),('format',ctypes.POINTER(WF)),('algorithm',GUID)]
  def method(obj,slot,result,*types):return ctypes.WINFUNCTYPE(result,ctypes.c_void_p,*types)(ctypes.cast(obj,ctypes.POINTER(ctypes.POINTER(ctypes.c_void_p))).contents[slot])
  ds=ctypes.WinDLL('dsound');ds.DirectSoundCreate8.argtypes=[ctypes.c_void_p,ctypes.POINTER(ctypes.c_void_p),ctypes.c_void_p];ds.DirectSoundCreate8.restype=ctypes.c_long
  device=ctypes.c_void_p();self.assertEqual(ds.DirectSoundCreate8(None,ctypes.byref(device),None),0);buffer=ctypes.c_void_p()
  cases=[(0x40,v) for v in [-10001,-10000,-6360,0,6360,10000,10001]]+[(0x44,v) for v in [-6360,0,50,99,100,22050,200000,200001]]
  try:
   fmt=WF(1,1,22050,44100,2,16,0);desc=DESC(ctypes.sizeof(DESC),0xe0,40064,0,ctypes.pointer(fmt),GUID())
   self.assertEqual(method(device,3,ctypes.c_long,ctypes.POINTER(DESC),ctypes.POINTER(ctypes.c_void_p),ctypes.c_void_p)(device,ctypes.byref(desc),ctypes.byref(buffer),None),0)
   expected=[method(buffer,slot//4,ctypes.c_long,w.DWORD)(buffer,value&0xffffffff) for slot,value in cases]
   # Query the real COM buffer, independently of our JavaScript slot names.
   self.assertEqual(method(buffer,16,ctypes.c_long,ctypes.c_long)(buffer,-6360),0)
   pan=ctypes.c_long();self.assertEqual(method(buffer,7,ctypes.c_long,ctypes.POINTER(ctypes.c_long))(buffer,ctypes.byref(pan)),0);self.assertEqual(pan.value,-6360)
   self.assertEqual(method(buffer,17,ctypes.c_long,w.DWORD)(buffer,0),0)
   rate=w.DWORD();self.assertEqual(method(buffer,8,ctypes.c_long,ctypes.POINTER(w.DWORD))(buffer,ctypes.byref(rate)),0);self.assertEqual(rate.value,22050)
  finally:
   if buffer.value:method(buffer,2,w.ULONG)(buffer)
   method(device,2,w.ULONG)(device)
  script="import {setupAudio} from './tests/petz/browser-audio-fixture.mjs';import {createAdoptionTestAudioContext} from './tests/petz/native-adoption-audio-fixture.js';const f=setupAudio(createAdoptionTestAudioContext());const cases="+json.dumps(cases)+";console.log(JSON.stringify(cases.map(([slot,value])=>f.invoke(f.buffer,slot,value))));f.cleanup();"
  result=subprocess.run([str(ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'),'--input-type=module','-'],input=script,cwd=ROOT,text=True,capture_output=True,check=True)
  self.assertEqual(json.loads(result.stdout),expected)
  self.assertEqual(expected[2],0);self.assertEqual(expected[7],-2147024809)
