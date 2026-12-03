const descriptions=new WeakSet();

// Only these scalar records can be read across a draw without invoking a surface adapter.
export function createBrowserBitmapDescription(width,height,bitsPerPixel,stride,topDown,kind,paletteEntries){
 const info=Object.freeze({width,height,bitsPerPixel,stride,topDown,kind,paletteEntries});
 descriptions.add(info);return info;
}
export function isBrowserBitmapDescription(info){return descriptions.has(info);}
