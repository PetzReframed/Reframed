const modules=new WeakMap(),roots=new WeakSet(),downloads=new WeakSet(),banners=new WeakSet();
export const isNativeEditorIconsTable=value=>Boolean(value?.module&&modules.get(value.module)?.icons===value);
// The Editor filmstrip subclass's XAbstractDraw table 1f10c: +4 GetBits 439410, +8 CloseBits 4098f0 and +c GetBounds 439490
// are thunks to the Petz5Filmstrip bodies.
export const isNativeEditorIconsDrawingTable=value=>Boolean(value?.module&&modules.get(value.module)?.iconsDrawing===value);
export const isNativeEditorAreaTable=value=>roots.has(value);
export const isNativeEditorTimerTable=value=>Boolean(value?.module&&modules.get(value.module)?.timer===value);
export const isNativeEditorSurfaceTable=value=>Boolean(value?.module&&modules.get(value.module)?.surface===value);
export const isNativeEditorDrawPortTable=value=>Boolean(value?.module&&modules.get(value.module)?.drawPort===value);
export const isNativeEditorDownloadTable=value=>downloads.has(value);
export const isNativeEditorBannerTable=value=>banners.has(value);
// The Editor's Ledge subclass (Sprite_Ledge's exe Ledge): +8 is 10007e80, Ledge::~Ledge then PetzDelete.
// The Editor's XMemory subclass 1f804 (embedded sound files +d90 and path bitmaps +3cd8): +0 is 10006300 (~XMemory, then
// PetzDelete when flags & 1); +4 and +8 are thunks to XMemory::XAllocate 441b20 and FreeMyMemory 441ad0. XMemory's
// first word is a DWORD, so the table is its preferred-base address.
export const NATIVE_EDITOR_MEMORY_VTABLE=0x1001f804;
export const isNativeEditorLedgeTable=value=>Boolean(value?.module&&modules.get(value.module)?.ledge===value);
export function nativeEditorAreaTables(module){
 if(module?.container!=='Area/Editor.env'||module.sha256!=='7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba')throw Error('Native Editor requires verified original module.');
 if(!modules.has(module)){const table=rva=>Object.freeze({module,rva}),t={root:table(0x202dc),download:table(0x202d0),banner:table(0x202c0),listener:table(0x202a4),timer:table(0x2041c),head:table(0x20294),auxiliary:table(0x20784),surface:table(0x2042c),drawPort:table(0x2043c),icons:table(0x1f130),iconsDrawing:table(0x1f10c),lair:table(0x1eaac),lairMember:table(0x1ea9c),lairHead:table(0x1ea8c),ledge:table(0x1f834),footprint:table(0x2049c),footprintMember:table(0x2048c),footprintHead:table(0x2047c),vb:Object.freeze({module,rva:0x20420,field0:-4,field4:0x101c})};modules.set(module,t);roots.add(t.root);downloads.add(t.download);banners.add(t.banner);}
 return modules.get(module);
}
