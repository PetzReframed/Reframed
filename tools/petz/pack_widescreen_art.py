"""Register new day-room outpaints and pack the stock lighting variants as lossless JPEG XL.

Run as python -m tools.petz.pack_widescreen_art --originals ... --outpaints ... --work ...
--cjxl ... --djxl ... [ROOM ...]. Add --restored-lighting DIR to pack the restored room set.
Requires OpenCV and NumPy. Restored palette matching also requires Pillow.
"""
import argparse
import json
import os
from pathlib import Path
import subprocess
import struct

import cv2 as cv
import numpy as np

from tools.petz.room_floor_seams import blend_floor_seams
from server.petz.ui_assets import decode_ui_sprite
from server.petz.runtime_assets import RESTORED_WIDESCREEN_FILES, WIDESCREEN_FILES, WIDESCREEN_SOURCE


def image(path):
    pic = cv.imread(str(path), cv.IMREAD_COLOR)
    if pic is None:
        raise ValueError(f'Cannot read {path}')
    return pic


def register(original, generated):
    # Locate redrawn landmarks in the generated image. Use one transform for the room so
    # a diagonal wall or rug crossing two edges remains continuous through their corner.
    detector = cv.SIFT_create(nfeatures=6500, contrastThreshold=.025)
    keys, descriptors = detector.detectAndCompute(cv.cvtColor(original, cv.COLOR_BGR2GRAY), None)
    found, target = detector.detectAndCompute(cv.cvtColor(generated, cv.COLOR_BGR2GRAY), None)
    pairs = cv.BFMatcher().knnMatch(descriptors, target, k=2)
    good = [a for a, b in pairs if a.distance < b.distance * .77]
    src = np.float32([keys[m.queryIdx].pt for m in good])
    dst = np.float32([found[m.trainIdx].pt for m in good])
    if len(src) < 8:
        raise ValueError(f'Only {len(src)} room landmarks matched')
    affine, inliers = cv.estimateAffine2D(src, dst, ransacReprojThreshold=8, maxIters=6000)
    if affine is None or int(inliers.sum()) < 8:
        raise ValueError('No reliable registration against the original room')
    scale = np.linalg.svd(affine[:, :2], compute_uv=False)
    if scale.max()/scale.min() > 1.8 or np.linalg.det(affine[:, :2]) <= 0:
        raise ValueError(f'Invalid room registration {affine}')
    # Build an inverse map at the room's sides and floor. Anchor the outside image edges
    # to the generated picture; distribute seam-to-boundary distance over the full outpaint.
    x = np.array([0, 448, 704, 960, 1216, 1471, 1919], dtype=np.float32)
    y = np.array([0, 192, 384, 576, 767, 1079], dtype=np.float32)
    gx, gy = np.meshgrid(x, y)
    nx, ny = np.clip(gx-448, 0, 1023), np.minimum(gy, 767)
    px = affine[0,0]*nx + affine[0,1]*ny + affine[0,2]
    py = affine[1,0]*nx + affine[1,1]*ny + affine[1,2]
    delta = dst - (src @ affine[:, :2].T + affine[:, 2])
    near = np.linalg.norm(delta, axis=1) < max(18, 40*scale.mean())
    for i,j in np.ndindex(px.shape):
        weight = np.exp(-((src[near] - [nx[i,j],ny[i,j]])**2).sum(axis=1)/(2*120**2))
        dx,dy = (delta[near] * weight[:,None]).sum(axis=0)/(weight.sum()+3)
        px[i,j] += dx
        py[i,j] += dy
    px[:,0],px[:,-1] = 0,generated.shape[1]-1
    py[-1,:] = generated.shape[0]-1
    def expand(grid):
        rows = np.array([np.interp(np.arange(1920), x, row) for row in grid])
        return np.array([np.interp(np.arange(1080), y, col) for col in rows.T], dtype='f').T
    result = cv.remap(generated, expand(px), expand(py), cv.INTER_CUBIC, borderMode=cv.BORDER_REPLICATE)
    return result, {'matched':len(good),'inliers':int(inliers.sum()),'affine':affine.round(3).tolist()}


