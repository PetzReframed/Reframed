"""The Salon clothes closet's mouse wheel, name search and kind filter (port additions).

Port addition: scroll wheel support, a search and a category filter in the clothes
closet (Sprite_CClo, native-clothes-closet.js; the controls are browser-clothes-closet-filter.js).
Own server on a free port with PETZ_SKIP_PREGAME, real input on the production page, fresh browser
storage. The check makes what it needs: it adopts a pet in the Adoption Center (Pick A Pet, Adopt
Now), travels with it to the Salon through the Case's Go To, and there:
- the strip is shown with no click and has no button that opens or closes it. It fills the top of
  the cabinet's opening: its left and right edges are the posts' inner edges, found here in the
  game canvas (on the row of the shadow under the top rail, outward from the middle, the last
  shadow-dark pixels), to the pixel; its top is the first row under the crown; it is 23 pixels
  high and no pixel under it is wallpaper. Its fill is the canvas pixel of the top rail, its top
  and left edges the artwork's outline, its bottom and right edges the post's lit wood, and its
  field and list are sunk in the canvas pixel of the shadow, 3 pixels in from the strip on every
  side and 3 apart, the list as wide as its longest kind needs; 1:1 pictures of the cabinet's
  top are kept for review (fit-*.png);
- the wheel over the shelves scrolls one column a notch (down to later garments) and does nothing
  elsewhere; at either end, by the wheel and by the held arrows alike, the shelves stay full (the
  original ran three and four bare columns further: petz/world/bugs/original/clothes-closet-scrolls-into-empty-shelves.md), and the arrow that can move
  nothing is not drawn;
- typing a name shows only the matching garments; a kind shows only that kind; both together
  apply; nothing matching shows the empty shelves with the "no clothes match" line; the wheel
  scrolls the filtered garments in their own column; the closet's rows, their order, its own scroll
  column and the saved list never change;
- every kind in the list is shown page by page, with a picture of each page for review, and one
  garment of it is taken out: its own ClothingInfo rows (the game's parse of the module, Clot +8
  and +14) carry slots that kind may hold; it goes back on the shelves (GetDropTest 2 -> Host +14);
  the Jones Knife is an accessory and no hat;
- a garment found through the search (Pink Sweater) is taken out, put on the adopted pet (a flat
  row with that file), clicked off again and put back on the shelves;
- Escape empties the field and the list, gives the keys back to the game and restores the exact
  earlier view; the clear button empties the field alone; the strip stays;
- at night (Cheat Options > Rooms > Time of day) the strip has the night backdrop's colours, again
  equal to the canvas, and other than by day; back to day they return;
- in a narrower window (the game picture scaled) the strip is scaled with it, still hanging from
  the cabinet's top edge at the cabinet's width;
- leaving the Salon hides the strip and clears the query; back in the Salon it shows, unfiltered.
Phone sizes (a second, touch profile at 390 by 844, then 844 by 390, straight to the Salon): the
bar stands on the cabinet's top edge, 52 pixels high, as wide as the whole cabinet (found in the
canvas: the first wall pixel left and right of it on the top rail's row) and never beyond it,
inside the screen; the field and the list are targets of at least 44 pixels with 16-pixel
text; the query works; in the phone zoom it grows with the picture.
Deployment keys (their own servers): closet.search hidden leaves the list alone in the strip;
closet.category disabled leaves the field; closet hidden leaves no strip and no filter, and the
wheel still scrolls. There the closet's scroll sound (CaseButt01 in the game's sound cache) is
watched: a press of the closet's arrow plays it, and eight wheel notches, sampled twelve times
each right after the notch, never do.
Screenshots and result.json go to --out (a new folder). Default worker runtime; --runtime main
pins the main thread."""
import argparse, json, sys, threading, time
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(ROOT))
from playwright.sync_api import sync_playwright
from server.shared.server import handler_for, PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_salon_towel import activated_start
from tests.petz.check_browser_native_photo_formats import adopt
from tests.petz.built_pets import names as test_pet_names
from tests.petz.check_browser_native_options import menu
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_dressing import WORN, HELD, PAGE

# The EXE's clothing slot table (ClothingInfo +4 is the index + 1) and the slots a kind may hold.
SLOTS = ['Shirt', 'Pant', 'Sock_FrontL', 'Sock_FrontR', 'Sock_BackL', 'Sock_BackR', 'Tail', 'Hat', 'Hat2', 'NoseThing', 'NoseThing2',
         'Glasses', 'EarringL', 'EarringR', 'EarringL2', 'EarringR2', 'Pant_Long']
SMALL = {'NoseThing', 'NoseThing2', 'EarringL', 'EarringR', 'EarringL2', 'EarringR2'}
HOLDS = {'hats': {'Hat', 'Hat2'}, 'glasses': {'Glasses'}, 'face': SMALL, 'shirts': {'Shirt'}, 'pants': {'Pant', 'Pant_Long'},
         'socks': {s for s in SLOTS if s.startswith('Sock_')}, 'accessories': SMALL | {'Hat', 'Hat2', 'Tail'}, 'other': set()}
ORDER = ['hats', 'glasses', 'face', 'shirts', 'pants', 'socks', 'accessories', 'other']
LABEL = {'hats': 'Hats and headwear', 'glasses': 'Glasses', 'face': 'Noses and beards', 'shirts': 'Shirts', 'pants': 'Pants',
         'socks': 'Socks and mittens', 'accessories': 'Accessories', 'other': 'Other'}
# The bundle's closet: the 189 listed garments by kind (tests/petz/native-clothes-closet-stock-original.test.mjs pins every module).
LISTED = {'hats': 64, 'glasses': 9, 'face': 6, 'shirts': 50, 'pants': 39, 'socks': 17, 'accessories': 4}
WHERE = {'Jones Knife ArabHost': 'accessories', 'Sheriff Badge': 'accessories', 'Spur Left WestHost': 'accessories', 'Sphinx Beard ArabHost': 'face', 'Santa Beard': 'face',
         'Clown Nose': 'face', 'Mustache WestHost': 'face', 'Eye Patch': 'glasses', 'Blue Mittens': 'socks', 'Lion Mane': 'hats', 'Pink Bow': 'hats', 'Lion Pants': 'pants', 'Red Vest': 'shirts'}
