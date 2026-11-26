"""Reject incomplete visual coverage, not merely successful drag input."""
from base64 import b64encode
import json
from pathlib import Path
import re
import subprocess
import unittest

from tests.petz.native_case_motion_observer import accept,accept_native20,instrument,PANEL

DISPLAY = Path(__file__).resolve().parents[2] / 'web/petz/browser-frame-display.js'
DISPLAY_FIXTURE = r"""
const callbacks=new Map();let next=1,now=0;
const view={performance:{now:()=>now},
 requestAnimationFrame(callback){const id=next++;callbacks.set(id,callback);return id;},
 cancelAnimationFrame(id){callbacks.delete(id);},
 ImageData:class{constructor(data,width,height){Object.assign(this,{data,width,height});}},
};
const display=createBrowserFrameDisplay(view);
function flush(time){
 const [id,callback]=callbacks.entries().next().value;
 callbacks.delete(id);callback(time);
}
function canvas(events){
 const context={
  drawImage(source){events.push(['draw',source]);},
  putImageData(image){events.push(['compose',[...image.data]]);},
 };
 return {width:0,height:0,getContext(kind){assert.equal(kind,'2d');return context;}};
}
"""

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

    def run_display(self, scenario):
        source = instrument(DISPLAY.read_text(encoding='utf-8'))
        # The test serves a modified module without writing into the production web tree.
        source = re.sub(r"(?m)^(import .+ from )'(\.[^']+)';$",
                        lambda m: m[1] + json.dumps((DISPLAY.parent / m[2]).resolve().as_uri()) + ';', source)
        module = 'data:text/javascript;base64,' + b64encode(source.encode()).decode('ascii')
        script = ("import assert from 'node:assert/strict';\n"
                  f"import {{createBrowserFrameDisplay}} from {json.dumps(module)};\n"
                  + DISPLAY_FIXTURE + scenario)
        result = subprocess.run(['node', '--input-type=module'], input=script, capture_output=True,
                                encoding='utf-8', timeout=30)
        self.assertEqual(result.returncode, 0, result.stderr[-3000:])

    def test_direct_frame_observation_follows_latest_overlay_placement(self):
        self.run_display(r"""
const events=[],otherEvents=[],visible=canvas(events),other=canvas(otherEvents);
const backing={width:12,height:8},otherBacking={width:4,height:4};
const element={dataset:{caseSearch:'true'},style:{},hidden:true},camera={style:{},hidden:true};
const newer={seq:2,element,x:100,y:80,dx:-3,dy:1,hidden:false,styles:[]};
const stale={...newer,seq:1,x:999};
const cameraRecord={seq:1,element:camera,x:123,y:81,hidden:false,styles:[]};
const seen=[];
globalThis.__caseMotionObserve=(current,m,phase)=>{
 assert.equal(current,visible);assert.equal(phase,1);assert.equal(element.hidden,false);
 assert.equal(camera.hidden,false);assert.equal(camera.style.left,'123px');
 assert.equal(element.style.left,`${m.overlays[0].x}px`);
 assert.equal(element.style.top,'80px');
 seen.push([m.frame,m.overlays[0]]);
};
display.bind(backing,visible);display.bind(otherBacking,other);
display.overlay(backing,newer);display.overlay(backing,stale);display.overlay(backing,cameraRecord);
display.afterPresent(()=>assert.deepEqual(seen,[[1,newer]]));
flush(0);
assert.deepEqual(events,[['draw',backing]]);
assert.deepEqual(otherEvents,[['draw',otherBacking]]);
assert.equal(display.pending(),0);

const latest={...newer,seq:3,x:105};
display.overlay(backing,latest);flush(50);
assert.deepEqual(seen,[[1,newer]],'placing an overlay alone did not present a bitmap');
display.invalidate(backing);flush(100);
assert.deepEqual(seen,[[1,newer],[2,latest]]);

display.invalidate(backing);
const staleCallback=callbacks.values().next().value;
display.dispose();staleCallback(150);
assert.equal(callbacks.size,0);assert.equal(events.length,2);assert.equal(seen.length,2);
""")

    def test_worker_observation_follows_composition_and_skips_unchanged_phases(self):
        self.run_display(r"""
const events=[],visible=canvas(events),element={dataset:{caseSearch:'true'},style:{},hidden:true};
const camera={style:{},hidden:true};
const search={seq:2,element,x:100,y:80,dx:-4,dy:2,hidden:false,styles:[]};
const stale={...search,seq:1,x:999};
const cameraRecord={seq:1,element:camera,x:123,y:81,dx:-4,dy:2,hidden:false,styles:[]};
const source={width:2,height:1,closed:false,close(){this.closed=true;events.push(['close']);}};
const base=new Uint8ClampedArray([1,2,3,255,4,5,6,255]);
const patch={x:0,y:0,width:2,height:1,owner:new Uint16Array(2),layers:[]};
globalThis.__caseNativeFrameObserve=(current,bitmap)=>{
 assert.equal(current,visible);assert.equal(bitmap,source);assert.equal(source.closed,false);
 assert.deepEqual(events,[['draw',source]]);events.push(['native']);
};
const seen=[];
globalThis.__caseMotionObserve=(current,m,phase)=>{
 assert.equal(current,visible);assert.equal(m.frame,42);assert.deepEqual(m.overlays,[search]);
 assert.equal(source.closed,true);assert.deepEqual(events.at(-1),['compose',[...base]]);
 assert.equal(element.style.left,phase===0.5?'98px':'100px');
 assert.equal(camera.style.left,phase===0.5?'121px':'123px');
 seen.push(phase);
};
display.setFrameRate(40);
display.submit(visible,source,{patch,base},42,[search,stale,cameraRecord],false);
flush(10);assert.deepEqual(events.slice(0,3),[['draw',source],['native'],['close']]);
flush(19);assert.deepEqual(seen,[0.5]);
flush(30);assert.deepEqual(seen,[0.5,1]);
flush(51);assert.deepEqual(seen,[0.5,1]);assert.equal(display.pending(),0);
""")

    def test_served_observer_rejects_changed_or_duplicate_anchors(self):
        source=DISPLAY.read_text(encoding='utf-8')
        observed=instrument(source)
        with self.assertRaises(AssertionError):instrument(observed)
        anchor='  if(shownNew)frames++;'
        with self.assertRaises(AssertionError):instrument(source.replace(anchor,'  if(shownNew)++frames;'))
        with self.assertRaises(AssertionError):instrument(source.replace(anchor,anchor+'\n'+anchor))

if __name__=='__main__':unittest.main()