def variant_pixels(day, lighting, generated, yy, xx):
    # Learn the stock change in colour from corresponding day and night/rain pixels.
    # Position-aware matching distinguishes floor from ceiling and water from sky.
    sy,sx = np.mgrid[0:768:3,0:1024:3]
    colors = day[sy,sx].astype('f')
    features = np.dstack((colors,sx*.075,sy*.16)).reshape(-1,5).astype('f')
    kd = cv.flann_Index(features, dict(algorithm=1,trees=2))
    originals = colors.reshape(-1,3)
    variants = lighting[sy,sx].reshape(-1,3).astype('f')
    result = generated.copy()
    for start in range(0,xx.size,65536):
        x,y = xx[start:start+65536],yy[start:start+65536]
        pixels = generated[y,x].astype('f')
        q = np.column_stack((pixels,np.clip(x-448,0,1023)*.075,np.minimum(y,767)*.16)).astype('f')
        idx,dist = kd.knnSearch(q,6,params=dict(checks=20))
        weights = 1/(36+dist)
        weights /= weights.sum(axis=1,keepdims=True)
        a = (originals[idx]*weights[:,:,None]).sum(axis=1)
        b = (variants[idx]*weights[:,:,None]).sum(axis=1)
        result[y,x] = np.clip(b+(pixels-a)*np.clip((b+8)/(a+8),.02,2),0,255).round().astype('uint8')
    return result


def join(pic, original, yy, xx, protect_details=False):
    # Continue both brightness and texture over the last few exterior pixels. The
    # colour correction fades before it reaches any distant generated architecture.
    near_x = np.clip(xx,448,1471)
    near_y = np.minimum(yy,767)
    dist = np.hypot(xx-near_x, yy-near_y)
    near = dist <= 180
    x,y = xx[near],yy[near]
    u,v = near_x[near],near_y[near]
    left = x < 448
    right = x > 1471
    bottom = y > 767
    # Lighting transfer only changes the exterior. Both sides of the comparison must
    # therefore come from their final lighting. A wide, smooth correction matches
    # artificial exposure shifts; the small high-frequency remainder preserves detail.
    def along(values):
        return cv.GaussianBlur(values.astype('f')[:,None,:],(1,73),sigmaX=0,sigmaY=12)[:,0,:]
    slow_l = along(original[:,:8].mean(axis=1) - pic[:768,432:448].mean(axis=1))
    slow_r = along(original[:,-8:].mean(axis=1) - pic[:768,1472:1488].mean(axis=1))
    slow_b = along(original[-8:].mean(axis=0) - pic[768:784,448:1472].mean(axis=0))
    broad = np.zeros((len(x),3),dtype='f')
    broad[left] += slow_l[v[left]]
    broad[right] += slow_r[v[right]]
    broad[bottom] += slow_b[u[bottom]-448]
    broad /= (left.astype(int)+right.astype(int)+bottom.astype(int))[:,None]
    first_x = u - left.astype(int) + right.astype(int)
    first_y = v + bottom.astype(int)
    edge = original[v,u-448].astype('f') - pic[first_y,first_x].astype('f')
    distance = (dist[near]-1)[:,None]
    taper = np.exp(-distance/42) * np.minimum(1,(180-distance)/55)
    correction = broad*taper + (edge-broad)*np.exp(-distance/2.2)
    if protect_details:
        # A post beside the beach join crosses rows whose nearest native colour is sky.
        # Only transfer corrections to painted pixels made of the same material.
        difference = pic[y,x].astype('f')-pic[first_y,first_x]
        correction *= np.exp(-(np.max(abs(difference),axis=1)/38)**2)[:,None]
    pic[y,x] = np.clip(pic[y,x]+correction,0,255).round().astype('uint8')
    pic[:768,448:1472] = original


