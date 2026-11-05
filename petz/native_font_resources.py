"""Convert the actual Windows-selected native font calls into owned glyph data.

Conversion reads installed GDI fonts; it does not redistribute system font files.
The resulting packet records selected faces and metrics instead of guessing CSS
substitutions. Extra negative native sizes must be requested explicitly.
"""
import base64
import ctypes
import os
import struct
import unicodedata
from ctypes import wintypes as w
from contextlib import contextmanager
from hashlib import sha256


GOTO_DIALOG_SHA256='02c2c00d613fb5d53204dad88f5044ef9244d810eadb5e962f7dbc62961a84ec'
GOTO_DIALOG_FONT={'size':8,'weight':0,'italic':0,'charset':1,'face':'MS Sans Serif'}

@contextmanager
def native_goto_dialog_font(template):
    """Read USER32's actual font for the verified hidden dialog; never run game code."""
    if len(template)!=212 or sha256(template).hexdigest()!=GOTO_DIALOG_SHA256:
        raise ValueError('Original dialog215 bytes required')
    u=ctypes.WinDLL('user32',use_last_error=True);g=ctypes.WinDLL('gdi32',use_last_error=True)
    proc_type=ctypes.WINFUNCTYPE(ctypes.c_ssize_t,w.HWND,w.UINT,w.WPARAM,w.LPARAM)
    proc=proc_type(lambda h,m,a,b:0)
    u.CreateDialogIndirectParamW.argtypes=[w.HINSTANCE,ctypes.c_void_p,w.HWND,proc_type,w.LPARAM];u.CreateDialogIndirectParamW.restype=w.HWND
    u.GetDlgItem.argtypes=[w.HWND,ctypes.c_int];u.GetDlgItem.restype=w.HWND
    u.SendMessageW.argtypes=[w.HWND,w.UINT,w.WPARAM,w.LPARAM];u.SendMessageW.restype=ctypes.c_ssize_t
    u.DestroyWindow.argtypes=[w.HWND];u.DestroyWindow.restype=w.BOOL
    u.GetDC.argtypes=[w.HWND];u.GetDC.restype=w.HDC
    u.ReleaseDC.argtypes=[w.HWND,w.HDC];u.ReleaseDC.restype=ctypes.c_int
    g.GetObjectA.argtypes=[w.HGDIOBJ,ctypes.c_int,ctypes.c_void_p];g.GetObjectA.restype=ctypes.c_int
    g.GetDeviceCaps.argtypes=[w.HDC,ctypes.c_int];g.GetDeviceCaps.restype=ctypes.c_int
    raw=ctypes.create_string_buffer(template);hwnd=u.CreateDialogIndirectParamW(None,raw,None,proc,0)
    if not hwnd:raise ctypes.WinError(ctypes.get_last_error())
    try:
        child=u.GetDlgItem(hwnd,1256);font=u.SendMessageW(child,0x31,0,0)
        logfont=ctypes.create_string_buffer(60)
        if not font or g.GetObjectA(font,60,logfont)!=60:raise RuntimeError('Original dialog215 control font is unavailable')
        dc=u.GetDC(child)
        if not dc:raise ctypes.WinError(ctypes.get_last_error())
        try:dpi=[g.GetDeviceCaps(dc,index) for index in (88,90)]
        finally:
            if not u.ReleaseDC(child,dc):raise ctypes.WinError(ctypes.get_last_error())
        if dpi!=[96,96]:raise RuntimeError('Dialog215 conversion requires the original96DPI browser dialog geometry')
        yield font,{'dialogFont':dict(GOTO_DIALOG_FONT),'dialogFontSource':{'templateSha256':GOTO_DIALOG_SHA256,'dialog':215,'control':1256,'dpi':dpi,'logfont60Hex':logfont.raw.hex()}}
    finally:
        if not u.DestroyWindow(hwnd):raise ctypes.WinError(ctypes.get_last_error())


