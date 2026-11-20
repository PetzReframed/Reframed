"""Reject incomplete visual coverage, not merely successful drag input."""
import subprocess,unittest
from pathlib import Path
from tests.petz.native_case_motion_observer import accept,accept_native20,instrument,PANEL

class CaseMotionObserver(unittest.TestCase):
    def rows(self):
        return [{'frame':leg*10+frame,'leg':leg,'phase':0.5,'x':100,'y':80,'dx':-3,'dy':1,'left':99,'top':81,'camera':{'shown':True,'actual':[123,81,27,20],'expected':[123,81,27,20]},'panel':{'width':PANEL[0],'height':PANEL[1],'compared':PANEL[0]*PANEL[1],'mismatch':0}} for leg in (0,1) for frame in range(3)]

    def test_hidden_or_drifting_camera_zone_is_rejected(self):
        for change in ({'shown':False},{'actual':[122,81,27,20]}):
            rows=self.rows()
            rows[0]['camera'].update(change)
            with self.assertRaisesRegex(AssertionError,'camera zone'):accept(rows,40)

    def test_complete_frames_and_negative_js_rounding(self):
        accept(self.rows(),40)

    def test_missing_mismatching_and_partial_panel_are_rejected(self):
        for defect in ('missing','one-pixel','partial'):
            with self.subTest(defect=defect):
                rows=self.rows()
                if defect=='missing':del rows[0]['panel']
                elif defect=='one-pixel':rows[0]['panel']['mismatch']=1
                else:rows[0]['panel']['compared']-=1
                with self.assertRaises(AssertionError):accept(rows,40)

    def test_wrong_search_and_absent_moving_leg_are_rejected(self):
        for defect in ('search','missing-leg','stationary','too-few'):
            with self.subTest(defect=defect):
                rows=self.rows()
                if defect=='search':rows[0]['left']+=1
                elif defect=='missing-leg':rows=rows[:3]
                elif defect=='too-few':rows.pop()
                else:
                    for r in rows[3:]:r.update(dx=0,dy=0,left=100,top=80)
                with self.assertRaises(AssertionError):accept(rows,40)

    def test_duplicate_frames_and_missing_sixty_fps_phase_are_rejected(self):
        rows=self.rows()
        for r in rows:r['frame']=1
        with self.assertRaises(AssertionError):accept(rows,40)
        rows=self.rows()
        for r in rows:r.update(phase=1/3,left=98,top=81)
        with self.assertRaises(AssertionError):accept(rows,60)
        rows.extend([dict(r,phase=2/3,left=99,top=80) for r in rows])
        accept(rows,60)
        rows=[dict(r,phase=2/3,left=99,top=80) for r in rows]
        with self.assertRaises(AssertionError):accept(rows,60)

    def test_native20_requires_both_legs_and_complete_equal_pixels(self):
        rows=[{'leg':leg,'width':10,'height':10,'bytes':400,'mismatch':0} for leg in (0,1)]
        accept_native20(rows)
        for bad in ([],rows[:1],[dict(r,bytes=399) for r in rows],[dict(r,mismatch=1) for r in rows]):
            with self.assertRaises(AssertionError):accept_native20(bad)

    def test_direct_frame_observation_follows_latest_overlay_placement(self):
        source=(Path(__file__).resolve().parents[2]/'web/petz/browser-frame-presenter.js').read_text()
        source=instrument(source)
        body=source[source.index(' let __caseLastOverlay='):source.index(' function draw(visible,source){')]
        script=r"""
import assert from 'node:assert/strict';
const backing={},visible={},element={dataset:{caseSearch:'true'},style:{},hidden:true};
const newer={seq:2,element,x:100,y:80,dx:-3,dy:1,hidden:false,styles:[]},stale={...newer,seq:1,x:999};
const visibles=new Map([[backing,visible]]),pending=new Set([backing]),submitted=new Map(),motions=new Map(),overlaid=new WeakMap(),overlays=[{record:newer},{record:stale}],waiters=[];
let disposed=false,frame=1,frames=0,draws=0;const draw=(v,b)=>{assert.equal(v,visible);assert.equal(b,backing);draws++;},shown=()=>{},schedule=()=>{};
const seen=[];globalThis.__caseMotionObserve=(v,m,phase)=>{assert.equal(draws,1);assert.equal(element.style.left,'100px');assert.equal(element.style.top,'80px');assert.equal(element.hidden,false);assert.equal(v,visible);assert.equal(m.overlays[0],newer);assert.equal(phase,1);seen.push(m.frame);};
BODY
present(0);assert.deepEqual(seen,[1]);assert.equal(pending.size,0);
present(50);assert.deepEqual(seen,[1],'no observation when nothing directly presented');
disposed=true;pending.add(backing);present(100);assert.deepEqual(seen,[1]);assert.equal(draws,1,'a retired presenter cannot produce a camera or search observation');
""".replace('BODY',body)
        result=subprocess.run(['node','--input-type=module','-e',script],capture_output=True,text=True)
        self.assertEqual(result.returncode,0,result.stderr)

    def test_served_observer_rejects_changed_or_duplicate_anchors(self):
        source=(Path(__file__).resolve().parents[2]/'web/petz/browser-frame-presenter.js').read_text()
        observed=instrument(source)
        with self.assertRaises(AssertionError):instrument(observed)
        with self.assertRaises(AssertionError):instrument(source.replace('if(t>=1)motions.delete(visible);','if(t>1)motions.delete(visible);'))

if __name__=='__main__':unittest.main()