def align_restored_edges(room, original, pic):
    # Thin features are visible several pixels away from an otherwise good global fit.
    # Match the native scanlines crossing the wall, rope, tent stripes or tile grid
    # to their painted continuations and taper that local warp into the outer image.
    lines = {
        'ADOPTIONCENTER': ((177,), (180,), 135, 220),
        'BEACH': ((), (122,), 100, 145),
        'CIRCUS': ((15,53,92,128,167), (7,48,80,118,156,201,252,303), 0, 345),
        'KITCHEN': ((352,455,549,606,755), (351,416,551,610,762), 345, 1079),
    }.get(room)
    if not lines:
        return pic
    scan = np.arange(1080)
    offsets = np.zeros((2,1080),'f')
    for side,nodes in enumerate(lines[:2]):
        if not nodes:
            continue
        native = original[:,2:8] if side == 0 else original[:,-8:-2]
        wing = pic[:,445:448] if side == 0 else pic[:,1472:1475]
        native = native.astype('f').mean(axis=1)
        wing = wing.astype('f').mean(axis=1)
        shifts = []
        for y in nodes:
            top,end = max(0,y-7),min(768,y+8)
            low = max(0,top-12)
            score = cv.matchTemplate(wing[low:end+12,None,:],native[top:end,None,:],cv.TM_CCOEFF_NORMED)
            shifts.append(float(np.argmax(score)+low-top))
        offsets[side] = np.interp(scan,[lines[2],*nodes,lines[3]],[0,*shifts,0])
    y,x = np.indices(pic.shape[:2],dtype='f')
    across = np.clip((x-448)/1023,0,1)
    shift = offsets[0,:,None]*(1-across)+offsets[1,:,None]*across
    distance = np.maximum.reduce((448-x,x-1471,np.zeros_like(x)))
    shift *= np.exp(-(distance/160)**2)
    return cv.remap(pic,x,y+shift,cv.INTER_CUBIC,borderMode=cv.BORDER_REPLICATE)


def restored_tone(pic,original,yy,xx):
    # Continue slow exposure changes through the generated wings and floor. Observe both
    # images on the same side of the seam, so a railing or a coastline cannot offset
    # the brightness of an entire strip when it crosses the native perimeter.
    center = pic[:768,448:1472]
    difference = original.astype('f')-center.astype('f')
    field = cv.GaussianBlur(cv.resize(difference,(128,96),interpolation=cv.INTER_AREA),(0,0),3)
    field = cv.resize(field,(1024,768),interpolation=cv.INTER_CUBIC)
    u,v = np.clip(xx-448,0,1023),np.minimum(yy,767)
    distance = np.hypot(xx-448-u,yy-v)
    fade = np.exp(-distance/230)[:,None]
    pic[yy,xx] = np.clip(pic[yy,xx]+field[v,u]*fade,0,255).round().astype('uint8')


def restored_grain(pic, original, yy, xx):
    # Recover the native high-frequency grain near a seam. The random, local samples
    # carry only the high-pass residual. Scene objects, lines, and shading stay painted.
    u,v = np.clip(xx-448,0,1023),np.minimum(yy,767)
    distance = np.hypot(xx-448-u,yy-v)
    near = distance < 150
    y,x,u,v,d = yy[near],xx[near],u[near],v[near],distance[near]
    low = cv.GaussianBlur(pic.astype('f'),(0,0),2.8)
    native_low = cv.GaussianBlur(original.astype('f'),(0,0),2.8)
    rng = np.random.default_rng(541)
    du = np.clip(u + rng.integers(-27,28,len(x)),0,1023)
    dv = np.clip(v + rng.integers(-27,28,len(y)),0,767)
    # Sample full neighbourhoods even at the outside row or column of the native BMP.
    du = np.where(u==0,rng.integers(0,28,len(x)),du)
    du = np.where(u==1023,1023-rng.integers(0,28,len(x)),du)
    dv = np.where(v==767,767-rng.integers(0,28,len(x)),dv)
    donor = original[dv,du].astype('f')-native_low[dv,du]
    painted = pic[y,x].astype('f')-low[y,x]
    disagreement = np.max(abs(low[y,x]-native_low[dv,du]),axis=1)
    strength = np.exp(-((disagreement/32)**2)) * (1-d/150)**2
    strength *= np.exp(-(np.max(abs(painted),axis=1)/27)**2)
    grain = np.clip(donor,-38,38)-painted
    pic[y,x] = np.clip(pic[y,x]+grain*strength[:,None],0,255).round().astype('uint8')


