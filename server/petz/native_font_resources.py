"""Convert the actual Windows-selected native font calls into owned glyph data.

Conversion reads installed GDI fonts; it does not redistribute system font files.
The resulting packet records selected faces and metrics instead of guessing CSS
substitutions. Extra negative native sizes must be requested explicitly.

It needs Windows GDI. The glyphs are those of a Windows-1252 (English) system, whatever the
converting machine's ANSI code page: every font is selected with ANSI_CHARSET and must report
that charset, and byte n is drawn as the character Windows-1252 gives it, through the Unicode
calls. When Windows substitutes a raster face for its own locale (FontSubstitutes
"MS Sans Serif,0" = "MS Sans Serif,177" on a Hebrew system; the stock fonts and the dialog font
carry the locale's charset), the Western font file of %WINDIR%\\Fonts is loaded for this process
under a private face name and selected instead.
"""
import base64
import ctypes
import os
import shutil
import struct
import tempfile
import unicodedata
from ctypes import wintypes as w
from contextlib import contextmanager
from hashlib import sha256


GOTO_DIALOG_SHA256='02c2c00d613fb5d53204dad88f5044ef9244d810eadb5e962f7dbc62961a84ec'
GOTO_DIALOG_FONT={'size':8,'weight':0,'italic':0,'charset':1,'face':'MS Sans Serif'}
CODE_PAGE=1252
# Byte -> character as MultiByteToWideChar(1252) gives it: the five unassigned bytes are the C1 controls of their value.
CP1252=tuple(bytes([code]).decode('cp1252',errors='ignore') or chr(code) for code in range(256))
# The 96-DPI raster files a Windows-1252 system registers for these faces.
WESTERN_RASTER_FILES={'MS Sans Serif':'sserife.fon','System':'vgasys.fon'}
ANSI_CHARSET=0;LF_CHARSET=23;LF_FACE=28

def ansi_logfont(logfont):
    """A LOGFONTA with lfCharSet ANSI_CHARSET."""
    raw=bytearray(logfont)
    if len(raw)!=60:raise ValueError('Complete LOGFONTA required')
    raw[LF_CHARSET]=ANSI_CHARSET;return bytes(raw)

@contextmanager
def western_raster_faces(g):
    """alias(face): a face name private to this process that selects the Western file of a raster face."""
    g.AddFontResourceExW.argtypes=[w.LPCWSTR,w.DWORD,ctypes.c_void_p];g.AddFontResourceExW.restype=ctypes.c_int
    g.RemoveFontResourceExW.argtypes=[w.LPCWSTR,w.DWORD,ctypes.c_void_p];g.RemoveFontResourceExW.restype=w.BOOL
    folder=tempfile.mkdtemp(prefix='petz-fonts-');loaded={}
    def alias(face):
        if face in loaded:return loaded[face][0]
        if face not in WESTERN_RASTER_FILES:raise RuntimeError(f'Windows selects {face!r} with a charset other than ANSI_CHARSET and no Western font file is known for it')
        source=os.path.join(os.environ.get('WINDIR',r'C:\Windows'),'Fonts',WESTERN_RASTER_FILES[face])
        with open(source,'rb') as file:data=file.read()
        # The same length, so every offset of the font file stays valid.
        name=('Pz'+face[2:]).encode('ascii');old=face.encode('ascii')+b'\0'
        if old not in data:raise RuntimeError(f'{source} does not hold the face {face!r}')
        path=os.path.join(folder,WESTERN_RASTER_FILES[face])
        with open(path,'wb') as file:file.write(data.replace(old,name+b'\0'))
        if not g.AddFontResourceExW(path,0x10,None):raise RuntimeError(f'Windows did not load {source}') # FR_PRIVATE
        loaded[face]=(name.decode('ascii'),path);return loaded[face][0]
    try:yield alias
    finally:
        for _,path in loaded.values():g.RemoveFontResourceExW(path,0x10,None)
        shutil.rmtree(folder,ignore_errors=True)

