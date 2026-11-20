import copy,struct,unittest
from tests.petz.native_cuckoo_clock_remount_acceptance import saved_clock,mounted,restored,MODULE
class Gates(unittest.TestCase):
 def test_saved_bytes_not_live_physical(self):
  row={'id':-12,'rect':[1,2,80,99],'properties':list(range(37))};b=bytearray(0x2b4);b[:len(MODULE)]=MODULE.encode();struct.pack_into('<h',b,0x20c,-12);struct.pack_into('<4i',b,0x210,*row['rect']);struct.pack_into('<37i',b,0x220,*row['properties'])
  self.assertTrue(saved_clock(bytes(b),b'\0',row))
  for blob,physical in [(b,b'\1'),(b+b,b'\0'),(b'',b'\0')]:
   with self.assertRaises(AssertionError):saved_clock(blob,physical,row)
  b[0x210]^=1
  with self.assertRaises(AssertionError):saved_clock(b,b'\0',row)
 def test_completed_callback_required(self):
  d={'complete':True,'before':{'token':1},'after':{'token':1,'physical':0,'depth':-50000,'overlay':0,'held':False}}
  self.assertTrue(mounted(d))
  for key,value in [('overlay',1),('physical',1),('token',2),('held',True)]:
   bad=copy.deepcopy(d);bad['after'][key]=value
   with self.assertRaises(AssertionError):mounted(bad)
  d['complete']=False
  with self.assertRaises(AssertionError):mounted(d)
 def test_new_epoch_not_pointer_inequality(self):
  a={'epoch':'old','id':12,'module':MODULE,'rect':[1,2,3,4],'properties':[0]*37};b={**a,'epoch':'new','canonical':True,'inArea':True,'held':False,'physical':0,'depth':-50000}
  self.assertTrue(restored(a,b));b['epoch']='old'
  with self.assertRaises(AssertionError):restored(a,b)
if __name__=='__main__':unittest.main()