def restored_texture(pic, original, room):
    # The restored BMPs use indexed colour. Dither painted extensions into that
    # same palette so floor and wall grain remain continuous at native resolution.
    from PIL import Image
    native = Image.fromarray(cv.cvtColor(original,cv.COLOR_BGR2RGB))
    colours = native.getcolors(256)
    if colours is None:
        raise ValueError('Restored backdrop has more than 256 colours')
    entries = [colour for _,colour in sorted(colours,reverse=True)]
    palette = Image.new('P',(1,1))
    palette.putpalette([c for rgb in entries+[entries[0]]*(256-len(entries)) for c in rgb])
    rgb = Image.fromarray(cv.cvtColor(pic,cv.COLOR_BGR2RGB))
    textured = rgb.quantize(palette=palette,dither=Image.Dither.FLOYDSTEINBERG).convert('RGB')
    result = cv.cvtColor(np.asarray(textured),cv.COLOR_RGB2BGR)
    if room == 'BEACH':
        # The original beach has a single flat sky colour up to the rope and dunes.
        # Slightly different generated blues otherwise dither as stray cyan speckles.
        sky = original[0,0]
        sky_area = pic[:240]
        flat_blue = np.max(abs(sky_area.astype('i2')-sky),axis=2) < 22
        result[:240][flat_blue] = sky
    result[:768,448:1472] = original
    return result


def pack(room, args):
    day = image(args.originals/(room+'.png'))
    if day.shape != (768,1024,3):
        raise ValueError(f'Unexpected original dimensions for {room}: {day.shape}')
    base, match = register(day,image(args.outpaints/(room+'.png')))
    print(room,match,flush=True)
    yy,xx = np.nonzero(np.pad(np.zeros((768,1024),dtype=bool),((0,312),(448,448)),constant_values=True))
    if args.restored_lighting:
        base = align_restored_edges(room,day,base)
        # The Kitchen's black and white floor needs geometric registration alone.
        # Colour blending over a checker boundary casts a grey stripe across the tiles.
        kitchen_floor = base[352:].copy() if room == 'KITCHEN' else None
        restored_tone(base,day,yy,xx)
        join(base,day,yy,xx,protect_details=room == 'BEACH')
        restored_grain(base,day,yy,xx)
        if kitchen_floor is not None:
            base[352:] = kitchen_floor
        base = restored_texture(base,day,room)
        base = blend_floor_seams(base,day,room)
        if room == 'FAMILYROOM':
            # Its last native column is visibly darker than the carpet beside it.
            edge = 448 + day.shape[1] - 1
            neighbors = base[:768,edge-1].astype(np.uint16) + base[:768,edge+1]
            base[:768,edge] = (neighbors + 1) // 2
    for suffix in ('','N','R'):
        key = room+suffix
        if args.restored_lighting:
            name = 'wide-p4-'+key.lower()+'.jxl'
            if name not in RESTORED_WIDESCREEN_FILES:
                continue
            original = day if not suffix else None
            pic = base if not suffix else restored_variant(room,suffix,base,args.restored_lighting)
        else:
            name = 'wide-'+key.lower()+'.jxl'
            if name not in WIDESCREEN_FILES:
                continue
            original = day if not suffix else image(args.originals/(key+'.png'))
            pic = base.copy() if not suffix else variant_pixels(day,original,base,yy,xx)
            width, height = native_center_size(name)
            clean = cv.copyMakeBorder(original[:height,:width], 0, 768-height, 0, 1024-width,
                                      cv.BORDER_REPLICATE)
            join(pic,clean,yy,xx)
        png = args.work/(key+'.png')
        cv.imwrite(str(png),pic,[cv.IMWRITE_PNG_COMPRESSION,2])
        publish(pic, original, name, args)
        if not args.restored_lighting and room == 'FAMILYROOM':
            pack_stock_window(pic,suffix,args)
    if args.restored_lighting and room == 'FAMILYROOM':
        pack_family_window(base,args)