HEIGHT = 23
STATE = r"""async(R,C,G)=>{const{nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js'),{clothesClosetCategory,clothesClosetRowClothing,clothesClosetArt}=await import('/petz/browser-clothes-closet-filter.js');
 const{world:w,heap:h,windows}=R.owners,sh=w.getShlGlobals(),client=windows.clientElement(sh.field540),b=client.getBoundingClientRect();
 const a=w.global66ab98,s=a.execution,t=x=>String.fromCharCode(...x.subarray(0,x.indexOf(0))),n=s.field3ca4.field4,rows=nativeLoadInfoRows(s.field3ca4.field0),rect=r=>[r.field0,r.field4,r.field8,r.fieldc];
 const words=(p,count,size)=>{const k=h.bytes(p,0,count*size),d=new DataView(k.buffer,k.byteOffset,k.length);return Array.from({length:count*size/4},(_,i)=>d.getInt32(i*4,true));};
 const flat=words(s.field3d00.field0,s.field3d00.field4,16),cells=Array.from({length:s.field3d00.field4},(_,i)=>flat.slice(i*4,i*4+4));
 const f=w.nativeClothesClosetFilter,view=f?f.view(a):null,column=view?view.column:s.field3ccc,count=view?view.count:n;
 const shown=cells.map((_,i)=>{const at=s.field3cf4*column+i;return at>=0&&at<count?(view?view.rows[at]:at):-1;});
 G.closetKinds??=Array.from({length:n},(_,i)=>clothesClosetCategory(clothesClosetRowClothing(w,rows[i])));
 return{tick:sh.field368,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},names:Array.from({length:n},(_,i)=>t(rows[i].field102)),paths:Array.from({length:n},(_,i)=>t(rows[i].field202)),kinds:G.closetKinds,
  column:s.field3ccc,columns:s.field3cf0,perColumn:s.field3cf4,sizeA:rect(s.field3ce0),inventory:rect(s.field3cd0),buttons:[rect(s.field3c60),rect(s.field3c70)],cells,shown,cooldowns:words(s.field3d0c.field0,s.field3d0c.field4,4),art:clothesClosetArt(w,s.field3ce0),
  wheel:w.nativeMouseWheelDelta|0,filter:f===undefined?null:{text:f.text(),category:f.category(),level:f.level(),view:view&&{column:view.column,last:view.last,count:view.count,rows:[...view.rows]}}};}"""
LIST = r"""async R=>{const{createNativeOptionStorage}=await import('/petz/native-option-storage.js');const{world:w,heap:h}=R.owners,raw=h.registerStackStorage(new Uint8Array(4));try{createNativeOptionStorage(w).read(w.global6658d0,"Clothes Closet's ListSize",raw,4,3,0);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}finally{h.releaseStackStorage(raw);}}"""
UI = """()=>{const root=document.querySelector('[data-closet-filter=true]');if(!root)return null;const q=k=>root.querySelector(`[data-closet-filter-${k}=true]`),box=e=>{if(!e||!e.getClientRects().length)return null;const r=e.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom];};
 const size=e=>e&&e.getClientRects().length?parseFloat(getComputedStyle(e).fontSize)*e.getBoundingClientRect().height/e.offsetHeight:null;
 const bar=q('bar'),field=q('field'),edit=field?.querySelector('input')??null,kind=q('kind'),select=kind?.querySelector('select')??null,hint=q('empty'),c=getComputedStyle(bar),look=e=>{const s=getComputedStyle(e);return{background:s.backgroundColor,color:s.color,edges:[s.borderTopColor,s.borderLeftColor,s.borderBottomColor,s.borderRightColor]};};
 // The widest kind name in the list's own font against the room the list has for it.
 const fits=select&&(()=>{const s=getComputedStyle(select),m=document.createElement('canvas').getContext('2d');m.font=`${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;return[Math.max(...[...select.options].map(o=>m.measureText(o.textContent).width)),select.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)];})();
 return{hidden:root.hidden,viewport:[innerWidth,innerHeight],openers:[...root.querySelectorAll('button')].filter(b=>b.dataset.closetFilterClear!=='true').length,
  bar:{rect:box(bar),filter:c.filter,...look(bar)},
  edit:edit&&{rect:box(edit),value:edit.value,focused:document.activeElement===edit,text:size(edit),control:field.dataset.uiControl,...look(edit)},clear:box(q('clear')),
  select:select&&{rect:box(select),value:select.value,focused:document.activeElement===select,text:size(select),options:[...select.options].map(o=>[o.value,o.textContent]),control:kind.dataset.uiControl,fits,...look(select)},
  hint:{rect:box(hint),text:hint.textContent,size:size(hint),background:getComputedStyle(hint).backgroundColor}};}"""
# Game canvas pixels (the canvas has the game picture alone, never the page's controls): [x0, x1, y] in client pixels.
CANVAS = """([x0,x1,y])=>{const root=document.querySelector('[data-closet-filter=true]'),host=(root?.parentElement)??document.querySelector('[data-native-window-class] canvas').parentElement,canvas=[...host.querySelectorAll('canvas')].find(c=>c.offsetWidth>0),d=canvas.getContext('2d').getImageData(x0,y,x1-x0,1).data;
 return Array.from({length:x1-x0},(_,i)=>[d[i*4],d[i*4+1],d[i*4+2]]);}"""
# The keyboard is the game's: the focused element is the game window's and none of the strip's controls.
GAME_FOCUSED = "()=>document.activeElement?.closest?.('[data-native-window-class]')!==null&&!document.activeElement.closest('[data-closet-filter]')"
BUSY = "()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
# The room's day and night state (Area +690 +14, a pending fade +9c4) and the brightness level the strip has.
NIGHT = "R=>{const{world:w,heap:h}=R.owners,a=w.global66a820;return{night:a.field690?h.bytes(a.field690,0x14,1)[0]:null,backdrop:a.field6a4,pending:a.field9c4,level:w.nativeClothesClosetFilter.level()};}"
# Every pet in the room (Adopt Now may bring a second one): its rectangle in page pixels and its worn flat garments
# (file, slot, and each masked ball's page point), and the Case's rectangle.
PETS = """async R=>{const {createNativeLnzClothingConstruction,nativeLnzClothingAllocationView}=await import('/petz/native-lnz-clothing-construction.js');""" + PAGE + """
 const {world,manager}=R.owners,area=world.global66a820,text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),k=createNativeLnzClothingConstruction(world),bounds=r=>{const a=page(r[0],r[1]),b=page(r[2],r[3]);return[a.x,a.y,b.x,b.y];};
 const pets=manager.actors.slice(0,manager.actorCount).filter(a=>{try{const id=a.execution.field3694&65535;return id>=3000&&id<4000&&a.execution.field3b64===area;}catch(e){return false;}}).map(p=>{
  const s=p.execution,ballz=s.field3080,c=nativeLnzClothingAllocationView(s.field4b64.field462c),pose=world.getFrameGeometryPose(p,ballz,0x31b8),flat=[];
  for(let i=0;i<c.field4;i++){const r=k.vectorEntry(c,0,'flat',i),balls=[];for(let j=0;j<r.fielde4;j++){const ball=k.vectorEntry(r,0xe0,'part',j).field0,q=pose.points[ball];if(c.field18[ball]===1)balls.push(page(q[0]-pose.bounds.left+s.field140,q[1]-pose.bounds.top+s.field144));}
   flat.push({bound:r.fieldc8===ballz,category:r.field4,file:text(r.field8),balls});}
  return{rect:bounds([s.field140,s.field144,s.field148,s.field14c]),flat};});
 const suitcase=world.global66ab54.execution;return{pets,caseRect:bounds([suitcase.field140,suitcase.field144,suitcase.field148,suitcase.field14c])};}"""