def native_font_resource_packet(sizes=(0, 1, 2, 3), styles=(0, 1, 2, 3), *, splash=False, banner=False, system=False, default_gui=False, goto_dialog=None):
    if os.name != 'nt':
        raise RuntimeError('Native font conversion requires Windows GDI')
    g = ctypes.WinDLL('gdi32', use_last_error=True)
    signatures = {
        'CreateCompatibleDC': ([w.HDC], w.HDC),
        'CreateFontA': ([ctypes.c_int]*5+[w.DWORD]*8+[ctypes.c_char_p], w.HFONT),
        'SelectObject': ([w.HDC, w.HGDIOBJ], w.HGDIOBJ),
        'DeleteObject': ([w.HGDIOBJ], w.BOOL), 'DeleteDC': ([w.HDC], w.BOOL),
        'CreateDIBSection': ([w.HDC,ctypes.c_void_p,w.UINT,ctypes.POINTER(ctypes.c_void_p),w.HANDLE,w.DWORD],w.HBITMAP),
        'GetTextMetricsA': ([w.HDC,ctypes.c_void_p],w.BOOL),
        'GetTextFaceA': ([w.HDC,ctypes.c_int,ctypes.c_char_p],ctypes.c_int),
        'GetTextExtentPoint32A': ([w.HDC,ctypes.c_char_p,ctypes.c_int,ctypes.c_void_p],w.BOOL),
        'SetTextColor': ([w.HDC,w.COLORREF],w.COLORREF),
        'SetBkMode': ([w.HDC,ctypes.c_int],ctypes.c_int),
        'TextOutA': ([w.HDC,ctypes.c_int,ctypes.c_int,ctypes.c_char_p,ctypes.c_int],w.BOOL),
        'GdiFlush': ([],w.BOOL),
        'GetStockObject': ([ctypes.c_int],w.HGDIOBJ),
    }
    for name,(args,result) in signatures.items():
        fn=getattr(g,name);fn.argtypes=args;fn.restype=result
    dc=g.CreateCompatibleDC(None)
    if not dc: raise ctypes.WinError(ctypes.get_last_error())
    fonts=[];dialog_owner=None;dialog_font=None;dialog_metadata=None
    try:
        requests=[]
        for size in sizes:
            if not isinstance(size,int) or size>3 or size < -256: raise ValueError('Explicit native font size required, at most 256 pixels')
            index=(1 if -size<=16 else 3) if size<0 else size
            height=-size if size<0 else (12,10,15,28)[index]
            face=('SmallFonts','MS Sans Serif','MS Sans Serif','Times New Roman')[index]
            for style in styles:
                if style not in range(4): raise ValueError('Native font style must contain only weight/italic bits')
                requests.append((size,style,height,face,0,False))
        if banner:
            # Banner fitting requests style zero and shrinks 24 through 12.
            for height in range(24, 11, -1):
                request=(-height,0,height,'MS Sans Serif' if height<=16 else 'Times New Roman',0,False)
                if request not in requests: requests.append(request)
        if splash:
            requests.extend((0,0,height,'MS Sans Serif' if height==-12 else 'SmallFonts',32,True) for height in range(-12,-3))
        if system:
            # SYSTEM_FONT (stock object 13), the default font of every DC (the Petz Profile's Family Tree window text).
            requests.append(('system',0,0,'System',0,False))
        if default_gui:
            # DEFAULT_GUI_FONT17: the exact stock handle selected by Go To measure406b00.
            requests.append(('default-gui',0,0,'DEFAULT_GUI_FONT',0,False))
        if goto_dialog is not None:
            dialog_owner=native_goto_dialog_font(goto_dialog);dialog_font,dialog_metadata=dialog_owner.__enter__()
            requests.append(('goto-dialog',0,0,'MS Sans Serif',0,False))
        for size,style,height,face,pitch,is_splash in requests:
            stock_id={'system':13,'default-gui':17}.get(size)
            font=dialog_font if size=='goto-dialog' else g.GetStockObject(stock_id) if stock_id is not None else g.CreateFontA(height,0,0,0,700 if style&1 else 400,style&2,0,0,0,0,0,0,pitch,face.encode('ascii'))
            if not font: raise ctypes.WinError(ctypes.get_last_error())
            old=g.SelectObject(dc,font);bitmap=None;old_bitmap=None
            try:
                metrics=ctypes.create_string_buffer(56);name=ctypes.create_string_buffer(256)
                if not g.GetTextMetricsA(dc,metrics) or not g.GetTextFaceA(dc,256,name): raise ctypes.WinError(ctypes.get_last_error())
                values=struct.unpack_from('<11i',metrics.raw)
                h,ascent,descent,leading,external,average,maximum,weight,overhang,*_=values
                pad=max(8,maximum);width=pad*2+maximum+8;rows=pad*2+h+8;stride=(width*3+3)&~3
                header=ctypes.create_string_buffer(struct.pack('<IiiHHIIiiII',40,width,-rows,1,24,0,stride*rows,0,0,0,0))
                address=ctypes.c_void_p();bitmap=g.CreateDIBSection(dc,header,0,ctypes.byref(address),None,0)
                if not bitmap: raise ctypes.WinError(ctypes.get_last_error())
                old_bitmap=g.SelectObject(dc,bitmap);g.SetTextColor(dc,0xffffff);g.SetBkMode(dc,1)
                glyphs=[]
                for code in range(256):
                    text=bytes([code]);extent=(ctypes.c_int*2)()
                    if not g.GetTextExtentPoint32A(dc,text,1,extent): raise ctypes.WinError(ctypes.get_last_error())
                    ctypes.memset(address,0,stride*rows)
                    if not g.TextOutA(dc,pad,pad,text,1): raise ctypes.WinError(ctypes.get_last_error())
                    g.GdiFlush();pixels=ctypes.string_at(address,stride*rows)
                    points=[(x,y) for y in range(rows) for x in range(width) if pixels[y*stride+x*3:y*stride+x*3+3]!=b'\0\0\0']
                    if points:
                        left=min(x for x,y in points);right=max(x for x,y in points)+1;top=min(y for x,y in points);bottom=max(y for x,y in points)+1
                        mask=bytearray()
                        for y in range(top,bottom):
                            for x in range(left,right):
                                b,green,r=pixels[y*stride+x*3:y*stride+x*3+3]
                                mask.extend((r,green,b))
                        glyphs.append({'advance':extent[0],'x':left-pad,'y':top-pad,'width':right-left,'height':bottom-top,'mask':base64.b64encode(mask).decode('ascii')})
                    else: glyphs.append({'advance':extent[0],'x':0,'y':0,'width':0,'height':0,'mask':''})
                fonts.append({**(dialog_metadata if size=='goto-dialog' else {}),**({'requestedHeight':height,'requestedPitch':pitch,'splash':True} if is_splash else {}),**({'stock':stock_id,**({'measurementOnly':True} if stock_id==17 else {})} if stock_id is not None else {}),'size':0 if stock_id is not None or size=='goto-dialog' else size,'style':style,'requestedFace':face,'selectedFace':name.value.decode('mbcs'),'height':h,'ascent':ascent,'descent':descent,'internalLeading':leading,'externalLeading':external,'overhang':overhang,'glyphs':glyphs})
            finally:
                if old_bitmap: g.SelectObject(dc,old_bitmap)
                if bitmap: g.DeleteObject(bitmap)
                g.SelectObject(dc,old)
                if stock_id is None and size!='goto-dialog': g.DeleteObject(font)
        blend = _blend_table(g, dc, fonts)
    finally:
        g.DeleteDC(dc)
        if dialog_owner is not None:dialog_owner.__exit__(None,None,None)
    code_page=ctypes.windll.kernel32.GetACP()
    complex_bytes=[code for code in range(256) if any(unicodedata.bidirectional(c) in ('R','AL','AN','NSM') or unicodedata.category(c) in ('Mn','Me','Cf') for c in bytes([code]).decode(f'cp{code_page}',errors='replace'))]
    return {'format':'petz-gdi-font-v1','codePage':code_page,'complexBytes':complex_bytes,'fonts':fonts, **blend}