def smooth_lighting(base, gains):
    # Guided upsampling keeps sky illumination on the sky side of a fence or a tree.
    # Fit a local linear map from the daylight RGB sample to the change in exposure.
    # Average the palette dither before estimating the local lighting.
    tones = cv.GaussianBlur(base,(0,0),1.3).astype('f')/255
    guide = tones[::4,::4]
    def mean(a):
        return cv.boxFilter(a,-1,(7,7),normalize=True)
    center,light = mean(guide),mean(gains)
    covariance = np.empty(guide.shape[:2]+(3,3),dtype='f')
    cross = np.empty_like(covariance)
    for i in range(3):
        for j in range(3):
            covariance[:,:,i,j] = mean(guide[:,:,i]*guide[:,:,j])-center[:,:,i]*center[:,:,j]
            cross[:,:,i,j] = mean(guide[:,:,i]*gains[:,:,j])-center[:,:,i]*light[:,:,j]
        covariance[:,:,i,i] += .00025
    slope = np.linalg.solve(covariance,cross)
    intercept = light-np.einsum('...ij,...i->...j',slope,center)
    size = (base.shape[1],base.shape[0])
    field = cv.resize(mean(intercept),size,interpolation=cv.INTER_LINEAR)
    for i in range(3):
        weight = cv.resize(mean(slope[:,:,i,:]),size,interpolation=cv.INTER_LINEAR)
        field += tones[:,:,i:i+1]*weight
    return field.clip(-4,2)


def restored_variant(room, suffix, base, references, window_open=False):
    # Apply lighting to the complete restored painting, including its native center.
    day = image(references/(room+'.png'))
    lighting = image(references/(room+suffix+'.png'))
    # The two editions often have different objects and colours in the same location.
    # Learn local illumination from the stock room and apply it to the restored texture.
    # Smooth the sampled gains so a colour match cannot stamp reference texture on a wall.
    yy,xx = np.mgrid[0:base.shape[0]:4,0:base.shape[1]:4].astype(np.int32)
    lit = variant_pixels(day,lighting,base,yy.ravel(),xx.ravel())[yy,xx]
    gains = np.log((lit.astype('f')+12)/(base[yy,xx].astype('f')+12))
    gains = smooth_lighting(base,gains)
    result = np.clip((base.astype('f')+12)*np.exp(gains)-12,0,255).round().astype('uint8')
    if room in ('FAMILYROOM','KITCHEN') and suffix == 'N':
        # Neutral furnishings in the older rooms have different colours and positions.
        # Estimate indoor light by height, excluding the large local changes from the
        # stock windows. The restored glass panes retain the exterior lighting.
        ratio = np.log((lighting.astype('f')+12)/(day.astype('f')+12))
        levels = np.median(ratio,axis=1)
        levels = cv.GaussianBlur(levels[:,None,:],(1,0),sigmaX=0,sigmaY=90)[:,0]
        levels = levels[np.minimum(np.arange(base.shape[0]),len(levels)-1)]
        indoor = np.clip((base.astype('f')+12)*np.exp(levels[:,None,:])-12,0,255).round().astype('uint8')
        if room == 'KITCHEN':
            indoor[:120,845:1085] = result[:120,845:1085]
        else:
            bottom = 216 if window_open else 209
            indoor[56:bottom,1330:1530] = result[56:bottom,1330:1530]
        result = indoor
    if room == 'FAMILYROOM':
        # Only the view through the restored Family Room's window is outside.
        # Keep the middle sash, the curtains and the carpet in their indoor lighting.
        if suffix == 'R':
            result = base.copy()
        panes_y = ((65,128),(145,216)) if window_open else ((56,130),(143,209))
        for top,bottom in panes_y:
            panes = base[top:bottom,1330:1530].astype('f')
            if suffix == 'R':
                grey = cv.cvtColor(panes,cv.COLOR_BGR2GRAY)[:,:,None]
                shade = (panes*.48+grey*.52)*[.87,.84,.80]
            else:
                shade = result[top:bottom,1330:1530].astype('f')*[.55,.46,.40]
            result[top:bottom,1330:1530] = shade.round().astype('uint8')
    return result


