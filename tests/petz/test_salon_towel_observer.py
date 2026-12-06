import importlib
import inspect
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from tests.petz import check_browser_native_salon_towel as towel


class TowelObserver(unittest.TestCase):
    def test_default_cat_explicit_dog_and_clean_import_orders(self):
        self.assertEqual(towel.parser().parse_args(['--evidence-prefix','unused']).pet,'maleCat')
        self.assertEqual(towel.parser().parse_args(['--pet','maleDog','--out','unused']).pet,'maleDog')
        for modules in [('towel','sponge'),('sponge','towel')]:
            code=';'.join('import tests.petz.check_browser_native_salon_'+m for m in modules)
            result=subprocess.run([sys.executable,'-c',code],cwd=towel.ROOT,capture_output=True,text=True)
            self.assertEqual(result.returncode,0,result.stderr)

    def test_remapped_identity_and_generated_native_observer(self):
        from tests.petz.check_browser_native_salon_sponge import STATE as sponge_state
        for state in [towel.CONTACT_STATE,sponge_state]:
            observed=towel.observer_for_pet(state,3017)
            self.assertNotIn('PET_ID',observed)
            self.assertEqual(observed.count('===3017'),2)
            self.assertEqual(observed.count('identity:pet?'),1)
        towel.verify_identity({'id':3017,'token':9,'module':'Dogz/Scottie.dog'},towel.selected_pet('maleDog'),3017)
        with self.assertRaises(AssertionError):
            towel.verify_identity({'id':3017,'token':9,'module':'Catz/Tabby.cat'},towel.selected_pet('maleDog'),3017)
        node=towel.ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'
        source=towel.observer_source().decode()+'\n;('+towel.observer_for_pet(towel.CONTACT_STATE,3017)+');'
        result=subprocess.run([str(node),'--input-type=module','--check'],input=source,text=True,encoding='utf-8',capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)

    def test_full_restore_rejects_partial_fields(self):
        row=dict(colors=[7]*512,baseline=[7]*512,painted=[0]*512,indices=[-1]*15,coat=9,baselineCoat=9)
        towel.restored(row)
        for key,value in [('colors',[7]*511+[8]),('painted',[0]*511+[1]),('indices',[-1]*14+[0]),('coat',10)]:
            with self.subTest(key=key),self.assertRaises(AssertionError):towel.restored({**row,key:value})

    def test_recorded_occlusion_full_width_and_impossible_park(self):
        self.assertEqual(towel.parking_x([24,439,331,636],[99,594,168,622]),697)
        self.assertEqual(towel.parking_x([697,439,1004,636],[99,594,168,622]),697)
        self.assertEqual(towel.parking_x([0,0,79,100],[99,594,168,622]),0)
        with self.assertRaises(AssertionError):towel.parking_x([0,0,1000,100],[490,0,510,20])

    def test_activation_and_current_toys_tab_are_real_control_paths(self):
        calls=[]
        class Control:
            def __init__(self,name):self.name=name
            def click(self):calls.append(self.name)
            def get_attribute(self,key):return 'true' if 'Toys' in calls else 'false'
            def is_visible(self):return 'Toys' in calls
        class Container:
            def get_by_role(self,role,**kwargs):return Control(kwargs['name'])
        self.assertFalse(towel.activate_if_waiting(Container(),{'phase':'playing'}))
        self.assertTrue(towel.activate_if_waiting(Container(),{'phase':'awaiting-audio'}))
        towel.select_toys_tab(Container())
        self.assertEqual(calls,['Start game','Toys'])
        source=inspect.getsource(towel.run)
        self.assertLess(source.index('select_toys_tab(panel)'),source.index("name='Unlock Supported Toys'"))

    def test_failure_cleanup_preserves_primary_and_continues(self):
        calls=[]
        class Mouse:
            def up(self,button):
                calls.append(button)
                if button=='left':raise RuntimeError('release failure')
        class Page:mouse=Mouse()
        def close(page,poll):calls.append('close');raise RuntimeError('close failure')
        result={'status':'failed','error':'primary contact error'}
        with tempfile.TemporaryDirectory() as folder,patch('tests.petz.check_browser_native_family_mode_upgrade.close_game',close):
            towel.finish_page(Page(),None,result,Path(folder))
            saved=json.loads((Path(folder)/'evidence.json').read_text())
        self.assertEqual(calls,['left','right','close'])
        self.assertEqual(saved['error'],'primary contact error')
        self.assertEqual(len(saved['cleanupErrors']),2)


if __name__=='__main__':unittest.main()
