"""Compare the reached ANSI formatter subset with Windows' actual C runtime."""
import ctypes
import json
import os
from pathlib import Path
import subprocess
import unittest


@unittest.skipUnless(os.name == 'nt', 'Windows MSVCRT comparison')
class NativeApplicationSplashCrt(unittest.TestCase):
    def test_reached_formats_match_msvcrt_bytes_count_and_terminator(self):
        root = Path(__file__).resolve().parents[2]
        node = root / '.venv/Lib/site-packages/playwright/driver/node.exe'
        cases = [
            ['%s%s', ['C:\\Petz', '\\Resource\\Catz 5 Rez.dll']],
            ['%s\\resource\\%s', ['C:\\Petz', 'Catz 5 Rez.dll']],
            ['%s\\RunAway Petz\\', ['C:\\Petz']],
            ['%s\\Adopted Petz\\%s.pet', ['C:\\Petz', 'Pet%s']],
            ['%s\\RunAway Petz\\%s.pet', ['C:\\Petz', 'Pet%d']],
            ['%s\\RunAway Petz\\%s%d.pet', ['C:\\Petz', 'Pet%s', 2]],
            ['%s / %s / %s / %s', ['Pet%d', 'Calico', 'Pet%d', 'Pet%d']],
            ['%d = ', [183]], ['%% %s %%', ['%d']],
            ['%s', ['\x80\xffx']], ['%s', ['before\0after']],
        ] + [['%d', [n]] for n in [0, -1, 2147483647, 2147483648, 4294967295, -2147483648]]
        script = r'''
import {createNativeApplicationSplashCrt} from './web/petz/native-application-splash-crt.js';
let input='';for await(const chunk of process.stdin)input+=chunk;
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
const {sprintf}=createNativeApplicationSplashCrt().hostServices;
console.log(JSON.stringify(JSON.parse(input).map(([format,args])=>{
 const out=new Uint8Array(512).fill(0xa5);
 const count=sprintf(out,ansi(format),...args.map(x=>typeof x==='string'?ansi(x):x));
 return{count,bytes:[...out]};
})));
'''
        result = subprocess.run([str(node), '--input-type=module', '-e', script],
                                cwd=root, input=json.dumps(cases), text=True,
                                capture_output=True, check=True)
        actual = json.loads(result.stdout)
        crt = ctypes.CDLL('msvcrt')
        crt.sprintf.restype = ctypes.c_int
        for (format_, args), js in zip(cases, actual, strict=True):
            with self.subTest(format=format_, args=args):
                out = ctypes.create_string_buffer(b'\xa5' * 512, 512)
                native_args = [ctypes.c_char_p(x.encode('latin1')) if isinstance(x, str)
                               else ctypes.c_int(x) for x in args]
                count = crt.sprintf(out, ctypes.c_char_p(format_.encode('latin1')), *native_args)
                self.assertEqual(js['count'], count)
                self.assertEqual(bytes(js['bytes']), out.raw)


if __name__ == '__main__':
    unittest.main()