def stock_window_frames(data):
    # Family Room uses mode 3. Its two high control bits specify RGB coverage
    # in thirds. The remaining bits count up to 64 pixels, including skips.
    count = struct.unpack_from('<I',data)[0]
    frames = {}
    base = 4+4*count
    for offset in struct.unpack_from(f'<{count}I',data,4):
        start = base+offset
        length = data[start]
        name = data[start+1:start+1+length].decode('ascii')
        at = start+length+10
        left,top,_,_,h,w,_,_,mode = struct.unpack_from('<4h2H3I',data,at)
        if mode != 3:
            raise ValueError('Unexpected stock window sprite encoding')
        at += 28
        end = at+struct.unpack_from('<I',data,at)[0]
        at += 4
        ix = 0
        pixels = np.zeros((h*w,4),dtype=np.uint8)
        while at < end:
            control = data[at]
            at += 1
            coverage,n = control>>6,(control&63) or 64
            if coverage:
                pixels[ix:ix+n,:3] = np.frombuffer(data[at:at+3*n],dtype='u1').reshape(n,3)
                pixels[ix:ix+n,3] = coverage
                at += 3*n
            ix += n
        if ix != h*w or left+w != 1024:
            raise ValueError('Stock window sprite does not reach the native right edge')
        frames[name] = top,pixels.reshape(h,w,4)
    return frames


def pack_stock_window(day, suffix, args):
    source = Path(__file__).resolve().parents[2]/'resources/petz/rooms/Family Room/sprites/FAMILYROOM_WINDOWA.spr'
    frames = stock_window_frames(source.read_bytes())
    states = []
    for name in ('ClosedA','OpenA'):
        top,frame = frames[name]
        wing = day[57:210,1472:1552].copy()
        h,w = frame.shape[:2]
        # Follow the level rails. Glass highlights rise diagonally toward the
        # right curtain; only sample glass from the same pane across that edge.
        rails = (frame[:,:,3]==3).mean(axis=1)>.7
        for y in range(h):
            row = y+top-57
            right = min(80,round(69+row*.062))
            for x in range(right):
                sample = frame[y,-1]
                if not rails[y]:
                    farther = min(h-1,y+x)
                    if np.any(rails[y:farther+1]):
                        sample = (0,0,0,0)
                    else:
                        sample = frame[farther,-1]
                alpha = int(sample[3])
                if alpha:
                    wing[row,x] = (np.asarray(sample[:3],dtype='i4')*alpha+wing[row,x].astype('i4')*(3-alpha))//3
        states.append(wing)
    publish(np.vstack(states),None,'wide-familyroom'+suffix.lower()+'-window.jxl',args)


def pack_family_window(day, args):
    # The original OpenA ends at the native right edge, halfway across the window.
    # Keep its indexed pixels and carry its two sash positions to the right curtain.
    source = Path(__file__).resolve().parents[2]/'resources/restored-rooms/Family Room'
    frame = decode_ui_sprite((source/'FAMILYROOM_WINDOWA.spr').read_bytes())['OpenA'][0]
    head = bytes.fromhex(json.loads((source/'FAMILYROOM.json').read_text())['head'])
    palette = np.frombuffer(head[54:],dtype=np.uint8).reshape(-1,4)[:,:3]
    sprite = palette[np.array(frame['indices']).reshape(frame['height'],frame['width'])]
    left,top = 448+frame['left'],frame['top']
    bottom,seam,right = top+frame['height'],left+frame['width'],1532
    closed = day.copy()
    for first,last in ((43,56),(129,142),(208,221)):
        closed[first:last,seam:right] = np.median(day[first:last,seam-8:seam-1],axis=1,keepdims=True)
    opened = closed.copy()
    opened[top:bottom,left:seam] = sprite
    rows = np.arange(top,bottom)
    closed_y = np.interp(rows,[43,55,65,128,144,216,219,227],
                              [43,46,56,128,142,208,218,227]).round().astype(int)
    opened[top:bottom,seam:right] = closed[closed_y,seam:right]
    # The curtain meets the complete horizontal rails. Continue their authentic
    # paint past the clipped sprite: stretching the closed frame also stretches its sill.
    for first,last in ((43,65),(128,145),(216,228)):
        opened[first:last,seam:right] = np.median(sprite[first-top:last-top,-8:-1],axis=1,keepdims=True)
    for suffix in ('','N','R'):
        states = []
        for base,is_open in ((closed,False),(opened,True)):
            picture = restored_variant('FAMILYROOM',suffix,base,args.restored_lighting,window_open=is_open) if suffix else base
            states.append(picture[top:bottom,left:right])
        publish(np.vstack(states),None,'wide-p4-familyroom'+suffix.lower()+'-window.jxl',args)