def select_ansi_font(g,dc,logfont,alias):
    """Create and select `logfont` with ANSI_CHARSET; (font, previous object, face). The DC must then report
    ANSI_CHARSET (GDI draws its bytes as Windows-1252 on every system), and a raster face whose file depends on the
    system locale must be that face, not GDI's replacement for a face it lacks in that charset."""
    raw=bytearray(ansi_logfont(logfont));face=bytes(raw[LF_FACE:]).split(b'\0')[0].decode('ascii');name=ctypes.create_string_buffer(256)
    for private in (False,True):
        if private:raw[LF_FACE:]=alias(face).encode('ascii').ljust(32,b'\0')
        font=g.CreateFontIndirectA(bytes(raw))
        if not font:raise ctypes.WinError(ctypes.get_last_error())
        old=g.SelectObject(dc,font)
        if g.GetTextCharset(dc)==ANSI_CHARSET and g.GetTextFaceA(dc,256,name) and (face not in WESTERN_RASTER_FILES or name.value==bytes(raw[LF_FACE:]).split(b'\0')[0]):
            return font,old,face if private else name.value.decode('ascii')
        g.SelectObject(dc,old);g.DeleteObject(font)
    raise RuntimeError(f'Windows does not select {face!r} with ANSI_CHARSET')

@contextmanager
def native_goto_dialog_font(template):
    """Read USER32's actual font for the verified hidden dialog; never run game code.
    The recorded LOGFONT is USER32's with lfCharSet ANSI_CHARSET (USER32 gives the system's charset)."""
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
        yield font,{'dialogFont':dict(GOTO_DIALOG_FONT),'dialogFontSource':{'templateSha256':GOTO_DIALOG_SHA256,'dialog':215,'control':1256,'dpi':dpi,'logfont60Hex':ansi_logfont(logfont.raw).hex()}}
    finally:
        if not u.DestroyWindow(hwnd):raise ctypes.WinError(ctypes.get_last_error())


