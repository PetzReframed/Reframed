// Remove the native Desktop backdrop before the webview scales or color-manages the frame.
export function clearDesktopPixels(rgba) {
 for (let i = 0; i < rgba.length; i += 4) {
  if (rgba[i] === 1 && rgba[i + 1] === 254 && rgba[i + 2] === 3) {
   rgba[i] = rgba[i + 1] = rgba[i + 2] = rgba[i + 3] = 0;
  }
 }
}
