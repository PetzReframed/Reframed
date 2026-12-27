# Reframed Image Checker

Inspect GIF, PNG, JPEG XL and BMP files to check whether they were exported by Reframed's image tool.

## Build on Windows

Run the PowerShell script from this folder:

```powershell
powershell -ExecutionPolicy Bypass -File tools/shared/image_checker/build.ps1
```

It compiles `ReframedImageChecker.exe` using the built-in Windows .NET Framework compiler and writes the executable to `build/ReframedImageChecker.exe`.

## Usage

- Double-click `ReframedImageChecker.exe` and drag images or folders onto the window.
- Pass `--cli <file1> [file2 ...]` from a terminal to print plain-text inspection reports. Exit code `0` means at least one file matched and exit code `1` means no file matched.

## How detection works

Every file exported by the tool carries two independent hidden markers implemented in [image-provenance.js](../../../web/shared/image-provenance.js):

1. **Hidden binary container record:** a 32-byte ChaCha20-masked binary payload (8-byte random nonce, 20-byte header with binary magic, format, dimensions, frame count, scale, layer count, flags and UTC minute, plus CRC-32). It uses a GIF89a Application Extension (`C8F2A91E001`), a PNG private ancillary safe-to-copy chunk (`pxDa`), or a JPEG XL ISO BMFF `uuid` box. Because the payload is nonce-masked binary with no readable text, standard viewers and Windows Properties do not display it.
2. **Invisible pixel pattern:** a 32x32 row-balanced and column-balanced Manchester-paired blue-channel LSB pattern applied to opaque pixels (at most +/-1 in blue). In GIF exports, partner `(R, G, B ^ 1)` palette entries are paired within available palette slots so exact-palette exports stay lossless and quantized exports preserve paired coverage. The detector folds adjacent horizontal blue-LSB differences into a 32x32 table and scans all 1,024 crop offsets and integer scales `1x` to `4x`, requiring both pixel-level (`z >= 8.0`) and tile-level (`z >= 7.5`) correlation so repeating wallpapers and solid backgrounds do not trigger false positives.

## Verification limits

- Container metadata survives unmodified file transfers and hosting that preserves ancillary chunks.
- The pixel pattern survives metadata stripping, lossless re-saving (PNG, GIF, BMP), cropping and integer scaling, including placing a pet cutout onto another canvas.
- Heavy lossy re-compression (such as JPEG) or non-integer resampling destroys both layers.
- Because this repository is open source, a determined person who reads the source code can write a tool to strip both layers.