def native_font_resource_packet(sizes=(0, 1, 2, 3), styles=(0, 1, 2, 3), *, splash=False, banner=False, system=False, default_gui=False, goto_dialog=None):
    if os.name != 'nt':
        raise RuntimeError('Native font conversion requires Windows GDI')
    g = ctypes.WinDLL('gdi32', use_last_error=True)
    signatures = {
        'CreateCompatibleDC': ([w.HDC], w.HDC),
        'CreateFontA': ([ctypes.c_int]*5+[w.DWORD]*8+[ctypes.c_char_p], w.HFONT),
        'CreateFontIndirectA': ([ctypes.c_char_p], w.HFONT),
        'GetObjectA': ([w.HGDIOBJ,ctypes.c_int,ctypes.c_void_p],ctypes.c_int),
        'GetTextCharset': ([w.HDC],ctypes.c_int),
        'SelectObject': ([w.HDC, w.HGDIOBJ], w.HGDIOBJ),
        'DeleteObject': ([w.HGDIOBJ], w.BOOL), 'DeleteDC': ([w.HDC], w.BOOL),
        'CreateDIBSection': ([w.HDC,ctypes.c_void_p,w.UINT,ctypes.POINTER(ctypes.c_void_p),w.HANDLE,w.DWORD],w.HBITMAP),
        'GetTextMetricsA': ([w.HDC,ctypes.c_void_p],w.BOOL),
        'GetTextFaceA': ([w.HDC,ctypes.c_int,ctypes.c_char_p],ctypes.c_int),
        'GetTextExtentPoint32A': ([w.HDC,ctypes.c_char_p,ctypes.c_int,ctypes.c_void_p],w.BOOL),
        'SetTextColor': ([w.HDC,w.COLORREF],w.COLORREF),
        'SetBkMode': ([w.HDC,ctypes.c_int],ctypes.c_int),
        'TextOutA': ([w.HDC,ctypes.c_int,ctypes.c_int,ctypes.c_char_p,ctypes.c_int],w.BOOL),
        'GetTextExtentPoint32W': ([w.HDC,ctypes.c_wchar_p,ctypes.c_int,ctypes.c_void_p],w.BOOL),
        'TextOutW': ([w.HDC,ctypes.c_int,ctypes.c_int,ctypes.c_wchar_p,ctypes.c_int],w.BOOL),
        'GdiFlush': ([],w.BOOL),
        'GetStockObject': ([ctypes.c_int],w.HGDIOBJ),
    }
    for name,(args,result) in signatures.items():
        fn=getattr(g,name);fn.argtypes=args;fn.restype=result
    dc=g.CreateCompatibleDC(None)
    if not dc: raise ctypes.WinError(ctypes.get_last_error())
    fonts=[];dialog_owner=None;dialog_font=None;dialog_metadata=None;western=western_raster_faces(g);alias=western.__enter__()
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
            # The game's own request, or the LOGFONT of the stock object or of USER32's dialog font.
            logfont=ctypes.create_string_buffer(struct.pack('<5i8B32s',height,0,0,0,700 if style&1 else 400,style&2,0,0,ANSI_CHARSET,0,0,0,pitch,face.encode('ascii')),60)
            given=dialog_font if size=='goto-dialog' else g.GetStockObject(stock_id) if stock_id is not None else None
            if given is not None and g.GetObjectA(given,60,logfont)!=60: raise RuntimeError('Stock or dialog font LOGFONT is unavailable')
            font,old,selected_face=select_ansi_font(g,dc,logfont.raw,alias);bitmap=None;old_bitmap=None
            try:
                metrics=ctypes.create_string_buffer(56)
                if not g.GetTextMetricsA(dc,metrics): raise ctypes.WinError(ctypes.get_last_error())
                values=struct.unpack_from('<11i',metrics.raw)
                h,ascent,descent,leading,external,average,maximum,weight,overhang,*_=values
                pad=max(8,maximum);width=pad*2+maximum+8;rows=pad*2+h+8;stride=(width*3+3)&~3
                header=ctypes.create_string_buffer(struct.pack('<IiiHHIIiiII',40,width,-rows,1,24,0,stride*rows,0,0,0,0))
                address=ctypes.c_void_p();bitmap=g.CreateDIBSection(dc,header,0,ctypes.byref(address),None,0)
                if not bitmap: raise ctypes.WinError(ctypes.get_last_error())
                old_bitmap=g.SelectObject(dc,bitmap);g.SetTextColor(dc,0xffffff);g.SetBkMode(dc,1)
                glyphs=[]
                for code in range(256):
                    text=CP1252[code];extent=(ctypes.c_int*2)();ansi=(ctypes.c_int*2)()
                    if not g.GetTextExtentPoint32W(dc,text,1,extent) or not g.GetTextExtentPoint32A(dc,bytes([code]),1,ansi): raise ctypes.WinError(ctypes.get_last_error())
                    ctypes.memset(address,0,stride*rows)
                    if not g.TextOutA(dc,pad,pad,bytes([code]),1): raise ctypes.WinError(ctypes.get_last_error())
                    g.GdiFlush();pixels=ctypes.string_at(address,stride*rows);ctypes.memset(address,0,stride*rows)
                    if not g.TextOutW(dc,pad,pad,text,1): raise ctypes.WinError(ctypes.get_last_error())
                    g.GdiFlush()
                    # The ANSI calls on this ANSI_CHARSET font must give the same Windows-1252 character on any system. The
                    # advance kept is the ANSI call's, which the game makes (it differs for control characters only).
                    if pixels!=ctypes.string_at(address,stride*rows) or (code>=32 and code!=127 and list(ansi)!=list(extent)): raise RuntimeError(f'{face}: byte {code} is not drawn as Windows-1252')
                    extent=ansi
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
                fonts.append({**(dialog_metadata if size=='goto-dialog' else {}),**({'requestedHeight':height,'requestedPitch':pitch,'splash':True} if is_splash else {}),**({'stock':stock_id,**({'measurementOnly':True} if stock_id==17 else {})} if stock_id is not None else {}),'size':0 if stock_id is not None or size=='goto-dialog' else size,'style':style,'requestedFace':face,'selectedFace':selected_face,'height':h,'ascent':ascent,'descent':descent,'internalLeading':leading,'externalLeading':external,'overhang':overhang,'glyphs':glyphs})
            finally:
                if old_bitmap: g.SelectObject(dc,old_bitmap)
                if bitmap: g.DeleteObject(bitmap)
                g.SelectObject(dc,old);g.DeleteObject(font)
        blend = _blend_table(g, dc, fonts, alias)
    finally:
        g.DeleteDC(dc)
        if dialog_owner is not None:dialog_owner.__exit__(None,None,None)
        western.__exit__(None,None,None)
    complex_bytes=[code for code in range(256) if unicodedata.bidirectional(CP1252[code]) in ('R','AL','AN','NSM') or unicodedata.category(CP1252[code]) in ('Mn','Me','Cf')]
    return {'format':'petz-gdi-font-v1','codePage':CODE_PAGE,'complexBytes':complex_bytes,'fonts':fonts, **blend}


