"""Register new day-room outpaints and pack the stock lighting variants as lossless JPEG XL.

Run as python -m tools.petz.pack_widescreen_art --originals ... --outpaints ... --work ...
--cjxl ... --djxl ... [ROOM ...]. Requires OpenCV and NumPy for this preparation step.
"""
import argparse
import os
from pathlib import Path
import subprocess

import cv2 as cv
import numpy as np

from server.petz.runtime_assets import WIDESCREEN_FILES, WIDESCREEN_SOURCE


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


def join(pic, original, yy, xx):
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
    pic[y,x] = np.clip(pic[y,x]+correction,0,255).round().astype('uint8')
    pic[:768,448:1472] = original


def pack(room, args):
    day = image(args.originals/(room+'.png'))
    if day.shape != (768,1024,3):
        raise ValueError(f'Unexpected original dimensions for {room}: {day.shape}')
    base, match = register(day,image(args.outpaints/(room+'.png')))
    print(room,match,flush=True)
    yy,xx = np.nonzero(np.pad(np.zeros((768,1024),dtype=bool),((0,312),(448,448)),constant_values=True))
    for suffix in ('','N','R'):
        key = room+suffix
        name = 'wide-'+key.lower()+'.jxl'
        if name not in WIDESCREEN_FILES:
            continue
        original = day if not suffix else image(args.originals/(key+'.png'))
        pic = base.copy() if not suffix else variant_pixels(day,original,base,yy,xx)
        join(pic,original,yy,xx)
        png = args.work/(key+'.png')
        cv.imwrite(str(png),pic,[cv.IMWRITE_PNG_COMPRESSION,2])
        publish(pic, original, name, args)


def publish(pic, original, name, args):
    # The runtime restores its installed native backdrop to this rectangle. Publishing one
    # uniform value here avoids redistributing duplicate original artwork in every variant.
    shipping = pic.copy()
    shipping[:768,448:1472] = 0
    source = args.work/(name+'.input.png')
    temp = args.work/name
    checked = args.work/(name+'.decoded.png')
    cv.imwrite(str(source),shipping,[cv.IMWRITE_PNG_COMPRESSION,1])
    subprocess.run([str(args.cjxl),str(source),str(temp),'-d','0','-e','6','--num_threads=2','--quiet'],check=True)
    subprocess.run([str(args.djxl),str(temp),str(checked),'--num_threads=2','--quiet'],check=True)
    restored = image(checked)
    if not np.array_equal(restored,shipping):
        raise ValueError(f'{name} failed the full RGB lossless round-trip')
    restored[:768,448:1472] = original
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
    parser.add_argument('--output',type=Path,default=WIDESCREEN_SOURCE)
    parser.add_argument('rooms',nargs='*')
    args = parser.parse_args()
    args.work.mkdir(parents=True,exist_ok=True)
    args.output.mkdir(parents=True,exist_ok=True)
    cv.setNumThreads(1)
    for room in args.rooms or sorted(p.stem for p in args.outpaints.glob('*.png')):
        room = room.upper()
        if 'wide-'+room.lower()+'.jxl' not in WIDESCREEN_FILES:
            raise ValueError(f'Unknown stock room {room}')
        pack(room,args)


if __name__ == '__main__':
    main()