# The held garment's own ClothingInfo slots (Clot +8 the dog's vector, +14 the cat's; ClothingInfo +4).
HELD_SLOTS = """async R=>{const{nativeGarmentClot,nativeGarmentClothingInfo}=await import('/petz/native-garment-sprite.js'),{nativeRuntimeMemoryFor}=await import('/shared/native-runtime-memory.js');const{world,manager}=R.owners;
 const g=manager.actors.slice(0,manager.actorCount).find(a=>{try{return a&&a.execution.field0?.module?.container?.startsWith('Clothes/')&&a.execution.field3c38===world.global66a338;}catch(e){return false;}});if(!g)return null;
 const c=nativeGarmentClot(g),slots=[];for(const v of[c.dog,c.cat])for(let i=0;i<v.field4;i++)slots.push(nativeGarmentClothingInfo(nativeRuntimeMemoryFor(v.field0).readPointer(v.field0,i*4)).field4);
 return{module:g.execution.field0.module.container,slots};}"""
# The closet's scroll sound (CaseButt01, sound 0 of the Case's sound list) in the game's sound cache: is its buffer playing?
SOUND = r"""async R=>{const{nativeSoundCacheStorage}=await import('/petz/native-sound-cache-storage.js');const{world:w,audio}=R.owners,c=nativeSoundCacheStorage(w.getNativeSoundMixerGlobals()),rows=[];
 for(let i=0;i<c.count;i++){const row=c.slots[i],name=String(row.field0).toLowerCase();if(!name.includes('casebutt'))continue;let playing=null;try{playing=audio.inspect(row.field120).playing;}catch(e){}rows.push({name:name.slice(name.lastIndexOf('\\')+1),playing});}
 return rows;}"""