def _blend_table(g, dc, fonts):
    # GDI smooth text uses a device gamma transfer, not linear alpha. Convert
    # that measured channel transfer instead of guessing a gamma exponent.
    levels = sorted({value for font in fonts for glyph in font['glyphs'] for value in base64.b64decode(glyph['mask'])} | {0,255})
    chosen = next(((font,code) for font in fonts if 'stock' not in font and 'dialogFont' not in font for code,glyph in enumerate(font['glyphs']) if set(levels)<=set(base64.b64decode(glyph['mask']))),None)
    if chosen is None: raise RuntimeError('Font raster requires a multi-glyph transfer stencil')
    info,code=chosen;size=info['size'];index=(1 if -size<=16 else 3) if size<0 else size
    height=info.get('requestedHeight',-size if size<0 else (12,10,15,28)[index]);style=info['style']
    font=g.CreateFontA(height,0,0,0,700 if style&1 else 400,style&2,0,0,0,0,0,0,info.get('requestedPitch',0),info['requestedFace'].encode('ascii'))
    if not font: raise ctypes.WinError(ctypes.get_last_error())
    old=g.SelectObject(dc,font);glyph=info['glyphs'][code];pad=16+abs(glyph['x']);width=pad*2+glyph['width'];rows=pad*2+info['height'];stride=(width*3+3)&~3
    header=ctypes.create_string_buffer(struct.pack('<IiiHHIIiiII',40,width,-rows,1,24,0,stride*rows,0,0,0,0));address=ctypes.c_void_p();bitmap=g.CreateDIBSection(dc,header,0,ctypes.byref(address),None,0)
    if not bitmap: g.SelectObject(dc,old);g.DeleteObject(font);raise ctypes.WinError(ctypes.get_last_error())
    old_bitmap=g.SelectObject(dc,bitmap)
    try:
        g.SetBkMode(dc,1);g.SetTextColor(dc,0xffffff);ctypes.memset(address,0,stride*rows);g.TextOutA(dc,pad,pad,bytes([code]),1);g.GdiFlush()
        initial=ctypes.string_at(address,stride*rows);positions=[initial.index(level) for level in levels];view=(ctypes.c_ubyte*(stride*rows)).from_address(address.value)
        tables=[bytearray(65536) for _ in levels]
        for foreground in range(256):
            g.SetTextColor(dc,foreground*0x10101)
            for background in range(256):
                ctypes.memset(address,background,stride*rows)
                if not g.TextOutA(dc,pad,pad,bytes([code]),1): raise ctypes.WinError(ctypes.get_last_error())
                g.GdiFlush();index=foreground*256+background
                for table,position in zip(tables,positions): table[index]=view[position]
        return {'coverageLevels':levels,'channelTransfer':base64.b64encode(b''.join(tables)).decode('ascii')}
    finally:
        g.SelectObject(dc,old_bitmap);g.DeleteObject(bitmap);g.SelectObject(dc,old);g.DeleteObject(font)