def _blend_table(g, dc, fonts, alias):
    # GDI smooth text uses a device gamma transfer, not linear alpha. Convert
    # that measured channel transfer instead of guessing a gamma exponent.
    levels = sorted({value for font in fonts for glyph in font['glyphs'] for value in base64.b64decode(glyph['mask'])} | {0,255})
    chosen = next(((font,code) for font in fonts if 'stock' not in font and 'dialogFont' not in font for code,glyph in enumerate(font['glyphs']) if set(levels)<=set(base64.b64decode(glyph['mask']))),None)
    if chosen is None: raise RuntimeError('Font raster requires a multi-glyph transfer stencil')
    info,code=chosen;size=info['size'];index=(1 if -size<=16 else 3) if size<0 else size
    height=info.get('requestedHeight',-size if size<0 else (12,10,15,28)[index]);style=info['style']
    # The font the glyph was converted from (select_ansi_font: the Western file of a raster face).
    font,old,_=select_ansi_font(g,dc,struct.pack('<5i8B32s',height,0,0,0,700 if style&1 else 400,style&2,0,0,ANSI_CHARSET,0,0,0,info.get('requestedPitch',0),info['requestedFace'].encode('ascii')),alias)
    glyph=info['glyphs'][code];pad=16+abs(glyph['x']);width=pad*2+glyph['width'];rows=pad*2+info['height'];stride=(width*3+3)&~3
    header=ctypes.create_string_buffer(struct.pack('<IiiHHIIiiII',40,width,-rows,1,24,0,stride*rows,0,0,0,0));address=ctypes.c_void_p();bitmap=g.CreateDIBSection(dc,header,0,ctypes.byref(address),None,0)
    if not bitmap: g.SelectObject(dc,old);g.DeleteObject(font);raise ctypes.WinError(ctypes.get_last_error())
    old_bitmap=g.SelectObject(dc,bitmap)
    try:
        g.SetBkMode(dc,1);g.SetTextColor(dc,0xffffff);ctypes.memset(address,0,stride*rows);g.TextOutW(dc,pad,pad,CP1252[code],1);g.GdiFlush()
        initial=ctypes.string_at(address,stride*rows);positions=[initial.index(level) for level in levels];view=(ctypes.c_ubyte*(stride*rows)).from_address(address.value)
        tables=[bytearray(65536) for _ in levels]
        for foreground in range(256):
            g.SetTextColor(dc,foreground*0x10101)
            for background in range(256):
                ctypes.memset(address,background,stride*rows)
                if not g.TextOutW(dc,pad,pad,CP1252[code],1): raise ctypes.WinError(ctypes.get_last_error())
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
    from server.petz.asset_root import ASSET_ROOT
    parser.add_argument('--output',type=Path,default=ASSET_ROOT/'native-fonts.json')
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
    if args.splash_only and (args.full or args.negative_size or args.banner or args.splash or args.default_gui or args.goto_dialog_exe or args.output.resolve()==(ASSET_ROOT/'native-fonts.json')): parser.error('--splash-only requires a separate --output and no other profile selectors')
    goto_dialog=None
    if args.goto_dialog_exe:
        import pefile
        with pefile.PE(str(args.goto_dialog_exe)) as original:goto_dialog=original.get_data(8410800,212)
    packet=(native_font_resource_packet(sizes=(),styles=(),splash=True) if args.splash_only else native_font_resource_packet(tuple(dict.fromkeys((0,1,2,3) if args.full else (0,1)))+tuple(args.negative_size),(0,1,2,3) if args.full else (1,),banner=args.banner,splash=args.splash,system=args.system,default_gui=args.default_gui,goto_dialog=goto_dialog))
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(packet,separators=(',',':')),encoding='utf-8')
    print(f"Converted {len(packet['fonts'])} owned GDI font profiles to {args.output}")
