import subprocess
import unittest
from types import SimpleNamespace
from unittest.mock import patch
from tests.petz.check_browser_native_salon_sponge import ROOT, STATE, SCRUFF, CARRIED_PET, ROSTER, observer_source, observer_for_pet, fixture_identity, parser, selected_pet, verify_identity
from tests.petz.built_pets import names, pet_files
from tests.petz.native_case_admission_browser import admit_native_case_pet,admit_native_case_pet_out
from tests.petz.built_pets import names, pet_files, pet_id


class SpongeObserver(unittest.TestCase):
    def test_default_cat_and_explicit_original_dog(self):
        self.assertEqual(parser().parse_args(['--evidence-prefix','unused']).pet,'maleCat')
        self.assertEqual(parser().parse_args(['--pet','maleDog','--evidence-prefix','unused']).pet,'maleDog')
        for role,extension in [('maleCat','.cat'),('maleDog','.dog')]:
            selection=selected_pet(role)
            self.assertEqual(selection,{'name':names()[role],'filename':names()[role]+'.pet','extension':extension})
            row={'id':3004,'token':123,'module':'Dogz/Test'+extension}
            self.assertIs(verify_identity(row,selection,3004),row)
            with self.assertRaises(AssertionError):verify_identity({**row,'module':'Catz/Wrong'+('.cat' if extension=='.dog' else '.dog')},selection,3004)
            with self.assertRaises(AssertionError):verify_identity({**row,'id':3005},selection,3004)
            with self.assertRaises(AssertionError):verify_identity({**row,'token':0},selection,3004)

    def test_original_contact_and_identity_observer_compile(self):
        source=observer_source().decode()
        self.assertEqual(source.count("targetToken:heap.token(target)"),2)
        self.assertIn('token:h.token(pet),module:pet.execution.field0.module.container',STATE)
        node=ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'
        result=subprocess.run([str(node),'--input-type=module','--check'],input=source+'\n;('+STATE+');',text=True,encoding='utf-8',capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)

    @unittest.skipUnless((ROOT/'resources'/'petz'/'index.json').is_file(),'Building the test pets needs the asset tree (resources/petz)')
    def test_actual_fixture_ids_and_all_inherited_selectors(self):
        # The salon checks' pets, built for the run (tests/petz/built_pets.py): their files' own IDs and names.
        for role in ('maleDog','maleCat'):
            ident=pet_id(pet_files(role)[role])
            self.assertEqual(fixture_identity(role),{'id':ident,'name':names()[role]})
            for source in (STATE,SCRUFF,CARRIED_PET):
                observed=observer_for_pet(source,ident)
                self.assertIn('==='+str(ident),observed)
                self.assertNotIn('PET_ID',observed)
            self.assertEqual(verify_identity({'id':ident,'token':77,'module':'breed'+selected_pet(role)['extension']},selected_pet(role),ident)['id'],ident)
        node=ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'
        js=';('+ROSTER+');'+''.join(';('+observer_for_pet(source,ident)+');' for source in (STATE,SCRUFF,CARRIED_PET) for ident in (3000,3001))
        result=subprocess.run([str(node),'--input-type=module','--check'],input=js,text=True,capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)

    def test_public_admission_default_and_dog_both_paths(self):
        for ident in (3004,3000):
            for enabled in (True,False):
                selectors=[];clicked=[];waits=[];calls=[]
                command=SimpleNamespace(is_enabled=lambda:enabled,click=lambda:clicked.append('command'))
                popup=SimpleNamespace(wait_for=lambda **kw:None,is_visible=lambda:True,locator=lambda selector:(selectors.append(selector) or command))
                page=SimpleNamespace(mouse=SimpleNamespace(move=lambda *a:None,down=lambda:None,up=lambda:None),locator=lambda _:popup,
                                     keyboard=SimpleNamespace(press=lambda key:clicked.append(key)),
                                     evaluate=lambda js:[] if 'querySelectorAll' in js else {} if 'snapshot()' in js and not '.tick' in js else 1)
                def native(_page,source,arg=None):
                    calls.append((source,arg))
                    if 'descriptorRows' in source:return 3004 # the roster's answer to "which cat" when no ID is given
                    if 'No empty native Case slot' in source:return {'x':1,'y':2}
                    if 'return{pets:' in source:return {'pets':[{'id':ident,'flags':0,'info':True}],'slots':[ident,None]}
                    if 'present:' in source:return {'present':True,'out':True,'state':4}
                    return True
                with patch('tests.petz.native_case_admission_browser.native',native),patch('tests.petz.native_case_admission_browser.wait_native',lambda page,source,arg:waits.append((source,arg))):
                    result=admit_native_case_pet(page,lambda *a:None,ident) if ident==3000 else admit_native_case_pet(page,lambda *a:None)
                self.assertEqual(selectors,[f'[data-command-id="{ident}"]'])
                self.assertEqual(clicked,['command'] if enabled else ['Escape'])
                self.assertEqual(waits[0][1],ident);self.assertIn('===petId',waits[0][0])
                self.assertEqual(calls[-1][1],ident);self.assertIn('includes(p[0])',calls[-1][0])
                self.assertEqual(result[1],'native Case menu command' if enabled else 'native timer coordinator')

    def test_pet_waiting_at_the_door_is_followed_until_it_is_out_or_readmitted(self):
        # The game's own start-up admission leaves the pet waiting at the Door: it comes out later, or gives up and goes back into the Case.
        for ending in ('out','gone'):
            door=iter([{'present':True,'out':False,'state':15},{'present':True,'out':False,'state':15}]+([{'present':True,'out':True,'state':4}] if ending=='out' else [{'present':False,'out':False}]))
            enabled=[False,True];clicked=[];waited=[]
            command=SimpleNamespace(is_enabled=lambda:enabled.pop(0),click=lambda:clicked.append('command'))
            popup=SimpleNamespace(wait_for=lambda **kw:None,is_visible=lambda:True,locator=lambda selector:command)
            page=SimpleNamespace(mouse=SimpleNamespace(move=lambda *a:None,down=lambda:None,up=lambda:None),locator=lambda _:popup,wait_for_timeout=waited.append,
                                 keyboard=SimpleNamespace(press=lambda key:clicked.append(key)),
                                 evaluate=lambda js:[] if 'querySelectorAll' in js else {} if 'snapshot()' in js and not '.tick' in js else 1)
            def native(_page,source,arg=None):
                if 'descriptorRows' in source:return 3004
                if 'No empty native Case slot' in source:return {'x':1,'y':2}
                if 'return{pets:' in source:return {'pets':[{'id':3004,'flags':0,'info':True}],'slots':[3004,None]}
                if 'present:' in source:return next(door)
                return True
            with patch('tests.petz.native_case_admission_browser.native',native),patch('tests.petz.native_case_admission_browser.wait_native',lambda page,source,arg:None):
                result=admit_native_case_pet(page,lambda *a:None)
            self.assertEqual(result[1],'native timer coordinator' if ending=='out' else 'native Case menu command')
            self.assertEqual(clicked,['Escape'] if ending=='out' else ['Escape','command'])
            self.assertEqual(len(waited),2)

    def test_admission_before_travel_follows_the_pet_out_of_the_door(self):
        # Travel puts a pet that is still at the Door back into the Case: the pet is followed out, or admitted again if it went back.
        for ending in ('out','gone'):
            door=iter([{'present':True,'out':False,'state':13}]+([{'present':True,'out':True,'state':4}] if ending=='out' else [{'present':False,'out':False},{'present':True,'out':True,'state':4}]))
            admissions=[];waited=[]
            page=SimpleNamespace(wait_for_timeout=waited.append)
            with patch('tests.petz.native_case_admission_browser.native',lambda _page,source,arg=None:3004 if 'descriptorRows' in source else next(door)),patch('tests.petz.native_case_admission_browser.admit_native_case_pet',lambda page,poll,pet_id:admissions.append(pet_id) or ('slot','native Case menu command',{})):
                result=admit_native_case_pet_out(page,lambda *a:None)
            self.assertEqual(result[1],'native Case menu command')
            self.assertEqual((admissions,len(waited)),([3004] if ending=='out' else [3004,3004],1))


if __name__=='__main__':unittest.main()