if __name__ == '__main__':
    import argparse
    import json
    from pathlib import Path
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=Path('assets/native-fonts.json'))
    parser.add_argument('--full',action='store_true',help='Convert all four native sizes and all four weight/italic combinations')
    parser.add_argument('--negative-size',type=int,action='append',default=[],help='Explicit additional negative native size selector (e.g. -18)')
    parser.add_argument('--banner',action='store_true',help='Include native Banner fitting heights 24 through 12, style zero')
    parser.add_argument('--splash',action='store_true',help='Include splash profiles together with gameplay fonts')
    parser.add_argument('--goto-dialog-exe',type=Path,help='Read verified dialog215 from this original EXE and capture its actual hidden USER32 control font')
    parser.add_argument('--default-gui',action='store_true',help='Include the actual DEFAULT_GUI_FONT stock object17 selected by More Scenes')
    parser.add_argument('--system',action='store_true',help='Include SYSTEM_FONT, the default DC font')
    parser.add_argument("--splash-only",action="store_true",help="Convert original splash LOGFONT profiles; supply a separate output path")
    args=parser.parse_args()
    if any(n>=0 for n in args.negative_size): parser.error('--negative-size must be negative')
    if args.splash_only and (args.full or args.negative_size or args.banner or args.splash or args.default_gui or args.goto_dialog_exe or args.output==Path('assets/native-fonts.json')): parser.error('--splash-only requires a separate --output and no other profile selectors')
    goto_dialog=None
    if args.goto_dialog_exe:
        import pefile
        with pefile.PE(str(args.goto_dialog_exe)) as original:goto_dialog=original.get_data(8410800,212)
    packet=(native_font_resource_packet(sizes=(),styles=(),splash=True) if args.splash_only else native_font_resource_packet(tuple(dict.fromkeys((0,1,2,3) if args.full else (0,1)))+tuple(args.negative_size),(0,1,2,3) if args.full else (1,),banner=args.banner,splash=args.splash,system=args.system,default_gui=args.default_gui,goto_dialog=goto_dialog))
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(packet,separators=(',',':')),encoding='utf-8')
    print(f"Converted {len(packet['fonts'])} owned GDI font profiles to {args.output}")
