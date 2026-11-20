import unittest
from unittest.mock import Mock
from tests.petz.native_haunted_hourly_moved_setup import TIP,dismiss_tip,parking,park_case,pickup_point,clear_stock,ready_gift,stock_pickup_point
class Setup(unittest.TestCase):
    def test_four_authored_stock_paths_and_unknown_rejection(self):
        spider={'module':'Toyz/Spider Snacks Box.toy','kind':'tbox','rect':[85,603,142,675],'childGrabs':[{'grab':[85,603,142,628]}]}
        self.assertEqual(stock_pickup_point(spider),[113.5,651.5])
        for module,kind in [('Toyz/Scarecrow Ragdoll.toy','ragdoll'),('Toyz/Paw Night Light.toy','clock')]:
            row={'module':module,'kind':kind,'grab':[0,0,0,0],'rect':[100,500,140,560]}
            self.assertEqual(stock_pickup_point(row),[120,530])
            row['grab']=[100,530,140,560]
            self.assertEqual(stock_pickup_point(row),[120,545])
            row['kind']='wrong';self.assertIsNone(stock_pickup_point(row))
        self.assertIsNone(stock_pickup_point({**spider,'module':'Toyz/Unknown.toy'}))
    def test_fixed_first_owner_readiness_and_strict_bound(self):
        first={'token':5,'ownerId':6,'alive':True,'sameOwner':True,'rect':[140,550,140,550]}
        self.assertFalse(ready_gift({'gift':first},first,0))
        ready={**first,'rect':[118,509,162,591]}
        self.assertTrue(ready_gift({'gift':ready},first,0.1))
        for row in [None,{**ready,'token':7},{**ready,'ownerId':7},{**ready,'alive':False}]:
            with self.assertRaises(AssertionError):ready_gift({'gift':row},first,1)
        with self.assertRaisesRegex(AssertionError,'bound'):ready_gift({'gift':ready},first,20)
        with self.assertRaisesRegex(AssertionError,'fault'):ready_gift({'gift':ready,'nativeFault':'x'},first,1)
    def test_recorded_haunted_box_public_move_preserves_owner(self):
        row={'token':116,'ownerId':4,'id':116,'hauntedBox':True,'grabbable':True,'held':False,'inArea':True,'rect':[113,545,198,619],'grab':[113,575,198,619]}
        base={'minute':59,'gift':None,'viewport':[0,0,1020,718],'toys':[row],'obstacles':[{'token':116,'rect':row['rect']}]}
        after={**base,'toys':[{**row,'rect':[358,513,443,587]}]}
        state=Mock(side_effect=[base,base,{'cursorHeld':{**row,'held':True}},after,after]);move=Mock();mouse=Mock();record=Mock()
        clear_stock(state,move,Mock(),mouse,record)
        self.assertEqual(move.call_args_list[0].args,(155.5,597))
        self.assertEqual(move.call_args_list[1].args,(400,550))
        mouse.down.assert_called_once();mouse.up.assert_called_once()
        state=Mock(side_effect=[base,base,{'cursorHeld':{**row,'ownerId':5,'held':True}}]);mouse=Mock()
        with self.assertRaisesRegex(AssertionError,'pickup'):clear_stock(state,Mock(),Mock(),mouse,Mock())
        mouse.up.assert_called_once()
    def test_unsupported_stock_and_after_spawn_refuse_without_input(self):
        row={'token':3,'rect':[113,545,198,619],'hauntedBox':False,'grabbable':True}
        s={'minute':59,'gift':None,'toys':[row],'obstacles':[]};mouse=Mock()
        with self.assertRaisesRegex(AssertionError,'Unsupported'):clear_stock(lambda:s,Mock(),Mock(),mouse,Mock())
        mouse.down.assert_not_called()
        s['gift']={'token':4}
        with self.assertRaises(AssertionError):clear_stock(lambda:s,Mock(),Mock(),mouse,Mock())
        mouse.down.assert_not_called()
    def test_parent_body_excludes_actual_dispensing_rectangle(self):
        row={'kind':'tbox','rect':[119,526,161,575],'childGrabs':[{'grab':[119,526,161,551]}]}
        self.assertEqual(pickup_point(row),[140,563])
        row['childGrabs']=[{'grab':[119,526,161,575]}]
        self.assertIsNone(pickup_point(row))
        row['kind']='toy'
        self.assertEqual(pickup_point(row),[140,550.5])
    def test_only_exact_authored_tip_gets_public_ok(self):
        for message,expected in [(TIP,True),('A native error occurred',False)]:
            page=Mock();dialogs=page.locator.return_value;dialogs.count.return_value=1;dialog=dialogs.first;dialog.locator.return_value.inner_text.return_value=message;button=dialog.get_by_role.return_value;button.count.return_value=1;record=Mock()
            self.assertEqual(dismiss_tip(page,record),expected)
            self.assertEqual(button.click.call_count,int(expected));self.assertEqual(record.call_count,int(expected))
    def test_recorded_case_occlusion_has_clear_horizontal_park(self):
        case={'token':1,'rect':[20,400,327,632],'handle':[110,380,220,400]}
        self.assertEqual(parking(case,[0,0,1020,718]),[693,20])
        self.assertIsNone(parking(case,[0,0,320,718]))
    def test_unrelated_props_are_recorded_but_do_not_forbid_parking(self):
        case={'token':1,'rect':[20,400,327,632],'handle':[133,400,214,425],'held':False}
        props=[{'token':2,'rect':[888,105,895,144]},{'token':3,'rect':[862,132,890,139]}]
        s={'case':case,'minute':59,'gift':None,'viewport':[0,0,1020,718],'obstacles':props}
        state=Mock(side_effect=[s,{'case':{**case,'held':True}},{'case':{**case,'rect':[693,400,1000,632]}}]);record=Mock();mouse=Mock()
        park_case(state,Mock(),Mock(),mouse,record)
        self.assertEqual(record.call_args_list[0].args[0]['obstacles'],props)
        self.assertEqual(record.call_args_list[0].args[0]['requestedOrigin'],[693,20])
        mouse.up.assert_called_once()
        state=Mock(side_effect=[s,{'case':{**case,'held':True}},{'case':case}])
        with self.assertRaisesRegex(AssertionError,'horizontal'):park_case(state,Mock(),Mock(),Mock(),Mock())
    def test_public_hold_drop_and_finally_release(self):
        case={'token':1,'rect':[20,400,327,632],'handle':[110,380,220,400],'held':False};s={'case':case,'minute':59,'gift':None,'viewport':[0,0,1020,718],'obstacles':[]}
        state=Mock(side_effect=[s,{'case':{**case,'held':True}},{'case':{**case,'rect':[693,20,1000,252]}}]);mouse=Mock();record=Mock()
        park_case(state,Mock(),Mock(),mouse,record);mouse.down.assert_called_once();mouse.up.assert_called_once();self.assertEqual(record.call_count,3)
        state=Mock(side_effect=[s,{'case':case}]);mouse=Mock()
        with self.assertRaises(AssertionError):park_case(state,Mock(),Mock(),mouse,Mock())
        mouse.up.assert_called_once()
    def test_cannot_park_after_gift_or_claim_occluded_drop(self):
        case={'token':1,'rect':[20,400,327,632],'handle':[110,380,220,400],'held':False};s={'case':case,'minute':59,'gift':{'token':2},'viewport':[0,0,1020,718],'obstacles':[]};mouse=Mock()
        with self.assertRaises(AssertionError):park_case(lambda:s,Mock(),Mock(),mouse,Mock())
        mouse.down.assert_not_called()
if __name__=='__main__':unittest.main()