def serve(hidden=(), disabled=()):
    base = handler_for(load_project_assets(), runtime_config={'hidden': list(hidden), 'disabled': list(disabled), 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args):
            pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


class Game:
    """One page in the Salon, with the closet's state and the strip's controls."""

    def __init__(self, context, origin, runtime, out, label, pet=None):
        self.out, self.label, self.runtime, self.resent = out, label, runtime, 0
        self.page, self.errors, self.poll, self.tick = activated_start(context, origin, runtime)
        assert ('worker' if application_worker(self.page) else 'main') == runtime
        self.adopted = adopt(self.page, self.poll, self.tick, pet) if pet else None
        # With a pet the game is in the Family Room and the Case travels; without one the Adoption Center's Go To does.
        travel(self.page, self.poll, self.tick, *(('global66ab54', 0x3ca4) if pet else ('global66aacc', 0x3c90)), 'Salon')
        self.wait(40); assert native(self.page, AREA) == 'Salon'
        self.edit = self.page.locator('[data-closet-filter-field=true] input')
        self.select = self.page.locator('[data-closet-filter-kind=true] select')
        self.clear = self.page.locator('[data-closet-filter-clear=true]')

    def wait(self, n):
        self.poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', self.tick() + n, timeout=600)

    def state(self):
        return native(self.page, STATE)

    def ui(self):
        return self.page.evaluate(UI)

    def log(self, stage, **data):
        print(json.dumps({'stage': stage, 'label': self.label, 'runtime': self.runtime, **data}), flush=True)

    def fit(self, name, s):
        """A 1:1 picture of the cabinet's top with the strip, for judging the fit by eye."""
        a, t = s['sizeA'], s['transform']; x0, y0 = t['left'] + (a[0] - 40) * t['sx'], t['top'] + (a[1] - 150) * t['sy']
        self.page.screenshot(path=str(self.out / f'fit-{name}-{self.runtime}.png'), clip={'x': max(0, x0), 'y': max(0, y0), 'width': (a[2] - a[0] + 90) * t['sx'], 'height': 210 * t['sy']})

    def shot(self, name, s=None):
        """The page, or with a closet state the wardrobe alone (the cabinet, its pediment and the strip)."""
        clip = None
        if s:
            a, t = s['sizeA'], s['transform']; x0, y0 = t['left'] + (a[0] - 30) * t['sx'], t['top'] + (a[1] - 95) * t['sy']
            clip = {'x': max(0, x0), 'y': max(0, y0), 'width': (a[2] - a[0] + 80) * t['sx'], 'height': (a[3] - a[1] + 150) * t['sy']}
        self.page.screenshot(path=str(self.out / f'{name}-{self.runtime}.png'), **({'clip': clip} if clip else {}))

    def screen(self, s, x, y):
        t = s['transform']; return t['left'] + x * t['sx'], t['top'] + y * t['sy']

    def to(self, x, y, steps=4):
        self.page.mouse.move(*self.screen(self.state(), x, y), steps=steps); self.wait(2)

    def cell_point(self, s, i):
        """A point of cell i that takes a press: inside the cell and the inventory rectangle, on the thumbnail's row."""
        c, inv = s['cells'][i], s['inventory']
        return (max(c[0], inv[0]) + min(c[2], inv[2])) // 2, c[3] - 25

    def settle(self, check, what, updates=40):
        """The closet state once check(state) holds (the query is applied by the closet's next input)."""
        for _ in range(updates):
            s = self.state()
            if check(s): return s
            self.wait(1)
        u = self.ui(); raise AssertionError({'waiting': what, 'state': {k: s[k] for k in ('column', 'shown', 'filter', 'wheel')}, 'page': u and {'field': u['edit'] and u['edit']['value'], 'list': u['select'] and u['select']['value']}})

    def notch(self, n=1):
        """n wheel notches toward the user (n < 0: away), one event each: Chromium gives a synthesized wheel event
        a wheelDeltaY of 120 whatever its pixel delta."""
        for _ in range(abs(n)): self.page.mouse.wheel(0, 100 if n > 0 else -100)
        self.wait(3)

    def wheel_to(self, target, view=False):
        """Wheel the closet (or, with view, the filtered garments) to a column. A wheel event that did not reach the game
        (seen in the worker runtime while other browser checks loaded the machine) is sent again and counted in resent;
        the column never moves further than the notches sent."""
        read = lambda s: s['filter']['view']['column'] if view else s['column']
        for _ in range(8):
            s = self.state(); now = read(s)
            if now == target: return s
            self.notch(target - now)
            for waited in range(40):
                s = self.state(); here = read(s); assert min(now, target) <= here <= max(now, target), (now, target, here)
                if here == target: return s
                self.wait(1)
            self.resent += 1
        raise AssertionError({'wheeling to': target, 'column': read(self.state())})

    def query(self, text=None, kind=None):
        if text is not None:
            self.edit.click(); self.page.keyboard.press('Control+A'); self.page.keyboard.press('Delete')
            if text: self.page.keyboard.type(text)
        if kind is not None: self.select.select_option(kind)
        want = lambda s: s['filter'] and (text is None or s['filter']['text'] == text) and (kind is None or s['filter']['category'] == kind)
        return self.settle(want, {'text': text, 'kind': kind}, updates=240)  # typed keys reach a busy worker one event at a time

    def cabinet(self, s):
        """The cabinet's ends on its top rail's row, found in the game canvas by this check's own rule: outward from the
        closet's rectangle, the first pixel that is wallpaper by day (its dimmest stripe sums to about 500 over the
        three channels, the cabinet's brightest wood to about 280 and its outline to far less: 390 parts them)."""
        a = s['sizeA']; x0 = a[0] - 60; row = self.page.evaluate(CANVAS, [x0, a[2] + 60, a[1] + 1])
        wall = lambda p: p[0] + p[1] + p[2] > 390
        left = next(x for x in range(a[0] - 1, x0 - 1, -1) if wall(row[x - x0])) + 1; right = next(x for x in range(a[2], a[2] + 60) if wall(row[x - x0]))
        return left, right

    def pixel(self, x, y):
        r, g, b = self.page.evaluate(CANVAS, [x, x + 1, y])[0]; return f'rgb({r}, {g}, {b})'

    def opening(self, s):
        """The posts' inner edges, found in the game canvas by this check's own rule: on the row of the shadow under
        the top rail, outward from the middle, the last pixels as dark as the shadow (by day the shadow and the posts'
        inner outlines sum to under 70 over the three channels and the posts' wood to over 110: 90 parts them)."""
        a = s['sizeA']; y = a[1] + 5; row = self.page.evaluate(CANVAS, [a[0], a[2], y]); middle = (a[0] + a[2]) // 2; dark = lambda x: sum(row[x - a[0]]) < 90
        assert dark(middle), row[middle - a[0]]
        left = next(x for x in range(middle, a[0], -1) if not dark(x - 1)); right = next(x for x in range(middle, a[2]) if not dark(x))
        return left, right

    def strip(self, s, u, standing=False, ends=None):
        """The strip against the cabinet as drawn. Hanging: its left and right edges are the posts' inner edges to the
        pixel, its top the first row under the crown (the row above is the crown's dark underside), and no pixel under
        it is wallpaper. Standing (phone mode): the bar's foot is that row and its ends are the cabinet's own, within a
        pixel and never beyond. ends: the edges found by day, for the night picture."""
        a, r, t = s['sizeA'], u['bar']['rect'], s['transform']
        if standing:
            left, right = self.cabinet(s); (x0, y0), (x1, _) = self.screen(s, left, a[1]), self.screen(s, right, a[1])
            assert abs(r[0] - x0) <= 1 and abs(r[2] - x1) <= 1 and r[0] >= x0 - 0.01 and r[2] <= x1 + 0.01 and abs(r[3] - y0) <= 1, (r, x0, x1, y0)
            assert (s['art']['outerLeft'], s['art']['outerRight']) == (left, right), (s['art'], left, right)
            return left, right
        left, right = ends or self.opening(s); (x0, y0), (x1, y1) = self.screen(s, left, a[1]), self.screen(s, right, a[1] + HEIGHT)
        assert max(abs(r[0] - x0), abs(r[2] - x1), abs(r[1] - y0), abs(r[3] - y1)) <= 0.5 * max(1, t['sx']), (r, x0, y0, x1, y1)
        assert (s['art']['left'], s['art']['right']) == (left, right) and a[0] < left < right < a[2], (s['art'], left, right, a)
        if not ends:
            under = [self.page.evaluate(CANVAS, [left, right, y]) for y in range(a[1] - 1, a[1] + HEIGHT)]
            assert max(sum(p) for p in under[0]) < 130 and sum(map(sum, under[2])) > 1.5 * sum(map(sum, under[0])), 'the row above the strip is not the crown\'s dark underside'
            assert all(sum(p) <= 390 for row in under[1:] for p in row), 'wallpaper under the strip'
        return left, right

    def colours(self, s, u):
        """The strip's colours are the game canvas's: the top rail's wood (its fill), the outline (top and left edges),
        the left post's lit wood (bottom and right edges) and the shadow under the rail (the field and the list)."""
        a = s['sizeA']; middle = (a[0] + a[2]) // 2
        frame, rail, inset, line = self.pixel(a[0] + 8, a[1] + 8), self.pixel(middle, a[1] + 1), self.pixel(middle, a[1] + 5), self.pixel(middle, a[1] + 3)
        assert (u['bar']['background'], u['bar']['edges'], u['hint']['background']) == (rail, [line, line, frame, frame], rail), (u['bar'], rail, line, frame)
        for control in (u['edit'], u['select']):
            if control: assert (control['background'], control['edges']) == (inset, [line, line, frame, frame]) and control['color'] not in (frame, rail, inset, line), (control, inset, line, frame)
        return {'frame': frame, 'rail': rail, 'inset': inset, 'line': line, 'text': (u['edit'] or u['select'])['color']}

    def time_of_day(self, mode):
        """Cheat Options > Rooms > Time of day, then the end of the room's fade; the brightness levels the strip had."""
        page = self.page; menu(page, '^Cheat Options'); panel = page.locator('[data-browser-options="cheat"]'); panel.wait_for(state='visible'); self.poll(BUSY)
        panel.get_by_role('tab', name='Rooms', exact=True).click(); panel.get_by_label('Time Of Day', exact=True).select_option(mode); self.poll(BUSY)
        assert panel.locator('[role=alert]').inner_text() == ''; panel.get_by_role('button', name='Close window', exact=True).click(); panel.wait_for(state='detached'); page.mouse.move(5, 5)
        until, levels = time.monotonic() + 120, set()
        while True:
            last = native(page, NIGHT); levels.add(last['level'])
            if last['level'] == 8 and last['night'] == (1 if mode == 'night' else 0) and last['pending'] == 0 and len(levels) > 1: break
            assert time.monotonic() < until, ('the fade did not end', mode, last); page.wait_for_timeout(40)
        page.wait_for_timeout(800); self.wait(4); return sorted(levels)


def expected(s, text='', kind=''):
    return [i for i, name in enumerate(s['names']) if text.lower() in name.lower() and (kind == '' or s['kinds'][i] == kind)]


def shown(rows, column, cells=15, per=3):
    return [rows[per * column + i] if 0 <= per * column + i < len(rows) else -1 for i in range(cells)]


def inside(rect, viewport):
    return rect[0] >= -0.5 and rect[1] >= -0.5 and rect[2] <= viewport[0] + 0.5 and rect[3] <= viewport[1] + 0.5


def desktop(browser, origin, runtime, out):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); result = {}
    try:
        g = Game(context, origin, runtime, out, 'desktop', pet=test_pet_names()['adopted']); page = g.page
        s = g.state(); total = len(s['names']); stored = native(page, LIST); result['rows'] = total; result['adopted'] = g.adopted
        assert total >= 15 and s['columns'] == 5 and s['perColumn'] == 3 and len(s['cells']) == 15, s
        assert s['filter']['view'] is None and (s['filter']['text'], s['filter']['category']) == ('', ''), s['filter']
        counts = {k: s['kinds'].count(k) for k in ORDER}; result['kinds'] = counts; g.log('salon', rows=total, kinds=counts, column=s['column'])
        assert sum(counts.values()) == total and (total != 189 or counts == {**LISTED, 'other': 0}), counts
        for name, kind in WHERE.items():
            if name in s['names']: assert s['kinds'][s['names'].index(name)] == kind, (name, s['kinds'][s['names'].index(name)])
        names, paths = s['names'], s['paths']

        # The strip is there with no click, on the cabinet and in its colours; nothing opens or closes it.
        u = g.ui(); a = s['sizeA']
        assert u and not u['hidden'] and u['openers'] == 0 and u['bar']['rect'] and u['edit']['rect'] and u['select']['rect'] and u['hint']['rect'] is None and not u['edit']['focused'], u
        left, right = g.strip(s, u); day = g.colours(s, u); r = u['bar']['rect']
        assert r[3] - r[1] == HEIGHT and all(v == int(v) for v in r) and u['bar']['filter'] == 'none', u['bar']
        # The field and the list: one height, 3 pixels in from the strip on every side and 3 apart (the field's left and
        # the list's right mirror each other), on whole pixels; the list as wide as its longest kind needs.
        e, k = u['edit']['rect'], u['select']['rect']
        assert [e[0] - r[0], e[1] - r[1], r[3] - e[3], k[1] - r[1], r[3] - k[3], r[2] - k[2], k[0] - e[2]] == [3] * 7 and all(v == int(v) for v in e + k) and u['clear'][2] <= e[2], (r, e, k)
        assert u['select']['fits'][0] <= u['select']['fits'][1] + 0.5 and u['select']['fits'][1] - u['select']['fits'][0] < 12, u['select']['fits']
        assert u['select']['options'] == [['', 'All clothes']] + [[kind, LABEL[kind]] for kind in ORDER if counts[kind]], u['select']['options']
        assert (u['edit']['control'], u['select']['control']) == ('closet.search', 'closet.category')
        result['strip'] = {'closet': a, 'opening': [left, right], 'bar': [round(v, 1) for v in r], 'colours': day, 'kindWidth': u['select']['fits']}; g.log('strip', **result['strip'])
        g.shot('page'); g.shot('strip', s); g.fit('desktop', s)

        # The wheel: one column a notch, toward the user to later garments; nothing elsewhere.
        first, last = 0, max(0, -(-total // 3) - s['columns']); middle = ((a[0] + a[2]) // 2, (a[1] + a[3]) // 2); start = s['column']
        assert first < start < last, (first, start, last)
        yellow = lambda rect: (lambda p: p[0] > 170 and p[1] > 140 and p[2] < 130)(page.evaluate(CANVAS, [(rect[0] + rect[2]) // 2, (rect[0] + rect[2]) // 2 + 1, (rect[1] + rect[3]) // 2])[0])
        arrows = lambda s: [yellow(s['buttons'][0]), yellow(s['buttons'][1])]
        g.to(*middle); g.notch(); s = g.settle(lambda s: s['column'] == start + 1, 'one notch down')
        assert s['shown'] == shown(list(range(total)), start + 1) and arrows(s) == [True, True], (s['shown'], arrows(s))
        g.notch(-1); s = g.settle(lambda s: s['column'] == start, 'one notch up')
        g.wheel_to(start + 3); g.wheel_to(start)
        g.to(300, 600); g.notch(2); g.wait(4); s = g.state(); assert s['column'] == start and s['wheel'] == 0, (s['column'], s['wheel'])
        # The ends (corrected: the original went on to columns -3 and 62, bare shelves): by the wheel and by the held arrow
        # the shelves stay full at column 0 and at the column that shows the last garment in the last place, and the arrow
        # that can move nothing is gone.
        ends = {}
        for b, end, turn in ((0, first, -1), (1, last, 1)):
            g.to(*middle); s = g.wheel_to(end)
            g.notch(turn); g.wait(4); s = g.state(); assert s['column'] == end and -1 not in s['shown'][:12] and s['shown'] == shown(list(range(total)), end), (end, s['shown'])
            g.to(300, 600); g.wait(4); assert arrows(s) == [b == 1, b == 0], (end, arrows(s)); g.shot(f'end-{"left" if b == 0 else "right"}', s)
            g.to(*middle); s = g.wheel_to(end - turn * 3)
            rect = s['buttons'][b]; g.to((rect[0] + rect[2]) // 2, (rect[1] + rect[3]) // 2); page.mouse.down(); g.wait(30); page.mouse.up(); g.wait(4)
            s = g.state(); ends[end] = s['column']; assert ends[end] == end and s['shown'] == shown(list(range(total)), end), (ends, s['shown'])
        result['wheel'] = {'start': start, 'first': first, 'last': last, 'arrowEnds': ends, 'original': [2 - s['columns'], total // 3 - 1]}; g.log('wheel', **result['wheel'])
        g.to(*middle); before = g.wheel_to(start)

        # A name narrows the shelves; the closet's rows, order, column and saved list stay.
        g.edit.click(); page.keyboard.type('SweAter'); rows = expected(before, 'sweater')
        s = g.settle(lambda s: s['filter']['text'] == 'SweAter', 'the typed name'); assert len(rows) > 6
        assert s['filter']['view'] == {'column': 0, 'last': max(0, -(-len(rows) // 3) - 5), 'count': len(rows), 'rows': rows} and s['shown'] == shown(rows, 0), (s['filter'], s['shown'])
        assert (s['names'], s['paths'], s['column'], native(page, LIST)) == (names, paths, start, stored)
        assert all('sweater' in names[i].lower() for i in rows) and g.ui()['edit']['focused']
        g.shot('search', s); result['search'] = {'text': 'SweAter', 'shown': [names[i] for i in rows]}
        # The wheel scrolls the filtered garments in their own column, to its last and no further.
        end = s['filter']['view']['last']; assert end >= 1, end
        g.to(*middle); g.notch(); s = g.settle(lambda s: s['filter']['view']['column'] == 1, 'a filtered notch'); assert s['shown'] == shown(rows, 1) and s['column'] == start
        s = g.wheel_to(end, view=True); g.notch(2); g.wait(4); s = g.state(); assert s['filter']['view']['column'] == end and s['shown'] == shown(rows, end) and s['shown'][-3:] != [-1, -1, -1]
        g.to(300, 600); g.wait(4); assert arrows(s) == [True, False], arrows(s); g.shot('end-filtered', s); g.to(*middle)
        g.wheel_to(0, view=True)
        # A click elsewhere takes the keyboard and changes nothing.
        g.to(300, 600); page.mouse.down(); g.wait(2); page.mouse.up(); g.wait(4); u = g.ui(); assert u['bar']['rect'] and u['edit']['value'] == 'SweAter' and not u['edit']['focused'], u

        # A name and a kind together; nothing matching: empty shelves and the line, no error.
        s = g.query(text='red', kind='shirts'); rows = expected(before, 'red', 'shirts')
        assert s['filter']['view']['rows'] == rows and rows and all('red' in names[i].lower() and before['kinds'][i] == 'shirts' for i in rows), (s['filter'], rows)
        assert len(rows) < len(expected(before, 'red')) and len(rows) < counts['shirts']
        result['both'] = {'text': 'red', 'kind': 'shirts', 'shown': [names[i] for i in rows]}
        s = g.query(text='zzzz'); g.wait(3); u = g.ui(); inv = s['inventory']
        assert s['filter']['view']['count'] == 0 and s['shown'] == [-1] * 15, s['filter']
        centre = g.screen(s, (inv[0] + inv[2]) // 2, (inv[1] + inv[3]) // 2); h = u['hint']
        assert h['rect'] and h['text'] == 'No clothes match' and abs((h['rect'][0] + h['rect'][2]) / 2 - centre[0]) <= 1 and abs((h['rect'][1] + h['rect'][3]) / 2 - centre[1]) <= 1, (h, centre)
        g.shot('empty', s)
        for i in (3, 7): g.to(*g.cell_point(s, i)); page.mouse.down(); g.wait(3); assert native(page, HELD) is None; page.mouse.up(); g.wait(2)
        # The clear button empties the field alone and gives the keys back.
        g.clear.click(); s = g.settle(lambda s: s['filter']['text'] == '', 'the clear button'); g.wait(3); u = g.ui()
        assert u['hint']['rect'] is None and u['edit']['value'] == '' and u['select']['value'] == 'shirts' and s['filter']['view']['rows'] == expected(before, '', 'shirts') and page.evaluate(GAME_FOCUSED), u

        def put_back():
            """Carry what the cursor holds over the shelves and release it there: the closet deletes it. A garment that
            fell instead (a pet in the way, a release too early) is picked up and carried again."""
            for attempt in range(4):
                g.to((inv[0] + inv[2]) // 2, (inv[1] + inv[3]) // 2, steps=8); g.wait(6); page.mouse.up(); g.wait(12); w = native(page, WORN)
                if native(page, HELD) is None and all(x['deleted'] for x in w['garments']): return attempt + 1
                loose = next((x for x in w['garments'] if x['deleted'] == 0 and not x['held'] and x['point']), None)
                if loose: page.mouse.move(loose['point']['x'], loose['point']['y'], steps=4); g.wait(2); page.mouse.down(); g.wait(6)
            raise AssertionError(('the garment did not go back on the shelves', native(page, WORN)['garments'], native(page, HELD)))

        # Each kind: every page of it is pictured for review; one garment (column 1's top cell when there is one)
        # comes out, the game's own parse of it carries slots that kind may hold, and it goes back on the shelves.
        taken = {}
        for kind in [k for k in ORDER if counts[k]]:
            s = g.query(kind=kind); rows = expected(before, '', kind); assert s['filter']['view']['rows'] == rows and len(rows) == counts[kind] and s['shown'] == shown(rows, 0), (kind, s['filter'])
            for number in range(-(-len(rows) // 15)):
                if number: g.to(*middle); s = g.wheel_to(min(5 * number, s['filter']['view']['last']), view=True)
                g.to(300, 600); g.wait(16); g.shot(f'kind-{kind}-{number + 1}', s)
            g.to(*middle); s = g.wheel_to(0, view=True)
            cell = 3 if s['shown'][3] >= 0 else 0; row = s['shown'][cell]
            g.to(*g.cell_point(s, cell)); page.mouse.down(); g.wait(4); held = native(page, HELD_SLOTS)
            assert held and paths[row].replace('\\', '/').endswith(held['module']), (kind, paths[row], held)
            slots = [SLOTS[n - 1] if 1 <= n <= len(SLOTS) else None for n in held['slots']]
            assert slots and set(slots) <= HOLDS[kind], (kind, names[row], slots)
            taken[kind] = {'garment': names[row], 'slots': sorted(set(slots)), 'all': [names[i] for i in rows]}
            put_back()
        result['taken'] = taken; g.log('kinds', taken={k: {'garment': v['garment'], 'slots': v['slots']} for k, v in taken.items()})
        if 'Jones Knife ArabHost' in names: assert 'Jones Knife ArabHost' in taken['accessories']['all'] and 'Jones Knife ArabHost' not in taken['hats']['all']
        s = g.state(); assert (s['names'], s['paths'], s['column'], native(page, LIST)) == (names, paths, start, stored)

        # A garment found through the search is taken out, put on the adopted pet, clicked off and put back.
        s = g.query(text='pink sweater', kind=''); rows = expected(before, 'pink sweater'); assert s['filter']['view']['rows'] == rows and len(rows) >= 1, rows
        module = paths[rows[0]].replace('\\', '/').split('Resource/')[-1]
        room = native(page, PETS); assert room['pets'], 'the adopted pet is not in the Salon'
        within = lambda r, x, y, margin=0: r[0] + margin < x < r[2] - margin and r[1] + margin < y < r[3] - margin
        wearing = lambda: [(i, f) for i, pet in enumerate(native(page, PETS)['pets']) for f in pet['flat'] if f['file'].replace('\\', '/').endswith('/' + module.split('/')[-1])]

        def carry(source):
            """Press at source and carry what comes onto a pet: DropOnPet tests the garment's centre, and pets walk."""
            at = list(source); page.mouse.move(*at, steps=4); g.wait(2); page.mouse.down(); g.wait(6)
            if native(page, HELD) is None: page.mouse.up(); g.wait(4); return False
            for _ in range(400):
                room, held = native(page, PETS), native(page, HELD)
                if held is None: return True
                r = room['pets'][0]['rect']
                if within(r, held['x'], held['y'], 4) and not within(room['caseRect'], held['x'], held['y']): break
                at = [at[0] + ((r[0] + r[2]) / 2 - held['x']) * 0.6, at[1] + ((r[1] + r[3]) / 2 - held['y']) * 0.6]; page.mouse.move(*at); g.wait(1)
            page.mouse.up(); g.wait(6); return True

        assert carry(g.screen(s, *g.cell_point(s, 0))), ('the searched garment did not come out', g.state()['shown'], g.state()['cooldowns'])
        for attempt in range(6):
            if wearing(): break
            w = native(page, WORN); fallen = next((x for x in w['garments'] if x['module'] == module and x['deleted'] == 0 and not x['held'] and x['point']), None)
            assert fallen, (w['garments'], native(page, PETS))
            carry((fallen['point']['x'], fallen['point']['y']))
        worn = wearing(); assert len(worn) == 1 and worn[0][1]['bound'] and worn[0][1]['category'] == 1 and worn[0][1]['balls'], native(page, PETS)
        result['dressed'] = {'garment': names[rows[0]], 'file': worn[0][1]['file'], 'slot': SLOTS[worn[0][1]['category'] - 1], 'pets': len(room['pets']), 'attempts': attempt + 1}; g.log('dressed', **result['dressed']); g.shot('dressed')
        for attempt in range(40):
            worn = wearing()
            if not worn: break
            ball = worn[0][1]['balls'][attempt % len(worn[0][1]['balls'])]
            page.mouse.move(ball['x'], ball['y']); page.mouse.down(); g.wait(3)
            if native(page, HELD) is not None: break
            page.mouse.up(); g.wait(4)
        held = native(page, HELD_SLOTS); assert held and held['module'] == module, held
        result['putBackAttempts'] = put_back(); assert not wearing(), native(page, PETS)
        s = g.state(); assert s['filter']['view']['rows'] == rows and (s['names'], s['paths'], s['column'], native(page, LIST)) == (names, paths, start, stored)
        result['putBack'] = True

        # Escape empties the field and the list, gives the keys back and restores the exact view; the strip stays.
        def restored(how):
            g.wait(3); s = g.settle(lambda s: s['filter']['view'] is None, how); u = g.ui()
            assert u['bar']['rect'] and u['edit']['value'] == '' and u['select']['value'] == '' and not u['edit']['focused'] and not u['select']['focused'] and page.evaluate(GAME_FOCUSED), (how, u)
            assert {k: s[k] for k in ('shown', 'column', 'names', 'paths', 'cells', 'sizeA')} == {k: before[k] for k in ('shown', 'column', 'names', 'paths', 'cells', 'sizeA')}, how
        g.query(text='hat', kind='hats'); g.edit.click(); page.keyboard.press('Escape'); restored('Escape in the field')
        g.query(kind='pants'); g.select.focus(); page.keyboard.press('Escape'); restored('Escape in the list')
        g.query(text='sock'); g.query(text=''); g.to(300, 600); page.mouse.down(); g.wait(2); page.mouse.up(); restored('an emptied field')
        g.shot('restored', g.state())

        # Night: the strip takes the night backdrop's colours (the canvas's again), other than the day's; then day again.
        levels = g.time_of_day('night'); s, u = g.state(), g.ui(); assert u['bar']['filter'] == 'none', u['bar']
        g.strip(s, u, ends=(left, right)); night = g.colours(s, u); assert night['frame'] != day['frame'] and night['rail'] != day['rail'], (day, night)
        g.shot('night', s); g.shot('night-page'); g.fit('night', s); result['night'] = {'colours': night, 'fadeLevels': levels}; g.log('night', **result['night'])
        g.time_of_day('day'); s, u = g.state(), g.ui(); g.strip(s, u); assert g.colours(s, u) == day

        # A narrower window: the picture is scaled and the strip with it, still hanging from the cabinet's top edge at its width.
        page.set_viewport_size({'width': 900, 'height': 700}); page.wait_for_timeout(600); g.wait(4); s, u = g.state(), g.ui(); scale = s['transform']['sx']
        assert 0.5 < scale < 0.95 and g.colours(s, u) == day, scale
        g.strip(s, u); r = u['bar']['rect']; assert abs((r[3] - r[1]) - HEIGHT * scale) <= 0.5 and u['edit']['rect'][3] <= r[3] and u['select']['rect'][2] < r[2], (r, u['edit']['rect'], u['select']['rect'])
        g.shot('scaled'); g.fit('scaled', s); result['scaled'] = {'scale': round(scale, 4), 'bar': [round(v, 1) for v in r]}
        page.set_viewport_size({'width': 1200, 'height': 900}); page.wait_for_timeout(600); g.wait(4); s, u = g.state(), g.ui(); g.strip(s, u); assert u['bar']['rect'][3] - u['bar']['rect'][1] == HEIGHT

        # Leaving the Salon hides the strip and clears the query; back there it shows again and nothing is filtered.
        g.query(text='hat', kind='hats')
        travel(page, g.poll, g.tick, 'global66ab54', 0x3ca4, 'Family Room'); g.wait(10)
        u = g.ui(); s = g.state(); assert u['hidden'] and u['bar']['rect'] is None and u['edit']['value'] == '' and u['select']['value'] == '' and s['filter']['view'] is None, (u, s['filter'])
        travel(page, g.poll, g.tick, 'global66ab54', 0x3ca4, 'Salon'); g.wait(30)
        u = g.ui(); s = g.state(); assert not u['hidden'] and u['bar']['rect'] and s['filter']['view'] is None and s['column'] == start and s['shown'] == before['shown'], (u, s['filter'])
        g.strip(s, u); assert u['select']['options'] == [['', 'All clothes']] + [[kind, LABEL[kind]] for kind in ORDER if counts[kind]]
        s = g.query(kind='glasses'); assert s['filter']['view']['rows'] == expected(before, '', 'glasses') and len(s['filter']['view']['rows']) == counts['glasses']
        g.select.focus(); page.keyboard.press('Escape'); restored('Escape after the return')
        assert not g.errors, g.errors
        result['wheelEventsResent'] = g.resent; result['passed'] = True; return result
    finally:
        context.close()


def phone(browser, origin, runtime, out):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=1); result = {}
    try:
        g = Game(context, origin, runtime, out, 'phone'); page = g.page
        for width, height in ((390, 844), (844, 390)):
            page.set_viewport_size({'width': width, 'height': height}); page.wait_for_timeout(600); g.wait(4); s, u = g.state(), g.ui(); view = u['viewport']; assert view == [width, height], view
            # With no tap: the strip stands on the cabinet's top edge, as wide as the cabinet, in its colours, inside the screen.
            assert not u['hidden'] and u['openers'] == 0 and not u['edit']['focused'], u
            g.strip(s, u, standing=True); g.colours(s, u); r = u['bar']['rect']; assert inside(r, view) and abs((r[3] - r[1]) - 52) <= 1, (r, view)
            targets = {'field': u['edit']['rect'], 'kind': u['select']['rect']}
            for name, t in targets.items():
                assert t and t[2] - t[0] >= 43.5 and t[3] - t[1] >= 43.5 and r[0] - 0.5 <= t[0] and t[2] <= r[2] + 0.5 and r[1] <= t[1] and t[3] <= r[3] and inside(t, view), (width, height, name, t, r)
            assert abs(u['edit']['text'] - 16) <= 0.5 and u['clear'] is None, (u['edit']['text'], u['clear'])
            g.edit.tap(); page.keyboard.type('hat'); s = g.settle(lambda s: s['filter']['text'] == 'hat', 'typed on a phone'); assert s['filter']['view']['count'] > 3
            g.select.select_option('glasses'); s = g.settle(lambda s: s['filter']['category'] == 'glasses', 'a kind on a phone'); g.wait(3); u = g.ui(); h = u['hint']
            assert s['filter']['view']['count'] == 0 and h['rect'] and inside(h['rect'], view) and abs(h['size'] - 16) <= 0.5, (s['filter'], h)
            page.screenshot(path=str(out / f'phone-{width}x{height}-{runtime}.png')); g.fit(f'phone-{width}x{height}', s)
            result[f'{width}x{height}'] = {'bar': [round(v, 1) for v in r], 'targets': {k: [round(v, 1) for v in t] for k, t in targets.items()}, 'text': u['edit']['text'], 'hint': h}; g.log('phone', size=[width, height], **result[f'{width}x{height}'])
            g.edit.tap(); page.keyboard.press('Escape'); g.settle(lambda s: s['filter']['view'] is None, 'Escape on a phone'); u = g.ui(); assert u['bar']['rect'] and u['edit']['value'] == '' and u['select']['value'] == '', u
            if (width, height) == (390, 844):
                # The phone zoom magnifies the picture and the strip with it: the same share of the cabinet, larger targets.
                whole = u['bar']['rect']; zoom = page.get_by_role('button', name='Zoom In', exact=True)
                for _ in range(3): zoom.tap()
                page.wait_for_timeout(600); g.wait(4)
                factor = float(page.evaluate("()=>document.querySelector('[data-view-zoom]').dataset.viewZoom").split()[0]); u = g.ui(); z = u['bar']['rect']; e, k = u['edit']['rect'], u['select']['rect']  # the view: its scale first
                assert u['viewport'] == [width, height] and factor > 1.5 and abs((z[2] - z[0]) - (whole[2] - whole[0]) * factor) <= 2 and abs((z[3] - z[1]) - 52 * factor) <= 2, (factor, whole, z, u['viewport'])
                assert e[3] - e[1] >= 43.5 and k[2] - k[0] >= 43.5 and k[3] - k[1] >= 43.5, (e, k)
                page.screenshot(path=str(out / f'phone-zoom-{runtime}.png')); result['zoom'] = {'factor': factor, 'bar': [round(v, 1) for v in z]}
                page.get_by_role('button', name='Reset Zoom', exact=True).tap(); page.wait_for_timeout(600); g.wait(4); z = g.ui()['bar']['rect']; assert all(abs(x - y) <= 1 for x, y in zip(z, whole)), (z, whole)
        assert not g.errors, g.errors
        result['passed'] = True; return result
    finally:
        context.close()


def keys(browser, runtime, out):
    """The deployment keys, each on its own server; with no strip, the wheel's silence."""
    result = {}
    for label, hidden, disabled in (('search-hidden', ['closet.search'], []), ('category-disabled', [], ['closet.category']), ('closet-hidden', ['closet'], [])):
        server = serve(hidden, disabled); context = browser.new_context(viewport={'width': 1200, 'height': 900})
        try:
            g = Game(context, f'http://127.0.0.1:{server.server_port}', runtime, out, label); page = g.page; s = g.state(); u = g.ui(); a = s['sizeA']
            if label == 'closet-hidden':
                assert u is None and s['filter'] is None, (u, s['filter'])
                # The wheel is not a control: it still scrolls. And it is silent: an arrow press plays the closet's
                # sound buffer, the wheel's notches play no buffer at all (no pet is in this room).
                heard = lambda: any(row['playing'] for row in native(page, SOUND))
                rect = s['buttons'][1]; g.to((rect[0] + rect[2]) // 2, (rect[1] + rect[3]) // 2); assert not heard(); page.mouse.down(); played = False
                for _ in range(40):
                    played = played or heard()
                    if played: break
                    page.wait_for_timeout(10)
                page.mouse.up(); g.wait(4); t = g.state(); assert t['column'] > s['column'] and played, (t['column'], native(page, SOUND))
                until = time.monotonic() + 10
                while heard(): assert time.monotonic() < until, 'the arrow\'s sound did not end'; page.wait_for_timeout(50)
                g.to((a[0] + a[2]) // 2, (a[1] + a[3]) // 2); column, samples = t['column'], 0
                for turn in (1, 1, 1, -1, -1, 1, 1, 1):
                    page.mouse.wheel(0, 100 * turn); column += turn
                    for _ in range(12): assert not heard(), ('a wheel notch played the scroll sound', native(page, SOUND)); samples += 1; page.wait_for_timeout(10)
                    g.wheel_to(column)
                result['sound'] = {'arrowPlayed': played, 'wheelNotches': 8, 'wheelEventsResent': g.resent, 'wheelSamples': samples, 'wheelPlayed': False, 'rows': [row['name'] for row in native(page, SOUND)]}; g.log('sound', **result['sound'])
            else:
                assert u and not u['hidden'] and u['openers'] == 0 and (u['edit'] is None) == (label == 'search-hidden') and (u['select'] is None) == (label == 'category-disabled'), u
                g.strip(s, u); g.colours(s, u); only = u['select'] if label == 'search-hidden' else u['edit']; r = u['bar']['rect']
                assert [only['rect'][0] - r[0], only['rect'][1] - r[1], r[2] - only['rect'][2], r[3] - only['rect'][3]] == [3] * 4, (only['rect'], r)
                if label == 'search-hidden': g.select.select_option('socks'); t = g.settle(lambda x: x['filter']['category'] == 'socks', 'the kind alone'); assert t['filter']['view']['rows'] == expected(t, '', 'socks')
                else: g.edit.click(); page.keyboard.type('vest'); t = g.settle(lambda x: x['filter']['text'] == 'vest', 'the name alone'); assert t['filter']['view']['rows'] == expected(t, 'vest')
                (g.select if label == 'search-hidden' else g.edit).focus(); page.keyboard.press('Escape'); g.settle(lambda x: x['filter']['view'] is None, 'Escape'); assert g.ui()['bar']['rect']
            g.shot(label); g.fit(label, s) if u else None; assert not g.errors, g.errors; result[label] = True; g.log('key', passed=True)
        finally:
            context.close(); server.shutdown(); server.server_close()
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--only', choices=['desktop', 'phone', 'keys'], action='append')
    args = parser.parse_args(); out = args.out.resolve(); assert not out.exists(), 'Fresh output required'; out.mkdir(parents=True)
    parts = args.only or ['desktop', 'phone', 'keys']; result = {'runtime': args.runtime, 'parts': parts}; started = time.monotonic()
    server = serve()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='msedge', headless=True)
            try:
                origin = f'http://127.0.0.1:{server.server_port}'
                if 'desktop' in parts: result['desktop'] = desktop(browser, origin, args.runtime, out)
                if 'phone' in parts: result['phone'] = phone(browser, origin, args.runtime, out)
                if 'keys' in parts: result['keys'] = keys(browser, args.runtime, out)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()
    result['seconds'] = round(time.monotonic() - started, 1); result['passed'] = True
    (out / 'result.json').write_text(json.dumps(result, indent=2), encoding='utf8'); print(json.dumps(result), flush=True)


if __name__ == '__main__':
    main()