def native_center_size(name):
    # The renderer restores the installed bitmap except for the black or discolored
    # outermost rows and column of these stock backdrops.
    if name in ('wide-snowscene.jxl', 'wide-snowscenen.jxl'):
        return 1024, 766
    if name in ('wide-southseas.jxl', 'wide-southseasn.jxl', 'wide-southseasr.jxl'):
        return 1023, 767
    if name == 'wide-p4-familyroom.jxl':
        return 1023, 768
    return 1024, 768


def publish(pic, original, name, args):
    width, height = native_center_size(name)
    shipping = pic.copy()
    if original is not None:
        shipping[:height,448:448+width] = 0
    kitchen = original is not None and name in ('wide-kitchen.jxl', 'wide-kitchenn.jxl')
    if kitchen:
        # The range and dishwasher cross the classic frame. Inside that frame,
        # keep a mask of just the painted pixels so the installed room supplies the rest.
        native = original[:height, :width]
        paint = pic[:height, 448:448+width]
        changed = np.any(paint != native, axis=2)
        shipping[:height, 448:448+width][changed] = paint[changed]
        alpha = np.full(pic.shape[:2], 255, dtype=np.uint8)
        alpha[:height, 448:448+width] = changed * 255
        shipping = np.dstack((shipping, alpha))
    source = args.work/(name+'.input.png')
    temp = args.work/name
    checked = args.work/(name+'.decoded.png')
    cv.imwrite(str(source),shipping,[cv.IMWRITE_PNG_COMPRESSION,1])
    subprocess.run([str(args.cjxl),str(source),str(temp),'-d','0','-e','6','--num_threads=1','--quiet'],check=True)
    subprocess.run([str(args.djxl),str(temp),str(checked),'--num_threads=1','--quiet'],check=True)
    decoded = cv.imread(str(checked), cv.IMREAD_UNCHANGED) if kitchen else image(checked)
    if not np.array_equal(decoded,shipping):
        raise ValueError(f'{name} failed the full RGB lossless round-trip')
    restored = decoded[:, :, :3].copy()
    if original is not None:
        center = restored[:height,448:448+width]
        if kitchen:
            np.copyto(center, native, where=(decoded[:height,448:448+width,3] == 0)[:,:,None])
        else:
            center[:] = original[:height,:width]
    if not np.array_equal(restored,pic):
        raise ValueError(f'{name} failed native center restoration')
    checked.unlink()
    source.unlink()
    os.replace(temp,args.output/name)
    print(name,(args.output/name).stat().st_size,flush=True)



def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('originals','outpaints','work','cjxl','djxl'):
        parser.add_argument('--'+name,type=Path,required=True)
    parser.add_argument('--restored-lighting',type=Path,metavar='DIR',
                        help='pack restored rooms using stock day/night/weather PNGs in DIR as lighting references')
    parser.add_argument('--output',type=Path,default=WIDESCREEN_SOURCE)
    parser.add_argument('rooms',nargs='*')
    args = parser.parse_args()
    args.work.mkdir(parents=True,exist_ok=True)
    args.output.mkdir(parents=True,exist_ok=True)
    cv.setNumThreads(1)
    for room in args.rooms or sorted(p.stem for p in args.outpaints.glob('*.png')):
        room = room.upper()
        files = RESTORED_WIDESCREEN_FILES if args.restored_lighting else WIDESCREEN_FILES
        prefix = 'wide-p4-' if args.restored_lighting else 'wide-'
        if prefix+room.lower()+'.jxl' not in files:
            raise ValueError(f'Unknown stock room {room}')
        pack(room,args)


if __name__ == '__main__':
    main()
