# Oddballz asset index

Written by `python -m tools.oddballz.assets extract`. Paths are relative to `resources/oddballz/`.

## Creatures

| Code | Name | Tray | Slot | Came | Folder |
| --- | --- | ---: | ---: | --- | --- |
| HK | Honker | 1 | 1 | on the disk | `eggs/HONKER/` |
| QP | Quadrapus | 1 | 2 | on the disk | `eggs/QUADRPUS/` |
| NV | Norvil | 1 | 3 | as a download, `Norvil.esp` | `eggs/NORVIL/` |
| AN | Zott | 1 | 4 | on the disk | `eggs/ZOTT/` |
| JE | Jester | 1 | 5 | as a download, `Jester.esp` | `eggs/JESTER/` |
| SM | Snowbo | 1 | 6 | as a download, `Snowbo.esp` | `eggs/SNOWBO/` |
| WA | Walret | 1 | 7 | on the disk | `eggs/WALRET/` |
| DI | Dynaroo | 1 | 8 | on the disk | `eggs/DYNAROO/` |
| AE | Modvark | 1 | 9 | on the disk | `eggs/MODVARK/` |
| LP | Lips | 1 | 10 | on the disk | `eggs/LIPS/` |
| PF | Skorch | 1 | 11 | as a download, `Skorch.esp` | `eggs/SKORCH/` |
| DA | 102 | 1 | 12 | as a download, `102.esp` | `eggs/102/` |
| GZ | Grinnz | 2 | 1 | as a download, `Grinnz.esp` | `eggs/GRINNZ/` |

## Downloadable eggs

Each is a cabinet (`.esp`). Its files are imported and rebuilt byte for byte; the cabinet itself is not rebuilt (its compressed stream depends on the program that made it), so only its size and SHA-256 are kept.

| Cabinet | Bytes | SHA-256 | Files | Title |
| --- | ---: | --- | ---: | --- |
| `102.esp` | 589029 | `fccef19d3fbe0fce71aed5255634d3839429edd6fd34995f6e4ed2114f3703dd` | 3 | 102, One of the original 13 by PF Magic |
| `Grinnz.esp` | 926214 | `5893d16572ed7e09b36d0ba93764d2666c7b1bd61216362fce95f3960a87cdcf` | 3 | Grinnz, One of the original 13 by PF Magic |
| `Jester.esp` | 1245955 | `06f977f627622e965f952fef09c76206601a7d6209d4a66263f86e180986caa5` | 3 | Jester, One of the original 13 by PF Magic |
| `Norvil.esp` | 943317 | `ea91012e35d908cf1cf42cd073c1f5f3c4a87133c848b03de2f8c4fabc43d057` | 3 | Norvil, One of the original 13 by PF Magic |
| `Skorch.esp` | 1139131 | `0fd91b0bfa150cb01e67abe656c4021edee943f7014e745fab020da21d6db7cb` | 3 | Skorch, One of the original 13 by PF Magic |
| `Snowbo.esp` | 911734 | `5ca8533f416a6ddb3c6c3b691bfb23c55018aba8ddb9e63152aaf59edfec433f` | 3 | Snowbo, One of the original 13 by PF Magic |

## Modules

| Folder | Original file | Kept as | Bytes |
| --- | --- | --- | ---: |
| `program/` | `ODDBALLZ.WAD` in `ODDLINGZ.1` | resources only | 1488896 |
| `loader/` | `ODDBALLZ.EXE` in `ODDLINGZ.1` | resources only | 32768 |
| `startup/retail/` | `ODDZITRX.DLL` on the disk | whole module | 15360 |
| `startup/starter/` | `ODDZITRO.DLL` on the disk | whole module | 15872 |
| `common/base/` | `ODDZREZ.DLL` in `ODDLINGZ.1` | whole module | 2012672 |
| `common/retail/` | `ODDZREZX.DLL` in `ODDBALLZ.Z` | whole module | 4712448 |
| `sounds/base/` | `ODDZSND.DLL` in `ODDLINGZ.1` | whole module | 660992 |
| `sounds/retail/` | `ODDZSNDX.DLL` in `ODDBALLZ.Z` | whole module | 1375232 |
| `eggs/102/odd/` | `102.ODD` in `102.esp` | whole module | 1378304 |
| `eggs/102/odx/` | `102.ODx` in `102.esp` | whole module | 18432 |
| `eggs/DYNAROO/odd/` | `EGGZ/DYNAROO/DYNAROO.ODD` in `ODDBALLZ.Z` | whole module | 3188224 |
| `eggs/DYNAROO/odx/` | `EGGZ/DYNAROO/DYNAROO.ODX` in `ODDBALLZ.Z` | whole module | 19968 |
| `eggs/GRINNZ/odd/` | `GRINNZ.ODD` in `Grinnz.esp` | whole module | 1725952 |
| `eggs/GRINNZ/odx/` | `GRINNZ.ODx` in `Grinnz.esp` | whole module | 19456 |
| `eggs/HONKER/odd/` | `EGGZ/HONKER/HONKER.ODD` in `ODDBALLZ.Z` | whole module | 2280448 |
| `eggs/HONKER/odx/` | `EGGZ/HONKER/HONKER.ODX` in `ODDBALLZ.Z` | whole module | 19968 |
| `eggs/JESTER/odd/` | `JESTER.ODD` in `Jester.esp` | whole module | 2307584 |
| `eggs/JESTER/odx/` | `JESTER.ODx` in `Jester.esp` | whole module | 19968 |
| `eggs/LIPS/odd/` | `EGGZ/LIPS/LIPS.ODD` in `ODDBALLZ.Z` | whole module | 2972160 |
| `eggs/LIPS/odx/` | `EGGZ/LIPS/LIPS.ODX` in `ODDBALLZ.Z` | whole module | 19968 |
| `eggs/MODVARK/odd/` | `EGGZ/MODVARK/MODVARK.ODD` in `ODDBALLZ.Z` | whole module | 2661376 |
| `eggs/MODVARK/odx/` | `EGGZ/MODVARK/MODVARK.ODX` in `ODDBALLZ.Z` | whole module | 19968 |
| `eggs/NORVIL/odd/` | `NORVIL.ODD` in `Norvil.esp` | whole module | 2410496 |
| `eggs/NORVIL/odx/` | `NORVIL.ODx` in `Norvil.esp` | whole module | 18432 |
| `eggs/QUADRPUS/odd/` | `EGGZ/QUADRPUS/QUADRPUS.ODD` in `ODDBALLZ.Z` | whole module | 2787328 |
| `eggs/QUADRPUS/odx/` | `EGGZ/QUADRPUS/QUADRPUS.ODX` in `ODDBALLZ.Z` | whole module | 19968 |
| `eggs/SKORCH/odd/` | `SKORCH.ODD` in `Skorch.esp` | whole module | 3038720 |
| `eggs/SKORCH/odx/` | `SKORCH.ODx` in `Skorch.esp` | whole module | 18432 |
| `eggs/SNOWBO/odd/` | `SNOWBO.ODD` in `Snowbo.esp` | whole module | 1924096 |
| `eggs/SNOWBO/odx/` | `SNOWBO.ODx` in `Snowbo.esp` | whole module | 16896 |
| `eggs/WALRET/odd/` | `EGGZ/WALRET/WALRET.ODD` in `ODDLINGZ.1` | whole module | 1065472 |
| `eggs/WALRET/odx/` | `EGGZ/WALRET/WALRET.ODX` in `ODDBALLZ.Z` | whole module | 1599488 |
| `eggs/ZOTT/odd/` | `EGGZ/ZOTT/ZOTT.ODD` in `ODDBALLZ.Z` | whole module | 3716096 |
| `eggs/ZOTT/odx/` | `EGGZ/ZOTT/ZOTT.ODX` in `ODDBALLZ.Z` | whole module | 19456 |

## Plain files

| File | Original file | Bytes |
| --- | --- | ---: |
| `eggs/102/espinfo.inf` | `espinfo.inf` in `102.esp` | 116 |
| `eggs/GRINNZ/espinfo.inf` | `espinfo.inf` in `Grinnz.esp` | 119 |
| `eggs/JESTER/espinfo.inf` | `espinfo.inf` in `Jester.esp` | 119 |
| `eggs/NORVIL/espinfo.inf` | `espinfo.inf` in `Norvil.esp` | 119 |
| `eggs/SKORCH/espinfo.inf` | `espinfo.inf` in `Skorch.esp` | 119 |
| `eggs/SNOWBO/espinfo.inf` | `espinfo.inf` in `Snowbo.esp` | 119 |
| `playpens/AGAR.jxl` | `art/playpenz/AGAR.BMP` in `ODDBALLZ.Z` | 17462 |
| `playpens/AREA_51.jxl` | `art/playpenz/AREA_51.BMP` in `ODDBALLZ.Z` | 17462 |
| `playpens/BIOLAB.jxl` | `BIOLAB.BMP` in the re-release | 47734 |
| `playpens/BULLSEYE.jxl` | `BULLSEYE.BMP` in the re-release | 1017144 |
| `playpens/CLOUDS.jxl` | `art/playpenz/CLOUDS.BMP` in `ODDBALLZ.Z` | 17462 |
| `playpens/DARKRAIN.jxl` | `DARKRAIN.BMP` in the re-release | 47736 |
| `playpens/DOTS.jxl` | `DOTS.BMP` in the re-release | 480568 |
| `playpens/EMERALD.jxl` | `art/playpenz/EMERALD.BMP` in `ODDBALLZ.Z` | 3014 |
| `playpens/FLOWER.jxl` | `FLOWER.BMP` in the re-release | 21816 |
| `playpens/GRN_SAND.jxl` | `art/playpenz/GRN_SAND.BMP` in `ODDBALLZ.Z` | 17462 |
| `playpens/GRY_SAND.jxl` | `art/playpenz/GRY_SAND.BMP` in `ODDBALLZ.Z` | 17462 |
| `playpens/JADE.jxl` | `art/playpenz/JADE.BMP` in `ODDBALLZ.Z` | 17462 |
| `playpens/LAVALAMP.jxl` | `LAVALAMP.BMP` in the re-release | 84024 |
| `playpens/LAVENDER.jxl` | `art/playpenz/LAVENDER.BMP` in `ODDBALLZ.Z` | 17462 |
| `playpens/LIGHTS.jxl` | `LIGHTS.BMP` in the re-release | 47734 |
| `playpens/LILAC.jxl` | `art/playpenz/LILAC.BMP` in `ODDBALLZ.Z` | 5174 |
| `playpens/NIGHTSKY.jxl` | `NIGHTSKY.BMP` in the re-release | 785462 |
| `playpens/NON_SKID.jxl` | `art/playpenz/NON_SKID.BMP` in `ODDBALLZ.Z` | 17462 |
| `playpens/ODD_MOON.jxl` | `art/playpenz/ODD_MOON.BMP` in `ODDBALLZ.Z` | 17462 |
| `playpens/ODDBALL1.jxl` | `art/playpenz/ODDBALL1.BMP` in `ODDBALLZ.Z` | 5172 |
| `playpens/ODDBALL2.jxl` | `art/playpenz/ODDBALL2.BMP` in `ODDBALLZ.Z` | 5172 |
| `playpens/ODDBALL3.jxl` | `art/playpenz/ODDBALL3.BMP` in `ODDBALLZ.Z` | 5174 |
| `playpens/ODDBALL4.jxl` | `art/playpenz/ODDBALL4.BMP` in `ODDBALLZ.Z` | 5174 |
| `playpens/ODDBALL5.jxl` | `art/playpenz/ODDBALL5.BMP` in `ODDBALLZ.Z` | 5174 |
| `playpens/OIC.jxl` | `art/playpenz/OIC.BMP` in `ODDBALLZ.Z` | 17462 |
| `playpens/PATIO.jxl` | `art/playpenz/PATIO.BMP` in `ODDBALLZ.Z` | 17462 |
| `playpens/PLAIN.jxl` | `art/playpenz/PLAIN.BMP` in `ODDBALLZ.Z` | 2102 |
| `playpens/PLANET_Z.jxl` | `art/playpenz/PLANET_Z.BMP` in `ODDBALLZ.Z` | 17462 |
| `playpens/RUBY.jxl` | `art/playpenz/RUBY.BMP` in `ODDBALLZ.Z` | 17462 |
| `playpens/SAND.jxl` | `art/playpenz/SAND.BMP` in `ODDBALLZ.Z` | 5174 |
| `playpens/SQUARES.jxl` | `SQUARES.BMP` in the re-release | 21814 |
| `playpens/XENA.jxl` | `art/playpenz/XENA.BMP` in `ODDBALLZ.Z` | 17462 |
| `playpens/YELLOW.jxl` | `art/playpenz/YELLOW.BMP` in `ODDBALLZ.Z` | 17462 |
| `textures/ANT4.jxl` | `art/textures/ANT4.BMP` in `ODDBALLZ.Z` | 9270 |
| `textures/ANT6.jxl` | `art/textures/ANT6.BMP` in `ODDBALLZ.Z` | 9270 |
| `textures/ANT7.jxl` | `art/textures/ANT7.BMP` in `ODDBALLZ.Z` | 9270 |
| `textures/BLUPURP.jxl` | `art/textures/BLUPURP.BMP` in `ODDBALLZ.Z` | 9270 |
| `textures/COW2.jxl` | `art/textures/COW2.BMP` in `ODDBALLZ.Z` | 8928 |
| `textures/COW3.jxl` | `art/textures/COW3.BMP` in `ODDBALLZ.Z` | 8928 |
| `textures/DALMAT1.jxl` | `art/textures/DALMAT1.BMP` in `ODDBALLZ.Z` | 8928 |
| `textures/DALMAT2.jxl` | `art/textures/DALMAT2.BMP` in `ODDBALLZ.Z` | 8928 |
| `textures/ELFANT10.jxl` | `art/textures/ELFANT10.BMP` in `ODDBALLZ.Z` | 9270 |
| `textures/FEATHERS.jxl` | `art/textures/FEATHERS.BMP` in `ODDBALLZ.Z` | 9270 |
| `textures/HAIR10.jxl` | `art/textures/HAIR10.BMP` in `ODDBALLZ.Z` | 9270 |
| `textures/LAVA.jxl` | `art/textures/LAVA.BMP` in `ODDBALLZ.Z` | 9270 |
| `textures/LEOPARD.jxl` | `art/textures/LEOPARD.BMP` in `ODDBALLZ.Z` | 9270 |
| `textures/LEOPARD2.jxl` | `art/textures/LEOPARD2.BMP` in `ODDBALLZ.Z` | 9270 |
| `textures/PETRI.jxl` | `art/textures/PETRI.BMP` in `ODDBALLZ.Z` | 9270 |
| `textures/PLUSH.jxl` | `art/textures/PLUSH.BMP` in `ODDBALLZ.Z` | 9270 |
| `textures/POLKA1.jxl` | `art/textures/POLKA1.BMP` in `ODDBALLZ.Z` | 18432 |
| `textures/POLKA12.jxl` | `art/textures/POLKA12.BMP` in `ODDBALLZ.Z` | 8928 |
| `textures/POLKA15.jxl` | `art/textures/POLKA15.BMP` in `ODDBALLZ.Z` | 8928 |
| `textures/POLKA3.jxl` | `art/textures/POLKA3.BMP` in `ODDBALLZ.Z` | 9270 |
| `textures/PURP.jxl` | `art/textures/PURP.BMP` in `ODDBALLZ.Z` | 8928 |
| `textures/SNAKE1.jxl` | `art/textures/SNAKE1.BMP` in `ODDBALLZ.Z` | 9270 |
| `textures/SUEDE10.jxl` | `art/textures/SUEDE10.BMP` in `ODDBALLZ.Z` | 9270 |
| `textures/TERRY_CL.jxl` | `art/textures/TERRY_CL.BMP` in `ODDBALLZ.Z` | 9270 |
| `songs/JB_TUNE1.WAV` | `songs/JB_TUNE1.WAV` in `ODDBALLZ.Z` | 52758 |
| `songs/JB_TUNE2.WAV` | `songs/JB_TUNE2.WAV` in `ODDBALLZ.Z` | 46196 |
| `songs/JB_TUNE3.WAV` | `songs/JB_TUNE3.WAV` in `ODDBALLZ.Z` | 44154 |
| `songs/JB_TUNE4.WAV` | `songs/JB_TUNE4.WAV` in `ODDBALLZ.Z` | 44952 |
| `help/ODDZHELP.HLP` | `ODDZHELP.HLP` on the disk | 225146 |
| `text/README.TXT` | `README.TXT` on the disk | 15936 |

## Not imported

| Original file | Bytes | SHA-256 | Reason |
| --- | ---: | --- | --- |
| `AUTORUN.INF` on the disk | 27 | `6937844cf6c627ac83ea8c4ae249f149409fb551caa4bd6a775928a42c38a0ea` | installer: its programs, scripts and listings are not part of the game |
| `SETUP.EXE` on the disk | 310272 | `261c4161d8a3c671652fb5709454cf1ee3879263aabcdc4ccb33e022c0437f81` | installer: its programs, scripts and listings are not part of the game |
| `SETUP.INS` on the disk | 37882 | `d3ca0d87a80ba10dbf4af68b2d75ca900143cc1c03129c1a14ebc78bd8beb2af` | installer: its programs, scripts and listings are not part of the game |
| `SETUP.PKG` on the disk | 1991 | `7fc85d256384e16221956f3938034448c4604059336a13cfe1a320bcc509330b` | installer: its programs, scripts and listings are not part of the game |
| `ODDLINGZ.LST` in `MANIFEST.Z` | 837 | `21c75126e777cae7b62d9303a70d24018a42c0ce63698999ecf66778b2e948ea` | installer: its programs, scripts and listings are not part of the game |
| `ODDBALLZ.LST` in `MANIFEST.Z` | 4625 | `7bb8f7f74a8e107b757f5256d8aeaa23b0176ea844b6b5c362c2ed8484c7ecba` | installer: its programs, scripts and listings are not part of the game |
| `SYSTEM.LST` in `MANIFEST.Z` | 734 | `94177c62dcd6a41ad12a0e59a75b0fdb41a18d01aa06b2e11bb5d2dc0014273b` | installer: its programs, scripts and listings are not part of the game |
| `ODDBALLZ.SCR` in `ODDBALLZ.Z` | 33792 | `5095510fd717a843e535ef5c04a930865b5b3fd1e9effaebd4b01903b29251a2` | screen saver (out of scope) |
| `OSNDCLBK.DLL` in `ODDLINGZ.1` | 2560 | `7f5a54d98eefcfa83be8c9ce1586e7edcd7e7776dc100f8080a089b93bb2ca52` | HMI Sound Operating System library (third party): the port does not run it |
| `SOSLIBOD.DLL` in `ODDLINGZ.1` | 70605 | `4a7986c82d29e996440af44ef346db75568fdb9f59aeaef841e805985d8c52ce` | HMI Sound Operating System library (third party): the port does not run it |
| `StartKit/STARTKIT.INS` in `ODDLINGZ.1` | 39196 | `9af3bbf66ab859e91822ffda3dda630b7364946957952b8b2bf0e4563cfc18e4` | Starter Kit maker (out of scope) |
| `StartKit/EGG.INS` in `ODDLINGZ.1` | 38122 | `13baa9d998653a87e813a00ef3489740a5ed274caa84cfe2447c9d233af63cc6` | Starter Kit maker (out of scope) |
| `StartKit/STARTKIT.Z` in `ODDLINGZ.1` | 1070 | `6be675465bf9f21831ade280f59332e7d9d1144828cae45fd9730aed92ff57e2` | Starter Kit maker (out of scope) |
| `winsys/CTL3DV2.DLL` in `SYSTEM.Z` | 27632 | `128f259a06b050beb488f80cee093d3deb4a2b4a4e03460ce3075d3cd0b580e6` | Microsoft redistributable (WinG 1.0, CTL3D, DVA.386): the port does not use it |
| `winsys/DVA.386` in `SYSTEM.Z` | 1966 | `19f9c5a1d8dd6a93758741b82578c126263b2892e2b219d6f92ef17f0848bfa7` | Microsoft redistributable (WinG 1.0, CTL3D, DVA.386): the port does not use it |
| `winsys/WING.DLL` in `SYSTEM.Z` | 92208 | `4d21333b4997beecb667181bee4c1081b32be8f1d54ce0e71eeee173fecd3f52` | Microsoft redistributable (WinG 1.0, CTL3D, DVA.386): the port does not use it |
| `winsys/WING32.DLL` in `SYSTEM.Z` | 12800 | `bb1f552e2525e784b61d2fe0ca23f3402adec05aa5f92f4c1dfbea3966a84cbb` | Microsoft redistributable (WinG 1.0, CTL3D, DVA.386): the port does not use it |
| `winsys/WINGDE.DLL` in `SYSTEM.Z` | 188960 | `e3fdd4ee8cb81c4a88371c84364d9aabe90ea0b4286a0a7705929b4189a54fb5` | Microsoft redistributable (WinG 1.0, CTL3D, DVA.386): the port does not use it |
| `winsys/WINGDIB.DRV` in `SYSTEM.Z` | 6736 | `26e2296e247eb7065a90eca42ee82bdb2df8d67d65b9f8f269ae6977223abf81` | Microsoft redistributable (WinG 1.0, CTL3D, DVA.386): the port does not use it |
| `winsys/WINGPAL.WND` in `SYSTEM.Z` | 5024 | `d845868b8dc3551b2b9a3a1c3cd21ec9b7148ef79eed30c82cba83a1d09547a7` | Microsoft redistributable (WinG 1.0, CTL3D, DVA.386): the port does not use it |
| `_ISRES.DLL` in `~INS0762.LIB` | 44032 | `986c97976f35c289b5353837a9887f47fe56d82dee59a490c21071804458eb9f` | installer: its programs, scripts and listings are not part of the game |

## Module files

| File | Kind | Resource | Bytes |
| --- | --- | --- | ---: |
| `program/bitmaps/2000.jxl` | bitmaps | 2/2000 | 5068 |
| `program/bitmaps/21.jxl` | bitmaps | 2/21 | 5630 |
| `program/bitmaps/2100.jxl` | bitmaps | 2/2100 | 31640 |
| `program/bitmaps/2200.jxl` | bitmaps | 2/2200 | 20137 |
| `program/bitmaps/22000.jxl` | bitmaps | 2/22000 | 1492 |
| `program/bitmaps/2300.jxl` | bitmaps | 2/2300 | 10438 |
| `program/bitmaps/2301.jxl` | bitmaps | 2/2301 | 9413 |
| `program/bitmaps/55.jxl` | bitmaps | 2/55 | 1429 |
| `program/bitmaps/56.jxl` | bitmaps | 2/56 | 700 |
| `program/cursors/1000.cur` | cursors | 1/1, 12/1000 | 326 |
| `program/cursors/1001.cur` | cursors | 1/2, 12/1001 | 326 |
| `program/cursors/1002.cur` | cursors | 1/3, 12/1002 | 326 |
| `program/cursors/1003.cur` | cursors | 1/4, 12/1003 | 326 |
| `program/cursors/1004.cur` | cursors | 1/5, 12/1004 | 326 |
| `program/cursors/1005.cur` | cursors | 1/6, 12/1005 | 326 |
| `program/cursors/1006.cur` | cursors | 1/7, 12/1006 | 326 |
| `program/cursors/1020.cur` | cursors | 1/8, 12/1020 | 326 |
| `program/cursors/1021.cur` | cursors | 1/9, 12/1021 | 326 |
| `program/cursors/1022.cur` | cursors | 1/10, 12/1022 | 326 |
| `program/cursors/1023.cur` | cursors | 1/11, 12/1023 | 326 |
| `program/cursors/1024.cur` | cursors | 1/12, 12/1024 | 326 |
| `program/cursors/1025.cur` | cursors | 1/13, 12/1025 | 326 |
| `program/cursors/1040.cur` | cursors | 1/14, 12/1040 | 326 |
| `program/cursors/1041.cur` | cursors | 1/15, 12/1041 | 326 |
| `program/cursors/1042.cur` | cursors | 1/16, 12/1042 | 326 |
| `program/cursors/1043.cur` | cursors | 1/17, 12/1043 | 326 |
| `program/cursors/1044.cur` | cursors | 1/18, 12/1044 | 326 |
| `program/cursors/1060.cur` | cursors | 1/19, 12/1060 | 326 |
| `program/cursors/1061.cur` | cursors | 1/20, 12/1061 | 326 |
| `program/cursors/1062.cur` | cursors | 1/21, 12/1062 | 326 |
| `program/cursors/1080.cur` | cursors | 1/22, 12/1080 | 326 |
| `program/cursors/1081.cur` | cursors | 1/23, 12/1081 | 326 |
| `program/cursors/1082.cur` | cursors | 1/24, 12/1082 | 326 |
| `program/cursors/1120.cur` | cursors | 1/25, 12/1120 | 326 |
| `program/cursors/1121.cur` | cursors | 1/26, 12/1121 | 326 |
| `program/cursors/1122.cur` | cursors | 1/27, 12/1122 | 326 |
| `program/cursors/1123.cur` | cursors | 1/28, 12/1123 | 326 |
| `program/cursors/1140.cur` | cursors | 1/29, 12/1140 | 326 |
| `program/cursors/1141.cur` | cursors | 1/30, 12/1141 | 326 |
| `program/cursors/1142.cur` | cursors | 1/31, 12/1142 | 326 |
| `program/cursors/1143.cur` | cursors | 1/32, 12/1143 | 326 |
| `program/cursors/1144.cur` | cursors | 1/33, 12/1144 | 326 |
| `program/cursors/1145.cur` | cursors | 1/34, 12/1145 | 326 |
| `program/cursors/1146.cur` | cursors | 1/35, 12/1146 | 326 |
| `program/cursors/1160.cur` | cursors | 1/36, 12/1160 | 326 |
| `program/cursors/1161.cur` | cursors | 1/37, 12/1161 | 326 |
| `program/cursors/1162.cur` | cursors | 1/38, 12/1162 | 326 |
| `program/cursors/1180.cur` | cursors | 1/39, 12/1180 | 326 |
| `program/cursors/1181.cur` | cursors | 1/40, 12/1181 | 326 |
| `program/cursors/1182.cur` | cursors | 1/41, 12/1182 | 326 |
| `program/cursors/1200.cur` | cursors | 1/42, 12/1200 | 326 |
| `program/cursors/1201.cur` | cursors | 1/43, 12/1201 | 326 |
| `program/cursors/1202.cur` | cursors | 1/44, 12/1202 | 326 |
| `program/cursors/1203.cur` | cursors | 1/45, 12/1203 | 326 |
| `program/cursors/1204.cur` | cursors | 1/46, 12/1204 | 326 |
| `program/cursors/1220.cur` | cursors | 1/47, 12/1220 | 326 |
| `program/cursors/1221.cur` | cursors | 1/48, 12/1221 | 326 |
| `program/cursors/1222.cur` | cursors | 1/49, 12/1222 | 326 |
| `program/cursors/1223.cur` | cursors | 1/50, 12/1223 | 326 |
| `program/cursors/1224.cur` | cursors | 1/51, 12/1224 | 326 |
| `program/cursors/1225.cur` | cursors | 1/52, 12/1225 | 326 |
| `program/cursors/1226.cur` | cursors | 1/53, 12/1226 | 326 |
| `program/cursors/1227.cur` | cursors | 1/54, 12/1227 | 326 |
| `program/cursors/1228.cur` | cursors | 1/55, 12/1228 | 326 |
| `program/cursors/1229.cur` | cursors | 1/56, 12/1229 | 326 |
| `program/cursors/1240.cur` | cursors | 1/57, 12/1240 | 326 |
| `program/cursors/1241.cur` | cursors | 1/58, 12/1241 | 326 |
| `program/cursors/1242.cur` | cursors | 1/59, 12/1242 | 326 |
| `program/cursors/1243.cur` | cursors | 1/60, 12/1243 | 326 |
| `program/cursors/1260.cur` | cursors | 1/61, 12/1260 | 326 |
| `program/cursors/1261.cur` | cursors | 1/62, 12/1261 | 326 |
| `program/cursors/1262.cur` | cursors | 1/63, 12/1262 | 326 |
| `program/cursors/1263.cur` | cursors | 1/64, 12/1263 | 326 |
| `program/cursors/1280.cur` | cursors | 1/65, 12/1280 | 326 |
| `program/cursors/1281.cur` | cursors | 1/66, 12/1281 | 326 |
| `program/cursors/1282.cur` | cursors | 1/67, 12/1282 | 326 |
| `program/cursors/1283.cur` | cursors | 1/68, 12/1283 | 326 |
| `program/cursors/1284.cur` | cursors | 1/69, 12/1284 | 326 |
| `program/cursors/1285.cur` | cursors | 1/70, 12/1285 | 326 |
| `program/dialogs/10065 Select Tunes.json` | dialogs | 5/10065 | 1578 |
| `program/dialogs/2000 Change Password.json` | dialogs | 5/2000 | 1193 |
| `program/dialogs/2001 Oddballz Screen Saver.json` | dialogs | 5/2001 | 925 |
| `program/dialogs/2002 Oddballz Screen Saver.json` | dialogs | 5/2002 | 520 |
| `program/dialogs/2003 Screen Saver Options.json` | dialogs | 5/2003 | 3015 |
| `program/dialogs/2004 Screen Saver Options.json` | dialogs | 5/2004 | 2142 |
| `program/dialogs/225.json` | dialogs | 5/225 | 315 |
| `program/dialogs/30 Sliders.json` | dialogs | 5/30 | 5918 |
| `program/dialogs/31 Sliders.json` | dialogs | 5/31 | 5885 |
| `program/dialogs/500 Edit.json` | dialogs | 5/500 | 431 |
| `program/dialogs/601 Debugging Prefs.json` | dialogs | 5/601 | 2513 |
| `program/dialogs/602 Info on %s.json` | dialogs | 5/602 | 2686 |
| `program/dialogs/603 Enter Serial Number.json` | dialogs | 5/603 | 1424 |
| `program/dialogs/606 Toy Options.json` | dialogs | 5/606 | 4442 |
| `program/dialogs/607 Already Unlocked.json` | dialogs | 5/607 | 959 |
| `program/dialogs/609 Confirm Creating a Starter Kit.json` | dialogs | 5/609 | 1103 |
| `program/dialogs/611 About Oddballz.json` | dialogs | 5/611 | 1017 |
| `program/dialogs/612.json` | dialogs | 5/612 | 196 |
| `program/dialogs/613 General Options.json` | dialogs | 5/613 | 2707 |
| `program/dialogs/614 Oddballz Photo.json` | dialogs | 5/614 | 1086 |
| `program/dialogs/615 New Egg.json` | dialogs | 5/615 | 1276 |
| `program/dialogs/616 Name Your Oddballz.json` | dialogs | 5/616 | 1228 |
| `program/dialogs/617 Retail Only Feature.json` | dialogs | 5/617 | 582 |
| `program/dialogs/618 Demo Egg Only.json` | dialogs | 5/618 | 972 |
| `program/icons/1.ico` | icons | 3/2, 14/1 | 766 |
| `program/icons/100.ico` (same bytes as `program/icons/1.ico`) | icons | 3/1, 14/100 | 766 |
| `program/menus/1000.json` | menus | 4/1000 | 2071 |
| `program/names/1.json` | names | 15/1 | 208 |
| `program/native/brain-defaults.bin` | native |  | 5276 |
| `program/palettes/10016.json` | palettes | PALT/10016 | 206 |
| `program/palettes/10256.json` | palettes | PALT/10256 | 2966 |
| `program/state names/1000.json` | state names | STBL/1000 | 2984 |
| `program/state names/2000.json` | state names | STBL/2000 | 558 |
| `program/state names/3000.json` | state names | STBL/3000 | 1455 |
| `program/state names/4000.json` | state names | STBL/4000 | 263 |
| `program/strings.json` | strings | 6/7, 6/63, 6/64, 6/65, 6/66, 6/67, 6/68, 6/69, 6/70, 6/71, 6/72, 6/88, 6/89, 6/90, 6/91, 6/92, 6/93, 6/94, 6/95, 6/344, 6/345, 6/438, 6/439, 6/440, 6/441, 6/442, 6/443, 6/444, 6/445, 6/447, 6/451, 6/488, 6/489, 6/491, 6/492, 6/493, 6/494, 6/564, 6/565, 6/566, 6/567, 6/568, 6/569, 6/570, 6/576, 6/577, 6/578, 6/579, 6/582, 6/583, 6/588, 6/589 | 21929 |
| `loader/icons/1.ico` (same bytes as `program/icons/1.ico`) | icons | 3/1, 14/1 | 766 |
| `loader/strings.json` | strings | 6/1, 6/7 | 335 |
| `startup/retail/dialogs/2001 Welcome to Oddballz.json` | dialogs | 5/2001 | 2315 |
| `startup/retail/dialogs/2002 Oddballz Characters.json` | dialogs | 5/2002 | 1177 |
| `startup/retail/dialogs/2003 Oddballz Toys.json` | dialogs | 5/2003 | 3185 |
| `startup/retail/dialogs/2004 Catz and Dogz.json` | dialogs | 5/2004 | 2224 |
| `startup/retail/dialogs/2005 How To Order.json` | dialogs | 5/2005 | 1373 |
| `startup/retail/ne/headers.bin` | ne |  | 512 |
| `startup/retail/ne/segment-1.bin` | ne |  | 6144 |
| `startup/retail/ne/segment-2.bin` | ne |  | 3072 |
| `startup/retail/strings.json` | strings | 6/63 | 147 |
| `startup/starter/dialogs/2001 Welcome to Oddballz.json` | dialogs | 5/2001 | 2313 |
| `startup/starter/dialogs/2002 Oddballz Characters.json` | dialogs | 5/2002 | 1361 |
| `startup/starter/dialogs/2003 Order Now.json` | dialogs | 5/2003 | 1370 |
| `startup/starter/dialogs/3001 Oddballz Toys.json` | dialogs | 5/3001 | 3368 |
| `startup/starter/dialogs/3003 Catz and Dogz.json` | dialogs | 5/3003 | 2226 |
| `startup/starter/ne/headers.bin` | ne |  | 512 |
| `startup/starter/ne/segment-1.bin` (same bytes as `startup/retail/ne/segment-1.bin`) | ne |  | 6144 |
| `startup/starter/ne/segment-2.bin` (same bytes as `startup/retail/ne/segment-2.bin`) | ne |  | 3072 |
| `startup/starter/strings.json` | strings | 6/63, 6/188 | 183 |
| `common/base/animations/GRUB.bhd` | animations | BHD/GRUB | 4986 |
| `common/base/animations/GRUB0.bdt` | animations | BDT/GRUB0 | 15939 |
| `common/base/animations/GRUB1.bdt` | animations | BDT/GRUB1 | 5727 |
| `common/base/animations/GRUB2.bdt` | animations | BDT/GRUB2 | 7339 |
| `common/base/animations/GRUB3.bdt` | animations | BDT/GRUB3 | 2943 |
| `common/base/animations/GRUB4.bdt` | animations | BDT/GRUB4 | 2807 |
| `common/base/animations/GRUB5.bdt` | animations | BDT/GRUB5 | 79 |
| `common/base/animations/ODD.bhd` | animations | BHD/ODD | 48462 |
| `common/base/animations/ODD0.bdt` | animations | BDT/ODD0 | 41291 |
| `common/base/animations/ODD1.bdt` | animations | BDT/ODD1 | 10451 |
| `common/base/animations/ODD10.bdt` | animations | BDT/ODD10 | 6983 |
| `common/base/animations/ODD11.bdt` | animations | BDT/ODD11 | 9447 |
| `common/base/animations/ODD12.bdt` | animations | BDT/ODD12 | 9451 |
| `common/base/animations/ODD13.bdt` | animations | BDT/ODD13 | 7087 |
| `common/base/animations/ODD14.bdt` | animations | BDT/ODD14 | 6043 |
| `common/base/animations/ODD15.bdt` | animations | BDT/ODD15 | 12927 |
| `common/base/animations/ODD159.bdt` | animations | BDT/ODD159 | 14989 |
| `common/base/animations/ODD16.bdt` | animations | BDT/ODD16 | 6879 |
| `common/base/animations/ODD17.bdt` | animations | BDT/ODD17 | 17217 |
| `common/base/animations/ODD18.bdt` | animations | BDT/ODD18 | 14097 |
| `common/base/animations/ODD19.bdt` | animations | BDT/ODD19 | 9427 |
| `common/base/animations/ODD20.bdt` | animations | BDT/ODD20 | 8857 |
| `common/base/animations/ODD21.bdt` | animations | BDT/ODD21 | 3905 |
| `common/base/animations/ODD22.bdt` | animations | BDT/ODD22 | 5593 |
| `common/base/animations/ODD23.bdt` | animations | BDT/ODD23 | 2229 |
| `common/base/animations/ODD24.bdt` | animations | BDT/ODD24 | 2229 |
| `common/base/animations/ODD25.bdt` | animations | BDT/ODD25 | 6855 |
| `common/base/animations/ODD252.bdt` | animations | BDT/ODD252 | 11155 |
| `common/base/animations/ODD26.bdt` | animations | BDT/ODD26 | 3037 |
| `common/base/animations/ODD27.bdt` | animations | BDT/ODD27 | 1349 |
| `common/base/animations/ODD28.bdt` | animations | BDT/ODD28 | 12859 |
| `common/base/animations/ODD280.bdt` | animations | BDT/ODD280 | 5617 |
| `common/base/animations/ODD283.bdt` | animations | BDT/ODD283 | 15703 |
| `common/base/animations/ODD29.bdt` | animations | BDT/ODD29 | 9451 |
| `common/base/animations/ODD291.bdt` | animations | BDT/ODD291 | 14281 |
| `common/base/animations/ODD3.bdt` | animations | BDT/ODD3 | 7891 |
| `common/base/animations/ODD30.bdt` | animations | BDT/ODD30 | 5191 |
| `common/base/animations/ODD31.bdt` | animations | BDT/ODD31 | 4339 |
| `common/base/animations/ODD310.bdt` | animations | BDT/ODD310 | 8021 |
| `common/base/animations/ODD317.bdt` | animations | BDT/ODD317 | 7457 |
| `common/base/animations/ODD32.bdt` | animations | BDT/ODD32 | 12859 |
| `common/base/animations/ODD320.bdt` | animations | BDT/ODD320 | 17545 |
| `common/base/animations/ODD327.bdt` | animations | BDT/ODD327 | 3543 |
| `common/base/animations/ODD329.bdt` | animations | BDT/ODD329 | 13891 |
| `common/base/animations/ODD33.bdt` | animations | BDT/ODD33 | 5095 |
| `common/base/animations/ODD34.bdt` | animations | BDT/ODD34 | 8133 |
| `common/base/animations/ODD35.bdt` | animations | BDT/ODD35 | 8021 |
| `common/base/animations/ODD36.bdt` | animations | BDT/ODD36 | 5513 |
| `common/base/animations/ODD37.bdt` | animations | BDT/ODD37 | 9209 |
| `common/base/animations/ODD38.bdt` | animations | BDT/ODD38 | 7603 |
| `common/base/animations/ODD39.bdt` | animations | BDT/ODD39 | 4677 |
| `common/base/animations/ODD4.bdt` | animations | BDT/ODD4 | 10375 |
| `common/base/animations/ODD41.bdt` | animations | BDT/ODD41 | 9137 |
| `common/base/animations/ODD44.bdt` | animations | BDT/ODD44 | 6469 |
| `common/base/animations/ODD45.bdt` | animations | BDT/ODD45 | 9451 |
| `common/base/animations/ODD46.bdt` | animations | BDT/ODD46 | 21815 |
| `common/base/animations/ODD47.bdt` | animations | BDT/ODD47 | 15545 |
| `common/base/animations/ODD48.bdt` | animations | BDT/ODD48 | 22231 |
| `common/base/animations/ODD49.bdt` | animations | BDT/ODD49 | 7891 |
| `common/base/animations/ODD5.bdt` | animations | BDT/ODD5 | 12773 |
| `common/base/animations/ODD50.bdt` | animations | BDT/ODD50 | 11797 |
| `common/base/animations/ODD51.bdt` | animations | BDT/ODD51 | 4765 |
| `common/base/animations/ODD52.bdt` | animations | BDT/ODD52 | 4765 |
| `common/base/animations/ODD53.bdt` | animations | BDT/ODD53 | 3061 |
| `common/base/animations/ODD54.bdt` | animations | BDT/ODD54 | 3061 |
| `common/base/animations/ODD55.bdt` | animations | BDT/ODD55 | 4765 |
| `common/base/animations/ODD56.bdt` | animations | BDT/ODD56 | 9451 |
| `common/base/animations/ODD57.bdt` | animations | BDT/ODD57 | 6469 |
| `common/base/animations/ODD58.bdt` | animations | BDT/ODD58 | 2209 |
| `common/base/animations/ODD59.bdt` | animations | BDT/ODD59 | 2209 |
| `common/base/animations/ODD6.bdt` | animations | BDT/ODD6 | 24987 |
| `common/base/animations/ODD60.bdt` | animations | BDT/ODD60 | 9077 |
| `common/base/animations/ODD61.bdt` | animations | BDT/ODD61 | 16381 |
| `common/base/animations/ODD62.bdt` | animations | BDT/ODD62 | 9361 |
| `common/base/animations/ODD63.bdt` | animations | BDT/ODD63 | 5761 |
| `common/base/animations/ODD64.bdt` | animations | BDT/ODD64 | 14137 |
| `common/base/animations/ODD65.bdt` | animations | BDT/ODD65 | 22657 |
| `common/base/animations/ODD66.bdt` | animations | BDT/ODD66 | 8857 |
| `common/base/animations/ODD69.bdt` | animations | BDT/ODD69 | 11927 |
| `common/base/animations/ODD7.bdt` | animations | BDT/ODD7 | 13037 |
| `common/base/animations/ODD71.bdt` | animations | BDT/ODD71 | 21379 |
| `common/base/animations/ODD72.bdt` | animations | BDT/ODD72 | 7185 |
| `common/base/animations/ODD73.bdt` | animations | BDT/ODD73 | 4909 |
| `common/base/animations/ODD74.bdt` | animations | BDT/ODD74 | 2209 |
| `common/base/animations/ODD75.bdt` | animations | BDT/ODD75 | 8961 |
| `common/base/animations/ODD76.bdt` | animations | BDT/ODD76 | 35201 |
| `common/base/animations/ODD77.bdt` | animations | BDT/ODD77 | 23653 |
| `common/base/animations/ODD78.bdt` | animations | BDT/ODD78 | 4765 |
| `common/base/animations/ODD79.bdt` | animations | BDT/ODD79 | 8173 |
| `common/base/animations/ODD8.bdt` | animations | BDT/ODD8 | 18517 |
| `common/base/animations/ODD80.bdt` | animations | BDT/ODD80 | 7321 |
| `common/base/animations/ODD81.bdt` | animations | BDT/ODD81 | 6879 |
| `common/base/animations/ODD82.bdt` | animations | BDT/ODD82 | 8149 |
| `common/base/animations/ODD83.bdt` | animations | BDT/ODD83 | 10729 |
| `common/base/animations/ODD84.bdt` | animations | BDT/ODD84 | 10713 |
| `common/base/animations/ODD85.bdt` | animations | BDT/ODD85 | 13285 |
| `common/base/animations/ODD86.bdt` | animations | BDT/ODD86 | 13269 |
| `common/base/animations/ODD87.bdt` | animations | BDT/ODD87 | 5095 |
| `common/base/animations/ODD88.bdt` | animations | BDT/ODD88 | 8599 |
| `common/base/animations/ODD89.bdt` | animations | BDT/ODD89 | 9025 |
| `common/base/animations/ODD9.bdt` | animations | BDT/ODD9 | 11541 |
| `common/base/animations/ODD90.bdt` | animations | BDT/ODD90 | 9009 |
| `common/base/animations/ODD91.bdt` | animations | BDT/ODD91 | 4765 |
| `common/base/animations/ODD92.bdt` | animations | BDT/ODD92 | 9861 |
| `common/base/animations/ODD93.bdt` | animations | BDT/ODD93 | 9861 |
| `common/base/animations/ODD94.bdt` | animations | BDT/ODD94 | 3905 |
| `common/base/animations/ODD95.bdt` | animations | BDT/ODD95 | 5617 |
| `common/base/animations/ODD96.bdt` | animations | BDT/ODD96 | 10287 |
| `common/base/animations/ODD97.bdt` | animations | BDT/ODD97 | 17345 |
| `common/base/animations/ODD98.bdt` | animations | BDT/ODD98 | 12289 |
| `common/base/bitmaps/ANT4.jxl` | bitmaps | BMP/ANT4 | 983 |
| `common/base/bitmaps/ANT6.jxl` | bitmaps | BMP/ANT6 | 1694 |
| `common/base/bitmaps/ANT7.jxl` | bitmaps | BMP/ANT7 | 1467 |
| `common/base/bitmaps/BLUPURP.jxl` | bitmaps | BMP/BLUPURP | 1667 |
| `common/base/bitmaps/ELFANT10.jxl` | bitmaps | BMP/ELFANT10 | 1467 |
| `common/base/bitmaps/HAIR10.jxl` | bitmaps | BMP/HAIR10 | 3989 |
| `common/base/bitmaps/LEOPARD.jxl` | bitmaps | BMP/LEOPARD | 3765 |
| `common/base/bitmaps/PLUSH.jxl` | bitmaps | BMP/PLUSH | 2783 |
| `common/base/bitmaps/POLKA12.jxl` | bitmaps | BMP/POLKA12 | 1689 |
| `common/base/bitmaps/POLKA15.jxl` | bitmaps | BMP/POLKA15 | 1424 |
| `common/base/bitmaps/PURP.jxl` | bitmaps | BMP/PURP | 988 |
| `common/base/bitmaps/SUEDE10.jxl` | bitmaps | BMP/SUEDE10 | 2571 |
| `common/base/bitmaps/TERRY_CL.jxl` | bitmaps | BMP/TERRY_CL | 4568 |
| `common/base/filmstrips/FUNL.json` | filmstrips | FLH/FUNL | 206 |
| `common/base/filmstrips/FUNL.jxl` | filmstrips | FLM/FUNL | 607 |
| `common/base/filmstrips/MOLE.json` | filmstrips | FLH/MOLE | 3555 |
| `common/base/filmstrips/MOLE.jxl` | filmstrips | FLM/MOLE | 15079 |
| `common/base/filmstrips/PLAY.json` | filmstrips | FLH/PLAY | 315 |
| `common/base/filmstrips/PLAY.jxl` | filmstrips | FLM/PLAY | 7629 |
| `common/base/filmstrips/QURK.json` | filmstrips | FLH/QURK | 925 |
| `common/base/filmstrips/QURK.jxl` | filmstrips | FLM/QURK | 464 |
| `common/base/filmstrips/RBUL.json` | filmstrips | FLH/RBUL | 1241 |
| `common/base/filmstrips/RBUL.jxl` | filmstrips | FLM/RBUL | 1165 |
| `common/base/filmstrips/RGUN.json` | filmstrips | FLH/RGUN | 1877 |
| `common/base/filmstrips/RGUN.jxl` | filmstrips | FLM/RGUN | 9835 |
| `common/base/filmstrips/SHLF.json` | filmstrips | FLH/SHLF | 9530 |
| `common/base/filmstrips/SHLF.jxl` | filmstrips | FLM/SHLF | 101998 |
| `common/base/filmstrips/VIEW.json` | filmstrips | FLH/VIEW | 1391 |
| `common/base/filmstrips/VIEW.jxl` | filmstrips | FLM/VIEW | 1035 |
| `common/base/lnz/AE.lnz` | lnz | LNZ/AE | 29940 |
| `common/base/lnz/AN.lnz` | lnz | LNZ/AN | 27939 |
| `common/base/lnz/DI.lnz` | lnz | LNZ/DI | 27246 |
| `common/base/lnz/EYE.lnz` | lnz | LNZ/EYE | 5266 |
| `common/base/lnz/GRUB1.lnz` | lnz | LNZ/GRUB1 | 5384 |
| `common/base/lnz/GRUB2.lnz` | lnz | LNZ/GRUB2 | 5339 |
| `common/base/lnz/GRUB3.lnz` | lnz | LNZ/GRUB3 | 5795 |
| `common/base/lnz/HK.lnz` | lnz | LNZ/HK | 22135 |
| `common/base/lnz/JE.lnz` | lnz | LNZ/JE | 21407 |
| `common/base/lnz/LP.lnz` | lnz | LNZ/LP | 30005 |
| `common/base/lnz/MASTER.lnz` | lnz | LNZ/MASTER | 2564 |
| `common/base/lnz/QP.lnz` | lnz | LNZ/QP | 25058 |
| `common/base/lnz/WA.lnz` | lnz | LNZ/WA | 27574 |
| `common/base/names/1.json` | names | 15/1 | 6403 |
| `common/base/ne/headers.bin` | ne |  | 3584 |
| `common/base/ne/segment-1.bin` (same bytes as `startup/retail/ne/segment-1.bin`) | ne |  | 6144 |
| `common/base/ne/segment-2.bin` | ne |  | 3584 |
| `common/base/scripts/GRUB.json` | scripts | SCP/GRUB | 9132 |
| `common/base/strings.json` | strings | 6/63, 6/64 | 315 |
| `common/base/text/AE.inf` | text | INF/AE | 546 |
| `common/base/text/AE.tag` | text | TAG/AE | 14 |
| `common/base/text/AN.inf` | text | INF/AN | 618 |
| `common/base/text/AN.tag` | text | TAG/AN | 11 |
| `common/base/text/DI.inf` | text | INF/DI | 613 |
| `common/base/text/DI.tag` | text | TAG/DI | 14 |
| `common/base/text/EY_SND.txt` | text | TXT/EY_SND | 2938 |
| `common/base/text/GR_SND.txt` | text | TXT/GR_SND | 3012 |
| `common/base/text/GR_SNDNR.txt` | text | TXT/GR_SNDNR | 3013 |
| `common/base/text/GRUBSND.txt` | text | TXT/GRUBSND | 3491 |
| `common/base/text/HK.inf` | text | INF/HK | 569 |
| `common/base/text/HK.tag` | text | TAG/HK | 13 |
| `common/base/text/HOW2CLCT.def` | text | DEF/HOW2CLCT | 177 |
| `common/base/text/HOW2CLCT.inf` | text | INF/HOW2CLCT | 297 |
| `common/base/text/JE.inf` | text | INF/JE | 141 |
| `common/base/text/JE.tag` | text | TAG/JE | 13 |
| `common/base/text/LP.inf` | text | INF/LP | 727 |
| `common/base/text/LP.tag` | text | TAG/LP | 12 |
| `common/base/text/ODDBALLZ.def` | text | DEF/ODDBALLZ | 132 |
| `common/base/text/ODDBALLZ.inf` | text | INF/ODDBALLZ | 397 |
| `common/base/text/ODDSND.txt` | text | TXT/ODDSND | 4351 |
| `common/base/text/PAL.out` | text | OUT/PAL | 4417 |
| `common/base/text/QP.inf` | text | INF/QP | 481 |
| `common/base/text/QP.tag` | text | TAG/QP | 16 |
| `common/base/text/WA.inf` | text | INF/WA | 585 |
| `common/base/text/WA.tag` | text | TAG/WA | 13 |
| `common/retail/animations/LOLP.bhd` | animations | BHD/LOLP | 3954 |
| `common/retail/animations/LOLP0.bdt` | animations | BDT/LOLP0 | 2365 |
| `common/retail/animations/LOLP1.bdt` (same bytes as `common/base/animations/GRUB5.bdt`) | animations | BDT/LOLP1 | 79 |
| `common/retail/animations/ODD100.bdt` | animations | BDT/ODD100 | 9627 |
| `common/retail/animations/ODD101.bdt` | animations | BDT/ODD101 | 11363 |
| `common/retail/animations/ODD102.bdt` | animations | BDT/ODD102 | 4853 |
| `common/retail/animations/ODD103.bdt` | animations | BDT/ODD103 | 15703 |
| `common/retail/animations/ODD104.bdt` | animations | BDT/ODD104 | 6155 |
| `common/retail/animations/ODD105.bdt` | animations | BDT/ODD105 | 9627 |
| `common/retail/animations/ODD106.bdt` | animations | BDT/ODD106 | 3117 |
| `common/retail/animations/ODD107.bdt` | animations | BDT/ODD107 | 7457 |
| `common/retail/animations/ODD108.bdt` | animations | BDT/ODD108 | 33823 |
| `common/retail/animations/ODD109.bdt` | animations | BDT/ODD109 | 25777 |
| `common/retail/animations/ODD110.bdt` | animations | BDT/ODD110 | 22589 |
| `common/retail/animations/ODD111.bdt` | animations | BDT/ODD111 | 36467 |
| `common/retail/animations/ODD112.bdt` | animations | BDT/ODD112 | 20693 |
| `common/retail/animations/ODD113.bdt` | animations | BDT/ODD113 | 23905 |
| `common/retail/animations/ODD114.bdt` | animations | BDT/ODD114 | 20641 |
| `common/retail/animations/ODD115.bdt` | animations | BDT/ODD115 | 38535 |
| `common/retail/animations/ODD116.bdt` | animations | BDT/ODD116 | 23069 |
| `common/retail/animations/ODD117.bdt` | animations | BDT/ODD117 | 36027 |
| `common/retail/animations/ODD118.bdt` | animations | BDT/ODD118 | 21235 |
| `common/retail/animations/ODD119.bdt` | animations | BDT/ODD119 | 30593 |
| `common/retail/animations/ODD120.bdt` | animations | BDT/ODD120 | 32455 |
| `common/retail/animations/ODD121.bdt` | animations | BDT/ODD121 | 30325 |
| `common/retail/animations/ODD122.bdt` | animations | BDT/ODD122 | 36571 |
| `common/retail/animations/ODD123.bdt` | animations | BDT/ODD123 | 23935 |
| `common/retail/animations/ODD124.bdt` | animations | BDT/ODD124 | 23935 |
| `common/retail/animations/ODD125.bdt` | animations | BDT/ODD125 | 13485 |
| `common/retail/animations/ODD126.bdt` | animations | BDT/ODD126 | 7951 |
| `common/retail/animations/ODD127.bdt` | animations | BDT/ODD127 | 22651 |
| `common/retail/animations/ODD128.bdt` | animations | BDT/ODD128 | 23905 |
| `common/retail/animations/ODD129.bdt` | animations | BDT/ODD129 | 11155 |
| `common/retail/animations/ODD130.bdt` | animations | BDT/ODD130 | 48217 |
| `common/retail/animations/ODD131.bdt` | animations | BDT/ODD131 | 14989 |
| `common/retail/animations/ODD132.bdt` | animations | BDT/ODD132 | 8953 |
| `common/retail/animations/ODD133.bdt` | animations | BDT/ODD133 | 36227 |
| `common/retail/animations/ODD134.bdt` | animations | BDT/ODD134 | 7321 |
| `common/retail/animations/ODD135.bdt` | animations | BDT/ODD135 | 14781 |
| `common/retail/animations/ODD136.bdt` | animations | BDT/ODD136 | 13081 |
| `common/retail/animations/ODD137.bdt` | animations | BDT/ODD137 | 13081 |
| `common/retail/animations/ODD138.bdt` | animations | BDT/ODD138 | 21397 |
| `common/retail/animations/ODD139.bdt` | animations | BDT/ODD139 | 27815 |
| `common/retail/animations/ODD140.bdt` | animations | BDT/ODD140 | 8173 |
| `common/retail/animations/ODD141.bdt` | animations | BDT/ODD141 | 19307 |
| `common/retail/animations/ODD142.bdt` | animations | BDT/ODD142 | 17971 |
| `common/retail/animations/ODD143.bdt` | animations | BDT/ODD143 | 15703 |
| `common/retail/animations/ODD144.bdt` | animations | BDT/ODD144 | 33101 |
| `common/retail/animations/ODD145.bdt` | animations | BDT/ODD145 | 14137 |
| `common/retail/animations/ODD146.bdt` | animations | BDT/ODD146 | 32005 |
| `common/retail/animations/ODD147.bdt` | animations | BDT/ODD147 | 31847 |
| `common/retail/animations/ODD148.bdt` | animations | BDT/ODD148 | 13037 |
| `common/retail/animations/ODD149.bdt` | animations | BDT/ODD149 | 13221 |
| `common/retail/animations/ODD150.bdt` | animations | BDT/ODD150 | 6767 |
| `common/retail/animations/ODD151.bdt` | animations | BDT/ODD151 | 24741 |
| `common/retail/animations/ODD152.bdt` | animations | BDT/ODD152 | 16793 |
| `common/retail/animations/ODD153.bdt` | animations | BDT/ODD153 | 8157 |
| `common/retail/animations/ODD154.bdt` | animations | BDT/ODD154 | 15545 |
| `common/retail/animations/ODD155.bdt` | animations | BDT/ODD155 | 9041 |
| `common/retail/animations/ODD156.bdt` | animations | BDT/ODD156 | 9025 |
| `common/retail/animations/ODD157.bdt` | animations | BDT/ODD157 | 11155 |
| `common/retail/animations/ODD158.bdt` | animations | BDT/ODD158 | 14989 |
| `common/retail/animations/ODD160.bdt` | animations | BDT/ODD160 | 4765 |
| `common/retail/animations/ODD161.bdt` | animations | BDT/ODD161 | 8599 |
| `common/retail/animations/ODD162.bdt` | animations | BDT/ODD162 | 31997 |
| `common/retail/animations/ODD163.bdt` | animations | BDT/ODD163 | 13285 |
| `common/retail/animations/ODD164.bdt` | animations | BDT/ODD164 | 9877 |
| `common/retail/animations/ODD165.bdt` | animations | BDT/ODD165 | 11365 |
| `common/retail/animations/ODD166.bdt` | animations | BDT/ODD166 | 12619 |
| `common/retail/animations/ODD167.bdt` | animations | BDT/ODD167 | 15127 |
| `common/retail/animations/ODD168.bdt` | animations | BDT/ODD168 | 14741 |
| `common/retail/animations/ODD169.bdt` | animations | BDT/ODD169 | 21343 |
| `common/retail/animations/ODD170.bdt` | animations | BDT/ODD170 | 14827 |
| `common/retail/animations/ODD171.bdt` | animations | BDT/ODD171 | 28219 |
| `common/retail/animations/ODD172.bdt` | animations | BDT/ODD172 | 7603 |
| `common/retail/animations/ODD173.bdt` | animations | BDT/ODD173 | 14709 |
| `common/retail/animations/ODD174.bdt` | animations | BDT/ODD174 | 10729 |
| `common/retail/animations/ODD175.bdt` | animations | BDT/ODD175 | 12201 |
| `common/retail/animations/ODD176.bdt` | animations | BDT/ODD176 | 7321 |
| `common/retail/animations/ODD177.bdt` | animations | BDT/ODD177 | 17439 |
| `common/retail/animations/ODD178.bdt` | animations | BDT/ODD178 | 18051 |
| `common/retail/animations/ODD179.bdt` | animations | BDT/ODD179 | 7249 |
| `common/retail/animations/ODD180.bdt` | animations | BDT/ODD180 | 14563 |
| `common/retail/animations/ODD181.bdt` | animations | BDT/ODD181 | 17119 |
| `common/retail/animations/ODD182.bdt` | animations | BDT/ODD182 | 25843 |
| `common/retail/animations/ODD183.bdt` | animations | BDT/ODD183 | 10913 |
| `common/retail/animations/ODD184.bdt` | animations | BDT/ODD184 | 21097 |
| `common/retail/animations/ODD185.bdt` | animations | BDT/ODD185 | 16381 |
| `common/retail/animations/ODD186.bdt` | animations | BDT/ODD186 | 29913 |
| `common/retail/animations/ODD187.bdt` | animations | BDT/ODD187 | 9149 |
| `common/retail/animations/ODD188.bdt` | animations | BDT/ODD188 | 18397 |
| `common/retail/animations/ODD189.bdt` | animations | BDT/ODD189 | 16669 |
| `common/retail/animations/ODD190.bdt` | animations | BDT/ODD190 | 14563 |
| `common/retail/animations/ODD191.bdt` | animations | BDT/ODD191 | 9193 |
| `common/retail/animations/ODD192.bdt` | animations | BDT/ODD192 | 25763 |
| `common/retail/animations/ODD193.bdt` | animations | BDT/ODD193 | 18799 |
| `common/retail/animations/ODD194.bdt` | animations | BDT/ODD194 | 25577 |
| `common/retail/animations/ODD195.bdt` | animations | BDT/ODD195 | 28621 |
| `common/retail/animations/ODD196.bdt` | animations | BDT/ODD196 | 12859 |
| `common/retail/animations/ODD197.bdt` | animations | BDT/ODD197 | 15841 |
| `common/retail/animations/ODD198.bdt` | animations | BDT/ODD198 | 11581 |
| `common/retail/animations/ODD199.bdt` | animations | BDT/ODD199 | 13711 |
| `common/retail/animations/ODD2.bdt` | animations | BDT/ODD2 | 25233 |
| `common/retail/animations/ODD200.bdt` | animations | BDT/ODD200 | 25577 |
| `common/retail/animations/ODD201.bdt` | animations | BDT/ODD201 | 26475 |
| `common/retail/animations/ODD202.bdt` | animations | BDT/ODD202 | 14291 |
| `common/retail/animations/ODD203.bdt` | animations | BDT/ODD203 | 17119 |
| `common/retail/animations/ODD204.bdt` | animations | BDT/ODD204 | 21805 |
| `common/retail/animations/ODD205.bdt` | animations | BDT/ODD205 | 13455 |
| `common/retail/animations/ODD206.bdt` | animations | BDT/ODD206 | 9193 |
| `common/retail/animations/ODD207.bdt` | animations | BDT/ODD207 | 8021 |
| `common/retail/animations/ODD208.bdt` | animations | BDT/ODD208 | 7457 |
| `common/retail/animations/ODD209.bdt` | animations | BDT/ODD209 | 5191 |
| `common/retail/animations/ODD210.bdt` | animations | BDT/ODD210 | 16957 |
| `common/retail/animations/ODD211.bdt` | animations | BDT/ODD211 | 9149 |
| `common/retail/animations/ODD212.bdt` | animations | BDT/ODD212 | 13037 |
| `common/retail/animations/ODD213.bdt` | animations | BDT/ODD213 | 25159 |
| `common/retail/animations/ODD214.bdt` | animations | BDT/ODD214 | 16115 |
| `common/retail/animations/ODD215.bdt` | animations | BDT/ODD215 | 16115 |
| `common/retail/animations/ODD216.bdt` | animations | BDT/ODD216 | 13037 |
| `common/retail/animations/ODD217.bdt` | animations | BDT/ODD217 | 27249 |
| `common/retail/animations/ODD218.bdt` | animations | BDT/ODD218 | 1333 |
| `common/retail/animations/ODD219.bdt` | animations | BDT/ODD219 | 18053 |
| `common/retail/animations/ODD220.bdt` | animations | BDT/ODD220 | 32003 |
| `common/retail/animations/ODD221.bdt` | animations | BDT/ODD221 | 17217 |
| `common/retail/animations/ODD222.bdt` | animations | BDT/ODD222 | 17217 |
| `common/retail/animations/ODD223.bdt` | animations | BDT/ODD223 | 9025 |
| `common/retail/animations/ODD224.bdt` | animations | BDT/ODD224 | 9025 |
| `common/retail/animations/ODD225.bdt` | animations | BDT/ODD225 | 12071 |
| `common/retail/animations/ODD226.bdt` | animations | BDT/ODD226 | 5617 |
| `common/retail/animations/ODD227.bdt` | animations | BDT/ODD227 | 4339 |
| `common/retail/animations/ODD228.bdt` | animations | BDT/ODD228 | 24877 |
| `common/retail/animations/ODD229.bdt` | animations | BDT/ODD229 | 18741 |
| `common/retail/animations/ODD230.bdt` | animations | BDT/ODD230 | 7023 |
| `common/retail/animations/ODD231.bdt` | animations | BDT/ODD231 | 12071 |
| `common/retail/animations/ODD232.bdt` | animations | BDT/ODD232 | 18071 |
| `common/retail/animations/ODD233.bdt` | animations | BDT/ODD233 | 11365 |
| `common/retail/animations/ODD234.bdt` | animations | BDT/ODD234 | 17217 |
| `common/retail/animations/ODD235.bdt` | animations | BDT/ODD235 | 9693 |
| `common/retail/animations/ODD236.bdt` | animations | BDT/ODD236 | 13873 |
| `common/retail/animations/ODD237.bdt` | animations | BDT/ODD237 | 18889 |
| `common/retail/animations/ODD238.bdt` | animations | BDT/ODD238 | 23069 |
| `common/retail/animations/ODD239.bdt` | animations | BDT/ODD239 | 6349 |
| `common/retail/animations/ODD240.bdt` | animations | BDT/ODD240 | 6349 |
| `common/retail/animations/ODD241.bdt` | animations | BDT/ODD241 | 21645 |
| `common/retail/animations/ODD242.bdt` | animations | BDT/ODD242 | 35123 |
| `common/retail/animations/ODD243.bdt` | animations | BDT/ODD243 | 27899 |
| `common/retail/animations/ODD244.bdt` | animations | BDT/ODD244 | 29867 |
| `common/retail/animations/ODD245.bdt` | animations | BDT/ODD245 | 22657 |
| `common/retail/animations/ODD246.bdt` | animations | BDT/ODD246 | 20101 |
| `common/retail/animations/ODD247.bdt` | animations | BDT/ODD247 | 18137 |
| `common/retail/animations/ODD248.bdt` | animations | BDT/ODD248 | 11517 |
| `common/retail/animations/ODD249.bdt` | animations | BDT/ODD249 | 4677 |
| `common/retail/animations/ODD250.bdt` | animations | BDT/ODD250 | 25577 |
| `common/retail/animations/ODD251.bdt` | animations | BDT/ODD251 | 5513 |
| `common/retail/animations/ODD253.bdt` | animations | BDT/ODD253 | 6879 |
| `common/retail/animations/ODD254.bdt` | animations | BDT/ODD254 | 14709 |
| `common/retail/animations/ODD255.bdt` | animations | BDT/ODD255 | 10061 |
| `common/retail/animations/ODD256.bdt` | animations | BDT/ODD256 | 3985 |
| `common/retail/animations/ODD257.bdt` | animations | BDT/ODD257 | 6895 |
| `common/retail/animations/ODD258.bdt` | animations | BDT/ODD258 | 8993 |
| `common/retail/animations/ODD259.bdt` | animations | BDT/ODD259 | 6043 |
| `common/retail/animations/ODD260.bdt` | animations | BDT/ODD260 | 6895 |
| `common/retail/animations/ODD261.bdt` | animations | BDT/ODD261 | 6469 |
| `common/retail/animations/ODD262.bdt` | animations | BDT/ODD262 | 14563 |
| `common/retail/animations/ODD263.bdt` | animations | BDT/ODD263 | 18917 |
| `common/retail/animations/ODD264.bdt` | animations | BDT/ODD264 | 9193 |
| `common/retail/animations/ODD265.bdt` | animations | BDT/ODD265 | 4765 |
| `common/retail/animations/ODD266.bdt` | animations | BDT/ODD266 | 30387 |
| `common/retail/animations/ODD267.bdt` | animations | BDT/ODD267 | 8439 |
| `common/retail/animations/ODD268.bdt` | animations | BDT/ODD268 | 27249 |
| `common/retail/animations/ODD269.bdt` | animations | BDT/ODD269 | 4677 |
| `common/retail/animations/ODD270.bdt` | animations | BDT/ODD270 | 4677 |
| `common/retail/animations/ODD271.bdt` | animations | BDT/ODD271 | 5095 |
| `common/retail/animations/ODD272.bdt` | animations | BDT/ODD272 | 4677 |
| `common/retail/animations/ODD273.bdt` | animations | BDT/ODD273 | 14315 |
| `common/retail/animations/ODD274.bdt` | animations | BDT/ODD274 | 23655 |
| `common/retail/animations/ODD275.bdt` | animations | BDT/ODD275 | 4677 |
| `common/retail/animations/ODD276.bdt` | animations | BDT/ODD276 | 25577 |
| `common/retail/animations/ODD277.bdt` | animations | BDT/ODD277 | 15841 |
| `common/retail/animations/ODD278.bdt` | animations | BDT/ODD278 | 15841 |
| `common/retail/animations/ODD279.bdt` | animations | BDT/ODD279 | 9025 |
| `common/retail/animations/ODD281.bdt` | animations | BDT/ODD281 | 17217 |
| `common/retail/animations/ODD282.bdt` | animations | BDT/ODD282 | 22037 |
| `common/retail/animations/ODD284.bdt` | animations | BDT/ODD284 | 32683 |
| `common/retail/animations/ODD285.bdt` | animations | BDT/ODD285 | 6895 |
| `common/retail/animations/ODD286.bdt` | animations | BDT/ODD286 | 6713 |
| `common/retail/animations/ODD287.bdt` | animations | BDT/ODD287 | 24533 |
| `common/retail/animations/ODD288.bdt` | animations | BDT/ODD288 | 33969 |
| `common/retail/animations/ODD289.bdt` | animations | BDT/ODD289 | 6767 |
| `common/retail/animations/ODD290.bdt` | animations | BDT/ODD290 | 15457 |
| `common/retail/animations/ODD292.bdt` | animations | BDT/ODD292 | 15963 |
| `common/retail/animations/ODD293.bdt` | animations | BDT/ODD293 | 17217 |
| `common/retail/animations/ODD294.bdt` | animations | BDT/ODD294 | 6767 |
| `common/retail/animations/ODD295.bdt` | animations | BDT/ODD295 | 8021 |
| `common/retail/animations/ODD296.bdt` | animations | BDT/ODD296 | 8857 |
| `common/retail/animations/ODD297.bdt` | animations | BDT/ODD297 | 5095 |
| `common/retail/animations/ODD298.bdt` | animations | BDT/ODD298 | 8173 |
| `common/retail/animations/ODD299.bdt` | animations | BDT/ODD299 | 15847 |
| `common/retail/animations/ODD300.bdt` | animations | BDT/ODD300 | 8245 |
| `common/retail/animations/ODD301.bdt` | animations | BDT/ODD301 | 3841 |
| `common/retail/animations/ODD302.bdt` | animations | BDT/ODD302 | 9451 |
| `common/retail/animations/ODD303.bdt` | animations | BDT/ODD303 | 2587 |
| `common/retail/animations/ODD304.bdt` | animations | BDT/ODD304 | 4259 |
| `common/retail/animations/ODD305.bdt` | animations | BDT/ODD305 | 13045 |
| `common/retail/animations/ODD306.bdt` | animations | BDT/ODD306 | 6253 |
| `common/retail/animations/ODD307.bdt` | animations | BDT/ODD307 | 22225 |
| `common/retail/animations/ODD308.bdt` | animations | BDT/ODD308 | 9697 |
| `common/retail/animations/ODD309.bdt` | animations | BDT/ODD309 | 16799 |
| `common/retail/animations/ODD311.bdt` | animations | BDT/ODD311 | 56509 |
| `common/retail/animations/ODD312.bdt` | animations | BDT/ODD312 | 19307 |
| `common/retail/animations/ODD313.bdt` | animations | BDT/ODD313 | 13455 |
| `common/retail/animations/ODD314.bdt` | animations | BDT/ODD314 | 5417 |
| `common/retail/animations/ODD315.bdt` | animations | BDT/ODD315 | 14291 |
| `common/retail/animations/ODD316.bdt` | animations | BDT/ODD316 | 8173 |
| `common/retail/animations/ODD318.bdt` | animations | BDT/ODD318 | 25281 |
| `common/retail/animations/ODD319.bdt` | animations | BDT/ODD319 | 15545 |
| `common/retail/animations/ODD321.bdt` | animations | BDT/ODD321 | 5513 |
| `common/retail/animations/ODD322.bdt` | animations | BDT/ODD322 | 26531 |
| `common/retail/animations/ODD323.bdt` | animations | BDT/ODD323 | 15963 |
| `common/retail/animations/ODD324.bdt` | animations | BDT/ODD324 | 15113 |
| `common/retail/animations/ODD325.bdt` | animations | BDT/ODD325 | 28921 |
| `common/retail/animations/ODD326.bdt` | animations | BDT/ODD326 | 4677 |
| `common/retail/animations/ODD328.bdt` | animations | BDT/ODD328 | 11657 |
| `common/retail/animations/ODD330.bdt` | animations | BDT/ODD330 | 12201 |
| `common/retail/animations/ODD331.bdt` | animations | BDT/ODD331 | 30593 |
| `common/retail/animations/ODD332.bdt` | animations | BDT/ODD332 | 19307 |
| `common/retail/animations/ODD333.bdt` | animations | BDT/ODD333 | 4749 |
| `common/retail/animations/ODD334.bdt` | animations | BDT/ODD334 | 6143 |
| `common/retail/animations/ODD335.bdt` | animations | BDT/ODD335 | 12929 |
| `common/retail/animations/ODD336.bdt` | animations | BDT/ODD336 | 18471 |
| `common/retail/animations/ODD337.bdt` | animations | BDT/ODD337 | 14709 |
| `common/retail/animations/ODD338.bdt` | animations | BDT/ODD338 | 4677 |
| `common/retail/animations/ODD339.bdt` (same bytes as `common/base/animations/GRUB5.bdt`) | animations | BDT/ODD339 | 79 |
| `common/retail/animations/ODD40.bdt` | animations | BDT/ODD40 | 11783 |
| `common/retail/animations/ODD42.bdt` | animations | BDT/ODD42 | 35429 |
| `common/retail/animations/ODD43.bdt` | animations | BDT/ODD43 | 17497 |
| `common/retail/animations/ODD67.bdt` | animations | BDT/ODD67 | 4677 |
| `common/retail/animations/ODD68.bdt` | animations | BDT/ODD68 | 22397 |
| `common/retail/animations/ODD70.bdt` | animations | BDT/ODD70 | 34081 |
| `common/retail/animations/ODD99.bdt` | animations | BDT/ODD99 | 8985 |
| `common/retail/animations/SNOW.bhd` | animations | BHD/SNOW | 3906 |
| `common/retail/animations/SNOW0.bdt` | animations | BDT/SNOW0 | 2795 |
| `common/retail/animations/SNOW1.bdt` (same bytes as `common/base/animations/GRUB5.bdt`) | animations | BDT/SNOW1 | 79 |
| `common/retail/bitmaps/COW2.jxl` | bitmaps | BMP/COW2 | 1405 |
| `common/retail/bitmaps/COW3.jxl` | bitmaps | BMP/COW3 | 1474 |
| `common/retail/bitmaps/DALMAT1.jxl` | bitmaps | BMP/DALMAT1 | 1175 |
| `common/retail/bitmaps/DALMAT2.jxl` | bitmaps | BMP/DALMAT2 | 192 |
| `common/retail/bitmaps/FEATHERS.jxl` | bitmaps | BMP/FEATHERS | 2226 |
| `common/retail/bitmaps/LEOPARD2.jxl` | bitmaps | BMP/LEOPARD2 | 3652 |
| `common/retail/bitmaps/SNAKE1.jxl` | bitmaps | BMP/SNAKE1 | 4558 |
| `common/retail/filmstrips/BALL.json` | filmstrips | FLH/BALL | 5770 |
| `common/retail/filmstrips/BALL.jxl` | filmstrips | FLM/BALL | 36133 |
| `common/retail/filmstrips/DROP.json` | filmstrips | FLH/DROP | 316 |
| `common/retail/filmstrips/DROP.jxl` | filmstrips | FLM/DROP | 159 |
| `common/retail/filmstrips/FIRE.json` | filmstrips | FLH/FIRE | 1259 |
| `common/retail/filmstrips/FIRE.jxl` | filmstrips | FLM/FIRE | 8934 |
| `common/retail/filmstrips/FOOD.json` | filmstrips | FLH/FOOD | 4093 |
| `common/retail/filmstrips/FOOD.jxl` | filmstrips | FLM/FOOD | 7999 |
| `common/retail/filmstrips/JACK.json` | filmstrips | FLH/JACK | 4646 |
| `common/retail/filmstrips/JACK.jxl` | filmstrips | FLM/JACK | 38792 |
| `common/retail/filmstrips/MAGN.json` | filmstrips | FLH/MAGN | 2325 |
| `common/retail/filmstrips/MAGN.jxl` | filmstrips | FLM/MAGN | 13572 |
| `common/retail/filmstrips/WIND.json` | filmstrips | FLH/WIND | 9728 |
| `common/retail/filmstrips/WIND.jxl` | filmstrips | FLM/WIND | 42165 |
| `common/retail/lnz/CHICKEN.lnz` | lnz | LNZ/CHICKEN | 19840 |
| `common/retail/lnz/LOLP.lnz` | lnz | LNZ/LOLP | 3308 |
| `common/retail/lnz/PIG.lnz` | lnz | LNZ/PIG | 18477 |
| `common/retail/lnz/SNOW.lnz` | lnz | LNZ/SNOW | 3480 |
| `common/retail/names/1.json` | names | 15/1 | 10102 |
| `common/retail/ne/headers.bin` | ne |  | 4608 |
| `common/retail/ne/segment-1.bin` (same bytes as `startup/retail/ne/segment-1.bin`) | ne |  | 6144 |
| `common/retail/ne/segment-2.bin` (same bytes as `common/base/ne/segment-2.bin`) | ne |  | 3584 |
| `common/retail/scripts/LOLP.json` | scripts | SCP/LOLP | 539 |
| `common/retail/scripts/ODD.json` | scripts | SCP/ODD | 308741 |
| `common/retail/scripts/SNOW.json` | scripts | SCP/SNOW | 921 |
| `common/retail/sounds/CHICKEN2.wav` | sounds | WAV/CHICKEN2 | 13548 |
| `common/retail/sounds/PIG1.wav` | sounds | WAV/PIG1 | 16584 |
| `common/retail/strings.json` | strings | 6/63 | 173 |
| `sounds/base/names/1.json` | names | 15/1 | 1877 |
| `sounds/base/ne/headers.bin` | ne |  | 1536 |
| `sounds/base/ne/segment-1.bin` (same bytes as `startup/retail/ne/segment-1.bin`) | ne |  | 6144 |
| `sounds/base/ne/segment-2.bin` (same bytes as `common/base/ne/segment-2.bin`) | ne |  | 3584 |
| `sounds/base/sounds/CAMERA.wav` | sounds | WAV/CAMERA | 5122 |
| `sounds/base/sounds/EATG5.wav` | sounds | WAV/EATG5 | 12085 |
| `sounds/base/sounds/EATG6.wav` | sounds | WAV/EATG6 | 8031 |
| `sounds/base/sounds/EATG7.wav` | sounds | WAV/EATG7 | 12436 |
| `sounds/base/sounds/EATG8.wav` | sounds | WAV/EATG8 | 12424 |
| `sounds/base/sounds/EC_BUTA1.wav` | sounds | WAV/EC_BUTA1 | 6106 |
| `sounds/base/sounds/EC_BUTB1.wav` | sounds | WAV/EC_BUTB1 | 7883 |
| `sounds/base/sounds/EC_CLOS1.wav` | sounds | WAV/EC_CLOS1 | 19144 |
| `sounds/base/sounds/EC_IRSC1.wav` | sounds | WAV/EC_IRSC1 | 8890 |
| `sounds/base/sounds/EC_IRSO1.wav` | sounds | WAV/EC_IRSO1 | 7702 |
| `sounds/base/sounds/EC_MAX1.wav` | sounds | WAV/EC_MAX1 | 21548 |
| `sounds/base/sounds/EC_MIN1.wav` | sounds | WAV/EC_MIN1 | 14380 |
| `sounds/base/sounds/EC_OPEN1.wav` | sounds | WAV/EC_OPEN1 | 26912 |
| `sounds/base/sounds/EC_ROTA1.wav` | sounds | WAV/EC_ROTA1 | 21940 |
| `sounds/base/sounds/EC_SUCK1.wav` | sounds | WAV/EC_SUCK1 | 24222 |
| `sounds/base/sounds/EXPLODE1.wav` | sounds | WAV/EXPLODE1 | 30927 |
| `sounds/base/sounds/EY_IDLE1.wav` | sounds | WAV/EY_IDLE1 | 5747 |
| `sounds/base/sounds/EY_IDLE2.wav` | sounds | WAV/EY_IDLE2 | 6997 |
| `sounds/base/sounds/EY_IDLE3.wav` | sounds | WAV/EY_IDLE3 | 7075 |
| `sounds/base/sounds/GR_FEAR3.wav` | sounds | WAV/GR_FEAR3 | 24876 |
| `sounds/base/sounds/GR_FEAR5.wav` | sounds | WAV/GR_FEAR5 | 23596 |
| `sounds/base/sounds/GR_IDL10.wav` | sounds | WAV/GR_IDL10 | 11218 |
| `sounds/base/sounds/GR_IDL11.wav` | sounds | WAV/GR_IDL11 | 10739 |
| `sounds/base/sounds/GR_IDL12.wav` | sounds | WAV/GR_IDL12 | 11269 |
| `sounds/base/sounds/GROW2.wav` | sounds | WAV/GROW2 | 13462 |
| `sounds/base/sounds/LAND.wav` | sounds | WAV/LAND | 4960 |
| `sounds/base/sounds/MO_FDOT1.wav` | sounds | WAV/MO_FDOT1 | 10756 |
| `sounds/base/sounds/MO_HIGH1.wav` | sounds | WAV/MO_HIGH1 | 14454 |
| `sounds/base/sounds/MO_LOW1.wav` | sounds | WAV/MO_LOW1 | 10756 |
| `sounds/base/sounds/MO_MDHT1.wav` | sounds | WAV/MO_MDHT1 | 8287 |
| `sounds/base/sounds/MO_MED1.wav` | sounds | WAV/MO_MED1 | 11198 |
| `sounds/base/sounds/MUTATE11.wav` | sounds | WAV/MUTATE11 | 16054 |
| `sounds/base/sounds/MUTATE18.wav` | sounds | WAV/MUTATE18 | 5696 |
| `sounds/base/sounds/PAW1.wav` | sounds | WAV/PAW1 | 1860 |
| `sounds/base/sounds/PAW2.wav` | sounds | WAV/PAW2 | 898 |
| `sounds/base/sounds/POP2.wav` | sounds | WAV/POP2 | 4694 |
| `sounds/base/sounds/PULL1.wav` | sounds | WAV/PULL1 | 4292 |
| `sounds/base/sounds/PUT2.wav` | sounds | WAV/PUT2 | 7828 |
| `sounds/base/sounds/REFORM1.wav` | sounds | WAV/REFORM1 | 33949 |
| `sounds/base/sounds/RG_EMPT1.wav` | sounds | WAV/RG_EMPT1 | 10096 |
| `sounds/base/sounds/RG_FIRE1.wav` | sounds | WAV/RG_FIRE1 | 11324 |
| `sounds/base/sounds/RG_HIGH1.wav` | sounds | WAV/RG_HIGH1 | 63740 |
| `sounds/base/sounds/RG_HIT1.wav` | sounds | WAV/RG_HIT1 | 12218 |
| `sounds/base/sounds/SS_BUTA1.wav` | sounds | WAV/SS_BUTA1 | 5212 |
| `sounds/base/sounds/SS_BUTB1.wav` | sounds | WAV/SS_BUTB1 | 4684 |
| `sounds/base/sounds/STOMP1.wav` | sounds | WAV/STOMP1 | 9963 |
| `sounds/base/sounds/SWAL2.wav` | sounds | WAV/SWAL2 | 7553 |
| `sounds/base/sounds/THUD1.wav` | sounds | WAV/THUD1 | 10179 |
| `sounds/base/sounds/WHISTLE1.wav` | sounds | WAV/WHISTLE1 | 8825 |
| `sounds/retail/names/1.json` | names | 15/1 | 3923 |
| `sounds/retail/ne/headers.bin` | ne |  | 2560 |
| `sounds/retail/ne/segment-1.bin` (same bytes as `startup/retail/ne/segment-1.bin`) | ne |  | 6144 |
| `sounds/retail/ne/segment-2.bin` (same bytes as `common/base/ne/segment-2.bin`) | ne |  | 3584 |
| `sounds/retail/sounds/BB_FDIN1.wav` | sounds | WAV/BB_FDIN1 | 6892 |
| `sounds/retail/sounds/BB_FDOT1.wav` | sounds | WAV/BB_FDOT1 | 21454 |
| `sounds/retail/sounds/BB_HIT1.wav` | sounds | WAV/BB_HIT1 | 12144 |
| `sounds/retail/sounds/BB_MOVE2.wav` | sounds | WAV/BB_MOVE2 | 14033 |
| `sounds/retail/sounds/BB_ROLL4.wav` | sounds | WAV/BB_ROLL4 | 21454 |
| `sounds/retail/sounds/BB_THUD2.wav` | sounds | WAV/BB_THUD2 | 16841 |
| `sounds/retail/sounds/BOING.wav` | sounds | WAV/BOING | 9624 |
| `sounds/retail/sounds/BONK.wav` | sounds | WAV/BONK | 6866 |
| `sounds/retail/sounds/BONK8.wav` | sounds | WAV/BONK8 | 4195 |
| `sounds/retail/sounds/CAMOFLG1.wav` | sounds | WAV/CAMOFLG1 | 25899 |
| `sounds/retail/sounds/DOING.wav` | sounds | WAV/DOING | 10840 |
| `sounds/retail/sounds/DRINK1.wav` | sounds | WAV/DRINK1 | 3742 |
| `sounds/retail/sounds/DRINK2.wav` | sounds | WAV/DRINK2 | 5168 |
| `sounds/retail/sounds/DRINK3.wav` | sounds | WAV/DRINK3 | 3918 |
| `sounds/retail/sounds/DY_DROP2.wav` | sounds | WAV/DY_DROP2 | 12878 |
| `sounds/retail/sounds/DY_PICK1.wav` | sounds | WAV/DY_PICK1 | 7844 |
| `sounds/retail/sounds/DY_PUT1.wav` | sounds | WAV/DY_PUT1 | 8361 |
| `sounds/retail/sounds/EATS5.wav` | sounds | WAV/EATS5 | 5008 |
| `sounds/retail/sounds/EATS6.wav` (same bytes as `sounds/retail/sounds/DRINK3.wav`) | sounds | WAV/EATS6 | 3918 |
| `sounds/retail/sounds/EATS7.wav` | sounds | WAV/EATS7 | 5342 |
| `sounds/retail/sounds/EATS8.wav` | sounds | WAV/EATS8 | 4492 |
| `sounds/retail/sounds/EATS9.wav` | sounds | WAV/EATS9 | 6586 |
| `sounds/retail/sounds/EY_IDLE4.wav` | sounds | WAV/EY_IDLE4 | 1832 |
| `sounds/retail/sounds/EY_IDLE5.wav` | sounds | WAV/EY_IDLE5 | 2513 |
| `sounds/retail/sounds/EY_IDLE6.wav` | sounds | WAV/EY_IDLE6 | 2720 |
| `sounds/retail/sounds/FART.wav` | sounds | WAV/FART | 8451 |
| `sounds/retail/sounds/FE_SPRA1.wav` | sounds | WAV/FE_SPRA1 | 16748 |
| `sounds/retail/sounds/FLAP1.wav` | sounds | WAV/FLAP1 | 4934 |
| `sounds/retail/sounds/FLESH1.wav` | sounds | WAV/FLESH1 | 7128 |
| `sounds/retail/sounds/GLASS2.wav` | sounds | WAV/GLASS2 | 27949 |
| `sounds/retail/sounds/GR_FEAR1.wav` | sounds | WAV/GR_FEAR1 | 10540 |
| `sounds/retail/sounds/GR_FEAR2.wav` | sounds | WAV/GR_FEAR2 | 12212 |
| `sounds/retail/sounds/GR_FEAR4.wav` | sounds | WAV/GR_FEAR4 | 25388 |
| `sounds/retail/sounds/GR_IDLE1.wav` | sounds | WAV/GR_IDLE1 | 4051 |
| `sounds/retail/sounds/GR_IDLE2.wav` | sounds | WAV/GR_IDLE2 | 3760 |
| `sounds/retail/sounds/GR_IDLE3.wav` | sounds | WAV/GR_IDLE3 | 3702 |
| `sounds/retail/sounds/GR_IDLE4.wav` | sounds | WAV/GR_IDLE4 | 3761 |
| `sounds/retail/sounds/GR_IDLE5.wav` | sounds | WAV/GR_IDLE5 | 3760 |
| `sounds/retail/sounds/GR_IDLE6.wav` | sounds | WAV/GR_IDLE6 | 2431 |
| `sounds/retail/sounds/JB_POP1.wav` | sounds | WAV/JB_POP1 | 15756 |
| `sounds/retail/sounds/JB_RSET1.wav` | sounds | WAV/JB_RSET1 | 16933 |
| `sounds/retail/sounds/JB_TUNE1.wav` | sounds | WAV/JB_TUNE1 | 52758 |
| `sounds/retail/sounds/JB_TUNE2.wav` | sounds | WAV/JB_TUNE2 | 46196 |
| `sounds/retail/sounds/JB_TUNE3.wav` | sounds | WAV/JB_TUNE3 | 44154 |
| `sounds/retail/sounds/JB_TUNE4.wav` | sounds | WAV/JB_TUNE4 | 44951 |
| `sounds/retail/sounds/LAND2.wav` | sounds | WAV/LAND2 | 5342 |
| `sounds/retail/sounds/LO_TRIP1.wav` | sounds | WAV/LO_TRIP1 | 106248 |
| `sounds/retail/sounds/LS_OFF1.wav` | sounds | WAV/LS_OFF1 | 10708 |
| `sounds/retail/sounds/LS_ON1.wav` | sounds | WAV/LS_ON1 | 6761 |
| `sounds/retail/sounds/MA_CRAK1.wav` | sounds | WAV/MA_CRAK1 | 5958 |
| `sounds/retail/sounds/MA_FDOT1.wav` | sounds | WAV/MA_FDOT1 | 7468 |
| `sounds/retail/sounds/MA_FDOT2.wav` | sounds | WAV/MA_FDOT2 | 5868 |
| `sounds/retail/sounds/MA_HIT3.wav` | sounds | WAV/MA_HIT3 | 11583 |
| `sounds/retail/sounds/MA_NUET1.wav` | sounds | WAV/MA_NUET1 | 11584 |
| `sounds/retail/sounds/MA_ON1.wav` | sounds | WAV/MA_ON1 | 22794 |
| `sounds/retail/sounds/MA_PICK1.wav` | sounds | WAV/MA_PICK1 | 36244 |
| `sounds/retail/sounds/MA_STUK1.wav` | sounds | WAV/MA_STUK1 | 11291 |
| `sounds/retail/sounds/MELT1.wav` | sounds | WAV/MELT1 | 31525 |
| `sounds/retail/sounds/MUTATE1.wav` | sounds | WAV/MUTATE1 | 26260 |
| `sounds/retail/sounds/MUTATE13.wav` | sounds | WAV/MUTATE13 | 8498 |
| `sounds/retail/sounds/MUTATE17.wav` | sounds | WAV/MUTATE17 | 6724 |
| `sounds/retail/sounds/MUTATE3.wav` | sounds | WAV/MUTATE3 | 7977 |
| `sounds/retail/sounds/MUTATE5.wav` | sounds | WAV/MUTATE5 | 8427 |
| `sounds/retail/sounds/MUTATE6.wav` | sounds | WAV/MUTATE6 | 12364 |
| `sounds/retail/sounds/MUTATE7.wav` | sounds | WAV/MUTATE7 | 9147 |
| `sounds/retail/sounds/PING1.wav` | sounds | WAV/PING1 | 8071 |
| `sounds/retail/sounds/POP.wav` | sounds | WAV/POP | 6370 |
| `sounds/retail/sounds/POP1.wav` | sounds | WAV/POP1 | 4029 |
| `sounds/retail/sounds/ROADKILL.wav` | sounds | WAV/ROADKILL | 8278 |
| `sounds/retail/sounds/SCRATCH1.wav` | sounds | WAV/SCRATCH1 | 1816 |
| `sounds/retail/sounds/SCRATCH2.wav` | sounds | WAV/SCRATCH2 | 1704 |
| `sounds/retail/sounds/SCRATCH3.wav` | sounds | WAV/SCRATCH3 | 2344 |
| `sounds/retail/sounds/SF_PICK1.wav` | sounds | WAV/SF_PICK1 | 14681 |
| `sounds/retail/sounds/SF_PICK2.wav` | sounds | WAV/SF_PICK2 | 15038 |
| `sounds/retail/sounds/SF_PUT1.wav` | sounds | WAV/SF_PUT1 | 11541 |
| `sounds/retail/sounds/SF_PUT2.wav` | sounds | WAV/SF_PUT2 | 13052 |
| `sounds/retail/sounds/SHRINK2.wav` | sounds | WAV/SHRINK2 | 10904 |
| `sounds/retail/sounds/SLIDE2.wav` | sounds | WAV/SLIDE2 | 26133 |
| `sounds/retail/sounds/SNIFF1.wav` | sounds | WAV/SNIFF1 | 4067 |
| `sounds/retail/sounds/SNIFF2.wav` | sounds | WAV/SNIFF2 | 4230 |
| `sounds/retail/sounds/SPLAT1.wav` | sounds | WAV/SPLAT1 | 9397 |
| `sounds/retail/sounds/SQUASH1.wav` | sounds | WAV/SQUASH1 | 14820 |
| `sounds/retail/sounds/SQUASH2.wav` | sounds | WAV/SQUASH2 | 9426 |
| `sounds/retail/sounds/STOMP3.wav` | sounds | WAV/STOMP3 | 3983 |
| `sounds/retail/sounds/STRETCH1.wav` | sounds | WAV/STRETCH1 | 17389 |
| `sounds/retail/sounds/STRETCH2.wav` | sounds | WAV/STRETCH2 | 16740 |
| `sounds/retail/sounds/SUCKLE1.wav` | sounds | WAV/SUCKLE1 | 20836 |
| `sounds/retail/sounds/SUCKLE2.wav` | sounds | WAV/SUCKLE2 | 6504 |
| `sounds/retail/sounds/SWAL3.wav` | sounds | WAV/SWAL3 | 8323 |
| `sounds/retail/sounds/SWAL4.wav` | sounds | WAV/SWAL4 | 9876 |
| `sounds/retail/sounds/SWIM3.wav` | sounds | WAV/SWIM3 | 12912 |
| `sounds/retail/sounds/SWIM4.wav` | sounds | WAV/SWIM4 | 12786 |
| `sounds/retail/sounds/UNSTRCH.wav` | sounds | WAV/UNSTRCH | 19762 |
| `sounds/retail/sounds/WHISTLE2.wav` | sounds | WAV/WHISTLE2 | 9652 |
| `sounds/retail/sounds/WU_HOP1.wav` | sounds | WAV/WU_HOP1 | 6498 |
| `sounds/retail/sounds/WU_HOP2.wav` | sounds | WAV/WU_HOP2 | 6014 |
| `sounds/retail/sounds/WU_OFF1.wav` | sounds | WAV/WU_OFF1 | 6398 |
| `sounds/retail/sounds/WU_ON1.wav` | sounds | WAV/WU_ON1 | 9004 |
| `sounds/retail/sounds/WU_POKE1.wav` | sounds | WAV/WU_POKE1 | 6188 |
| `sounds/retail/sounds/WU_SOFT2.wav` | sounds | WAV/WU_SOFT2 | 12622 |
| `sounds/retail/sounds/WU_WIND1.wav` | sounds | WAV/WU_WIND1 | 14980 |
| `sounds/retail/sounds/ZZ_XTR1.wav` | sounds | WAV/ZZ_XTR1 | 22324 |
| `sounds/retail/sounds/ZZ_XTR2.wav` | sounds | WAV/ZZ_XTR2 | 14557 |
| `eggs/102/odd/bitmaps/DALMAT1.jxl` (same bytes as `common/retail/bitmaps/DALMAT1.jxl`) | bitmaps | BMP/DALMAT1 | 1175 |
| `eggs/102/odd/bitmaps/DALMAT2.jxl` (same bytes as `common/retail/bitmaps/DALMAT2.jxl`) | bitmaps | BMP/DALMAT2 | 192 |
| `eggs/102/odd/bitmaps/DALMAT4.jxl` | bitmaps | BMP/DALMAT4 | 677 |
| `eggs/102/odd/filmstrips/DA.json` | filmstrips | FLH/DA | 3232 |
| `eggs/102/odd/filmstrips/DA.jxl` | filmstrips | FLM/DA | 9024 |
| `eggs/102/odd/lnz/DA.lnz` | lnz | LNZ/DA | 15560 |
| `eggs/102/odd/lnz/DA_SMALL.lnz` | lnz | LNZ/DA_SMALL | 15021 |
| `eggs/102/odd/lnz/FUTURE10.lnz` | lnz | LNZ/FUTURE10 | 19428 |
| `eggs/102/odd/lnz/FUTURE11.lnz` | lnz | LNZ/FUTURE11 | 20494 |
| `eggs/102/odd/lnz/FUTURE12.lnz` | lnz | LNZ/FUTURE12 | 19645 |
| `eggs/102/odd/lnz/FUTURE13.lnz` | lnz | LNZ/FUTURE13 | 18739 |
| `eggs/102/odd/lnz/FUTURE14.lnz` | lnz | LNZ/FUTURE14 | 19315 |
| `eggs/102/odd/names/1.json` | names | 15/1 | 4124 |
| `eggs/102/odd/ne/headers.bin` | ne |  | 2560 |
| `eggs/102/odd/ne/segment-1.bin` | ne |  | 6144 |
| `eggs/102/odd/ne/segment-2.bin` | ne |  | 3584 |
| `eggs/102/odd/scripts/DA.json` | scripts | SCP/DA | 298026 |
| `eggs/102/odd/sounds/DA_ANGR1.wav` | sounds | WAV/DA_ANGR1 | 6744 |
| `eggs/102/odd/sounds/DA_ANGR2.wav` | sounds | WAV/DA_ANGR2 | 10536 |
| `eggs/102/odd/sounds/DA_ANGR3.wav` | sounds | WAV/DA_ANGR3 | 15852 |
| `eggs/102/odd/sounds/DA_BARF1.wav` | sounds | WAV/DA_BARF1 | 12748 |
| `eggs/102/odd/sounds/DA_BURP1.wav` | sounds | WAV/DA_BURP1 | 6604 |
| `eggs/102/odd/sounds/DA_CURI1.wav` | sounds | WAV/DA_CURI1 | 6220 |
| `eggs/102/odd/sounds/DA_CURI2.wav` | sounds | WAV/DA_CURI2 | 8812 |
| `eggs/102/odd/sounds/DA_DELI1.wav` | sounds | WAV/DA_DELI1 | 25900 |
| `eggs/102/odd/sounds/DA_DISG1.wav` | sounds | WAV/DA_DISG1 | 6508 |
| `eggs/102/odd/sounds/DA_DISG2.wav` | sounds | WAV/DA_DISG2 | 9068 |
| `eggs/102/odd/sounds/DA_EATG1.wav` | sounds | WAV/DA_EATG1 | 7436 |
| `eggs/102/odd/sounds/DA_EATG2.wav` | sounds | WAV/DA_EATG2 | 4492 |
| `eggs/102/odd/sounds/DA_EATS1.wav` | sounds | WAV/DA_EATS1 | 9996 |
| `eggs/102/odd/sounds/DA_EATS2.wav` | sounds | WAV/DA_EATS2 | 9996 |
| `eggs/102/odd/sounds/DA_EGGG1.wav` | sounds | WAV/DA_EGGG1 | 12396 |
| `eggs/102/odd/sounds/DA_EGGG2.wav` | sounds | WAV/DA_EGGG2 | 10476 |
| `eggs/102/odd/sounds/DA_EGIN1.wav` | sounds | WAV/DA_EGIN1 | 30965 |
| `eggs/102/odd/sounds/DA_EGOT1.wav` | sounds | WAV/DA_EGOT1 | 28195 |
| `eggs/102/odd/sounds/DA_FEAR1.wav` | sounds | WAV/DA_FEAR1 | 12200 |
| `eggs/102/odd/sounds/DA_FEAR2.wav` | sounds | WAV/DA_FEAR2 | 3628 |
| `eggs/102/odd/sounds/DA_FEAR3.wav` | sounds | WAV/DA_FEAR3 | 7400 |
| `eggs/102/odd/sounds/DA_GIGL3.wav` | sounds | WAV/DA_GIGL3 | 25388 |
| `eggs/102/odd/sounds/DA_GIGL4.wav` | sounds | WAV/DA_GIGL4 | 3756 |
| `eggs/102/odd/sounds/DA_HDSH1.wav` | sounds | WAV/DA_HDSH1 | 8588 |
| `eggs/102/odd/sounds/DA_HOWL1.wav` | sounds | WAV/DA_HOWL1 | 32044 |
| `eggs/102/odd/sounds/DA_HOWL2.wav` | sounds | WAV/DA_HOWL2 | 33004 |
| `eggs/102/odd/sounds/DA_IDLE1.wav` | sounds | WAV/DA_IDLE1 | 6088 |
| `eggs/102/odd/sounds/DA_IDLE2.wav` | sounds | WAV/DA_IDLE2 | 4920 |
| `eggs/102/odd/sounds/DA_IDLE3.wav` | sounds | WAV/DA_IDLE3 | 6456 |
| `eggs/102/odd/sounds/DA_IDLE4.wav` | sounds | WAV/DA_IDLE4 | 2680 |
| `eggs/102/odd/sounds/DA_IDLE5.wav` | sounds | WAV/DA_IDLE5 | 4184 |
| `eggs/102/odd/sounds/DA_IDLE6.wav` | sounds | WAV/DA_IDLE6 | 4696 |
| `eggs/102/odd/sounds/DA_IDLE7.wav` | sounds | WAV/DA_IDLE7 | 4136 |
| `eggs/102/odd/sounds/DA_IDLE8.wav` | sounds | WAV/DA_IDLE8 | 4264 |
| `eggs/102/odd/sounds/DA_IDLE9.wav` | sounds | WAV/DA_IDLE9 | 12780 |
| `eggs/102/odd/sounds/DA_LAFF1.wav` | sounds | WAV/DA_LAFF1 | 5580 |
| `eggs/102/odd/sounds/DA_LAFF2.wav` | sounds | WAV/DA_LAFF2 | 6732 |
| `eggs/102/odd/sounds/DA_LAFF3.wav` | sounds | WAV/DA_LAFF3 | 8204 |
| `eggs/102/odd/sounds/DA_LAFF4.wav` | sounds | WAV/DA_LAFF4 | 19500 |
| `eggs/102/odd/sounds/DA_LAFF5.wav` | sounds | WAV/DA_LAFF5 | 16460 |
| `eggs/102/odd/sounds/DA_PAIN1.wav` | sounds | WAV/DA_PAIN1 | 9656 |
| `eggs/102/odd/sounds/DA_PAIN2.wav` | sounds | WAV/DA_PAIN2 | 8300 |
| `eggs/102/odd/sounds/DA_PAWW1.wav` | sounds | WAV/DA_PAWW1 | 13708 |
| `eggs/102/odd/sounds/DA_PAWW2.wav` | sounds | WAV/DA_PAWW2 | 9798 |
| `eggs/102/odd/sounds/DA_PICK1.wav` | sounds | WAV/DA_PICK1 | 7404 |
| `eggs/102/odd/sounds/DA_PICK2.wav` | sounds | WAV/DA_PICK2 | 8904 |
| `eggs/102/odd/sounds/DA_PICK3.wav` | sounds | WAV/DA_PICK3 | 9260 |
| `eggs/102/odd/sounds/DA_PLAY1.wav` | sounds | WAV/DA_PLAY1 | 4060 |
| `eggs/102/odd/sounds/DA_PLAY2.wav` | sounds | WAV/DA_PLAY2 | 3948 |
| `eggs/102/odd/sounds/DA_PLAY3.wav` | sounds | WAV/DA_PLAY3 | 11372 |
| `eggs/102/odd/sounds/DA_PLES1.wav` | sounds | WAV/DA_PLES1 | 34796 |
| `eggs/102/odd/sounds/DA_PLES2.wav` | sounds | WAV/DA_PLES2 | 31852 |
| `eggs/102/odd/sounds/DA_PLES3.wav` | sounds | WAV/DA_PLES3 | 13708 |
| `eggs/102/odd/sounds/DA_PONC1.wav` | sounds | WAV/DA_PONC1 | 12812 |
| `eggs/102/odd/sounds/DA_ROAR1.wav` | sounds | WAV/DA_ROAR1 | 15912 |
| `eggs/102/odd/sounds/DA_SADD1.wav` | sounds | WAV/DA_SADD1 | 15532 |
| `eggs/102/odd/sounds/DA_SADD2.wav` | sounds | WAV/DA_SADD2 | 13324 |
| `eggs/102/odd/sounds/DA_SCRH1.wav` | sounds | WAV/DA_SCRH1 | 11180 |
| `eggs/102/odd/sounds/DA_SCRH2.wav` | sounds | WAV/DA_SCRH2 | 9750 |
| `eggs/102/odd/sounds/DA_SHAK1.wav` | sounds | WAV/DA_SHAK1 | 12722 |
| `eggs/102/odd/sounds/DA_SING1.wav` | sounds | WAV/DA_SING1 | 5552 |
| `eggs/102/odd/sounds/DA_SING2.wav` | sounds | WAV/DA_SING2 | 5708 |
| `eggs/102/odd/sounds/DA_SING3.wav` | sounds | WAV/DA_SING3 | 4796 |
| `eggs/102/odd/sounds/DA_SING4.wav` | sounds | WAV/DA_SING4 | 6476 |
| `eggs/102/odd/sounds/DA_SING5.wav` | sounds | WAV/DA_SING5 | 5260 |
| `eggs/102/odd/sounds/DA_SING6.wav` | sounds | WAV/DA_SING6 | 5916 |
| `eggs/102/odd/sounds/DA_SNEZ1.wav` | sounds | WAV/DA_SNEZ1 | 9260 |
| `eggs/102/odd/sounds/DA_SNOR1.wav` | sounds | WAV/DA_SNOR1 | 18540 |
| `eggs/102/odd/sounds/DA_SNOR2.wav` | sounds | WAV/DA_SNOR2 | 16748 |
| `eggs/102/odd/sounds/DA_SNOR3.wav` | sounds | WAV/DA_SNOR3 | 28780 |
| `eggs/102/odd/sounds/DA_SNOR4.wav` | sounds | WAV/DA_SNOR4 | 19276 |
| `eggs/102/odd/sounds/DA_SOBB1.wav` | sounds | WAV/DA_SOBB1 | 25900 |
| `eggs/102/odd/sounds/DA_STRG1.wav` | sounds | WAV/DA_STRG1 | 13644 |
| `eggs/102/odd/sounds/DA_STRG2.wav` | sounds | WAV/DA_STRG2 | 6316 |
| `eggs/102/odd/sounds/DA_SURP1.wav` | sounds | WAV/DA_SURP1 | 8392 |
| `eggs/102/odd/sounds/DA_SURP2.wav` | sounds | WAV/DA_SURP2 | 14188 |
| `eggs/102/odd/sounds/DA_SURP3.wav` | sounds | WAV/DA_SURP3 | 10568 |
| `eggs/102/odd/sounds/DA_TERR1.wav` | sounds | WAV/DA_TERR1 | 9160 |
| `eggs/102/odd/sounds/DA_WHIN1.wav` | sounds | WAV/DA_WHIN1 | 19596 |
| `eggs/102/odd/sounds/DA_WHIN2.wav` | sounds | WAV/DA_WHIN2 | 14956 |
| `eggs/102/odd/sounds/DA_WHIN3.wav` | sounds | WAV/DA_WHIN3 | 11660 |
| `eggs/102/odd/sounds/DA_WRES1.wav` | sounds | WAV/DA_WRES1 | 12460 |
| `eggs/102/odd/sounds/DA_WRES2.wav` | sounds | WAV/DA_WRES2 | 6380 |
| `eggs/102/odd/sounds/DA_WRES3.wav` | sounds | WAV/DA_WRES3 | 11212 |
| `eggs/102/odd/sounds/DUCK2.wav` | sounds | WAV/DUCK2 | 6514 |
| `eggs/102/odd/sounds/GOAT1.wav` | sounds | WAV/GOAT1 | 23336 |
| `eggs/102/odd/sounds/RABBIT.wav` | sounds | WAV/RABBIT | 13420 |
| `eggs/102/odd/sounds/SHEEP1.wav` | sounds | WAV/SHEEP1 | 17194 |
| `eggs/102/odd/strings.json` | strings | 6/4, 6/63 | 92 |
| `eggs/102/odd/text/DA.def` | text | DEF/DA | 158 |
| `eggs/102/odd/text/DA.inf` | text | INF/DA | 1160 |
| `eggs/102/odd/text/DA.sdb` | text | SDB/DA | 5964 |
| `eggs/102/odd/text/DA.stb` | text | STB/DA | 503 |
| `eggs/102/odd/text/DA.tag` | text | TAG/DA | 13 |
| `eggs/102/odd/text/DA_SND.txt` | text | TXT/DA_SND | 8735 |
| `eggs/102/odd/version/1.json` | version | 16/1 | 631 |
| `eggs/102/odx/names/1.json` | names | 15/1 | 53 |
| `eggs/102/odx/ne/headers.bin` | ne |  | 1024 |
| `eggs/102/odx/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/102/odx/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/102/odx/strings.json` | strings | 6/4 | 17 |
| `eggs/102/odx/text/DA.rdb` (same bytes as `eggs/102/odd/text/DA.sdb`) | text | RDB/DA | 5964 |
| `eggs/102/odx/version/1.json` (same bytes as `eggs/102/odd/version/1.json`) | version | 16/1 | 631 |
| `eggs/DYNAROO/odd/bitmaps/DALMAT1.jxl` (same bytes as `common/retail/bitmaps/DALMAT1.jxl`) | bitmaps | BMP/DALMAT1 | 1175 |
| `eggs/DYNAROO/odd/bitmaps/DALMAT2.jxl` (same bytes as `common/retail/bitmaps/DALMAT2.jxl`) | bitmaps | BMP/DALMAT2 | 192 |
| `eggs/DYNAROO/odd/bitmaps/FEATHERS.jxl` (same bytes as `common/retail/bitmaps/FEATHERS.jxl`) | bitmaps | BMP/FEATHERS | 2226 |
| `eggs/DYNAROO/odd/filmstrips/DI.json` | filmstrips | FLH/DI | 3339 |
| `eggs/DYNAROO/odd/filmstrips/DI.jxl` | filmstrips | FLM/DI | 14935 |
| `eggs/DYNAROO/odd/lnz/BIRD.lnz` | lnz | LNZ/BIRD | 19198 |
| `eggs/DYNAROO/odd/lnz/BIRD2.lnz` | lnz | LNZ/BIRD2 | 6378 |
| `eggs/DYNAROO/odd/lnz/DI.lnz` (same bytes as `common/base/lnz/DI.lnz`) | lnz | LNZ/DI | 27246 |
| `eggs/DYNAROO/odd/lnz/DI_SMALL.lnz` | lnz | LNZ/DI_SMALL | 11952 |
| `eggs/DYNAROO/odd/lnz/DOG.lnz` | lnz | LNZ/DOG | 18955 |
| `eggs/DYNAROO/odd/lnz/FROG.lnz` | lnz | LNZ/FROG | 19027 |
| `eggs/DYNAROO/odd/lnz/KANGAROO.lnz` | lnz | LNZ/KANGAROO | 19606 |
| `eggs/DYNAROO/odd/lnz/RABBIT.lnz` | lnz | LNZ/RABBIT | 18738 |
| `eggs/DYNAROO/odd/names/1.json` | names | 15/1 | 5897 |
| `eggs/DYNAROO/odd/ne/headers.bin` | ne |  | 3072 |
| `eggs/DYNAROO/odd/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/DYNAROO/odd/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/DYNAROO/odd/scripts/DI.json` | scripts | SCP/DI | 315110 |
| `eggs/DYNAROO/odd/sounds/BIRD2.wav` | sounds | WAV/BIRD2 | 3176 |
| `eggs/DYNAROO/odd/sounds/CAMEL1.wav` | sounds | WAV/CAMEL1 | 11440 |
| `eggs/DYNAROO/odd/sounds/DI_ANGR1.wav` | sounds | WAV/DI_ANGR1 | 30140 |
| `eggs/DYNAROO/odd/sounds/DI_ANGR2.wav` | sounds | WAV/DI_ANGR2 | 22482 |
| `eggs/DYNAROO/odd/sounds/DI_ANGR3.wav` | sounds | WAV/DI_ANGR3 | 31662 |
| `eggs/DYNAROO/odd/sounds/DI_ANGR4.wav` | sounds | WAV/DI_ANGR4 | 26025 |
| `eggs/DYNAROO/odd/sounds/DI_BARF1.wav` | sounds | WAV/DI_BARF1 | 22921 |
| `eggs/DYNAROO/odd/sounds/DI_BLND1.wav` | sounds | WAV/DI_BLND1 | 11490 |
| `eggs/DYNAROO/odd/sounds/DI_BLND2.wav` | sounds | WAV/DI_BLND2 | 10140 |
| `eggs/DYNAROO/odd/sounds/DI_BORE3.wav` | sounds | WAV/DI_BORE3 | 14791 |
| `eggs/DYNAROO/odd/sounds/DI_BURP1.wav` | sounds | WAV/DI_BURP1 | 24087 |
| `eggs/DYNAROO/odd/sounds/DI_CALL1.wav` | sounds | WAV/DI_CALL1 | 20729 |
| `eggs/DYNAROO/odd/sounds/DI_CURI2.wav` | sounds | WAV/DI_CURI2 | 15274 |
| `eggs/DYNAROO/odd/sounds/DI_DELI1.wav` | sounds | WAV/DI_DELI1 | 30150 |
| `eggs/DYNAROO/odd/sounds/DI_DELI2.wav` | sounds | WAV/DI_DELI2 | 21740 |
| `eggs/DYNAROO/odd/sounds/DI_DELI3.wav` | sounds | WAV/DI_DELI3 | 31315 |
| `eggs/DYNAROO/odd/sounds/DI_DISG1.wav` | sounds | WAV/DI_DISG1 | 23298 |
| `eggs/DYNAROO/odd/sounds/DI_DISG2.wav` | sounds | WAV/DI_DISG2 | 26855 |
| `eggs/DYNAROO/odd/sounds/DI_DISG3.wav` | sounds | WAV/DI_DISG3 | 21122 |
| `eggs/DYNAROO/odd/sounds/DI_DRNK1.wav` | sounds | WAV/DI_DRNK1 | 14269 |
| `eggs/DYNAROO/odd/sounds/DI_DRNK2.wav` | sounds | WAV/DI_DRNK2 | 12402 |
| `eggs/DYNAROO/odd/sounds/DI_EATG1.wav` | sounds | WAV/DI_EATG1 | 25564 |
| `eggs/DYNAROO/odd/sounds/DI_EATG2.wav` | sounds | WAV/DI_EATG2 | 23983 |
| `eggs/DYNAROO/odd/sounds/DI_EATG3.wav` | sounds | WAV/DI_EATG3 | 12207 |
| `eggs/DYNAROO/odd/sounds/DI_EATG4.wav` | sounds | WAV/DI_EATG4 | 11628 |
| `eggs/DYNAROO/odd/sounds/DI_EATS1.wav` | sounds | WAV/DI_EATS1 | 12853 |
| `eggs/DYNAROO/odd/sounds/DI_EATS2.wav` | sounds | WAV/DI_EATS2 | 22484 |
| `eggs/DYNAROO/odd/sounds/DI_EATS3.wav` | sounds | WAV/DI_EATS3 | 23008 |
| `eggs/DYNAROO/odd/sounds/DI_EGGG1.wav` | sounds | WAV/DI_EGGG1 | 10964 |
| `eggs/DYNAROO/odd/sounds/DI_EGGG2.wav` | sounds | WAV/DI_EGGG2 | 16865 |
| `eggs/DYNAROO/odd/sounds/DI_EGIN2.wav` | sounds | WAV/DI_EGIN2 | 30965 |
| `eggs/DYNAROO/odd/sounds/DI_EGOT2.wav` | sounds | WAV/DI_EGOT2 | 28195 |
| `eggs/DYNAROO/odd/sounds/DI_FART5.wav` | sounds | WAV/DI_FART5 | 24169 |
| `eggs/DYNAROO/odd/sounds/DI_FEAR1.wav` | sounds | WAV/DI_FEAR1 | 20964 |
| `eggs/DYNAROO/odd/sounds/DI_FEAR2.wav` | sounds | WAV/DI_FEAR2 | 21320 |
| `eggs/DYNAROO/odd/sounds/DI_FEAR3.wav` | sounds | WAV/DI_FEAR3 | 24694 |
| `eggs/DYNAROO/odd/sounds/DI_GIGL1.wav` | sounds | WAV/DI_GIGL1 | 19074 |
| `eggs/DYNAROO/odd/sounds/DI_GIGL2.wav` | sounds | WAV/DI_GIGL2 | 12213 |
| `eggs/DYNAROO/odd/sounds/DI_GIGL3.wav` | sounds | WAV/DI_GIGL3 | 12093 |
| `eggs/DYNAROO/odd/sounds/DI_GIGL4.wav` | sounds | WAV/DI_GIGL4 | 11347 |
| `eggs/DYNAROO/odd/sounds/DI_GIGL5.wav` | sounds | WAV/DI_GIGL5 | 12064 |
| `eggs/DYNAROO/odd/sounds/DI_GIGL6.wav` | sounds | WAV/DI_GIGL6 | 22927 |
| `eggs/DYNAROO/odd/sounds/DI_GROS1.wav` | sounds | WAV/DI_GROS1 | 26214 |
| `eggs/DYNAROO/odd/sounds/DI_GROS2.wav` | sounds | WAV/DI_GROS2 | 15365 |
| `eggs/DYNAROO/odd/sounds/DI_HICC2.wav` | sounds | WAV/DI_HICC2 | 16713 |
| `eggs/DYNAROO/odd/sounds/DI_HISS1.wav` | sounds | WAV/DI_HISS1 | 28333 |
| `eggs/DYNAROO/odd/sounds/DI_HNGR1.wav` | sounds | WAV/DI_HNGR1 | 18077 |
| `eggs/DYNAROO/odd/sounds/DI_HNGR2.wav` | sounds | WAV/DI_HNGR2 | 19026 |
| `eggs/DYNAROO/odd/sounds/DI_HOWL1.wav` | sounds | WAV/DI_HOWL1 | 31216 |
| `eggs/DYNAROO/odd/sounds/DI_HOWL2.wav` | sounds | WAV/DI_HOWL2 | 33397 |
| `eggs/DYNAROO/odd/sounds/DI_HOWL3.wav` | sounds | WAV/DI_HOWL3 | 70042 |
| `eggs/DYNAROO/odd/sounds/DI_HUHH1.wav` | sounds | WAV/DI_HUHH1 | 16569 |
| `eggs/DYNAROO/odd/sounds/DI_IDL10.wav` | sounds | WAV/DI_IDL10 | 24338 |
| `eggs/DYNAROO/odd/sounds/DI_IDL11.wav` | sounds | WAV/DI_IDL11 | 24901 |
| `eggs/DYNAROO/odd/sounds/DI_IDLE1.wav` | sounds | WAV/DI_IDLE1 | 18808 |
| `eggs/DYNAROO/odd/sounds/DI_IDLE3.wav` | sounds | WAV/DI_IDLE3 | 15777 |
| `eggs/DYNAROO/odd/sounds/DI_IDLE4.wav` | sounds | WAV/DI_IDLE4 | 24675 |
| `eggs/DYNAROO/odd/sounds/DI_IDLE5.wav` | sounds | WAV/DI_IDLE5 | 28387 |
| `eggs/DYNAROO/odd/sounds/DI_IDLE6.wav` | sounds | WAV/DI_IDLE6 | 26415 |
| `eggs/DYNAROO/odd/sounds/DI_IDLE8.wav` | sounds | WAV/DI_IDLE8 | 30380 |
| `eggs/DYNAROO/odd/sounds/DI_IDLE9.wav` | sounds | WAV/DI_IDLE9 | 25644 |
| `eggs/DYNAROO/odd/sounds/DI_JUMP1.wav` | sounds | WAV/DI_JUMP1 | 31289 |
| `eggs/DYNAROO/odd/sounds/DI_LAFF1.wav` | sounds | WAV/DI_LAFF1 | 23721 |
| `eggs/DYNAROO/odd/sounds/DI_LAFF2.wav` | sounds | WAV/DI_LAFF2 | 9159 |
| `eggs/DYNAROO/odd/sounds/DI_LAFF3.wav` | sounds | WAV/DI_LAFF3 | 34114 |
| `eggs/DYNAROO/odd/sounds/DI_LAFF4.wav` | sounds | WAV/DI_LAFF4 | 24794 |
| `eggs/DYNAROO/odd/sounds/DI_LAFF5.wav` | sounds | WAV/DI_LAFF5 | 39792 |
| `eggs/DYNAROO/odd/sounds/DI_LAFF6.wav` | sounds | WAV/DI_LAFF6 | 26343 |
| `eggs/DYNAROO/odd/sounds/DI_ODDD1.wav` | sounds | WAV/DI_ODDD1 | 23348 |
| `eggs/DYNAROO/odd/sounds/DI_ODDD2.wav` | sounds | WAV/DI_ODDD2 | 25192 |
| `eggs/DYNAROO/odd/sounds/DI_ODDD3.wav` | sounds | WAV/DI_ODDD3 | 20571 |
| `eggs/DYNAROO/odd/sounds/DI_PAIN1.wav` | sounds | WAV/DI_PAIN1 | 23652 |
| `eggs/DYNAROO/odd/sounds/DI_PAIN2.wav` | sounds | WAV/DI_PAIN2 | 24414 |
| `eggs/DYNAROO/odd/sounds/DI_PAIN3.wav` | sounds | WAV/DI_PAIN3 | 35208 |
| `eggs/DYNAROO/odd/sounds/DI_PAIN4.wav` | sounds | WAV/DI_PAIN4 | 14731 |
| `eggs/DYNAROO/odd/sounds/DI_PANT4.wav` | sounds | WAV/DI_PANT4 | 14164 |
| `eggs/DYNAROO/odd/sounds/DI_PANT5.wav` | sounds | WAV/DI_PANT5 | 11853 |
| `eggs/DYNAROO/odd/sounds/DI_PICK1.wav` | sounds | WAV/DI_PICK1 | 20863 |
| `eggs/DYNAROO/odd/sounds/DI_PICK2.wav` | sounds | WAV/DI_PICK2 | 14138 |
| `eggs/DYNAROO/odd/sounds/DI_PICK4.wav` | sounds | WAV/DI_PICK4 | 14193 |
| `eggs/DYNAROO/odd/sounds/DI_PLAY3.wav` | sounds | WAV/DI_PLAY3 | 14226 |
| `eggs/DYNAROO/odd/sounds/DI_PLAY4.wav` | sounds | WAV/DI_PLAY4 | 16323 |
| `eggs/DYNAROO/odd/sounds/DI_PLAY5.wav` | sounds | WAV/DI_PLAY5 | 24054 |
| `eggs/DYNAROO/odd/sounds/DI_PLES1.wav` | sounds | WAV/DI_PLES1 | 47691 |
| `eggs/DYNAROO/odd/sounds/DI_PLES2.wav` | sounds | WAV/DI_PLES2 | 40009 |
| `eggs/DYNAROO/odd/sounds/DI_PLES3.wav` | sounds | WAV/DI_PLES3 | 41902 |
| `eggs/DYNAROO/odd/sounds/DI_PONC2.wav` | sounds | WAV/DI_PONC2 | 27852 |
| `eggs/DYNAROO/odd/sounds/DI_PROU1.wav` | sounds | WAV/DI_PROU1 | 20009 |
| `eggs/DYNAROO/odd/sounds/DI_ROAR1.wav` | sounds | WAV/DI_ROAR1 | 26685 |
| `eggs/DYNAROO/odd/sounds/DI_ROAR2.wav` | sounds | WAV/DI_ROAR2 | 20409 |
| `eggs/DYNAROO/odd/sounds/DI_SADD1.wav` | sounds | WAV/DI_SADD1 | 19070 |
| `eggs/DYNAROO/odd/sounds/DI_SADD2.wav` | sounds | WAV/DI_SADD2 | 27185 |
| `eggs/DYNAROO/odd/sounds/DI_SADD3.wav` | sounds | WAV/DI_SADD3 | 20120 |
| `eggs/DYNAROO/odd/sounds/DI_SADD4.wav` | sounds | WAV/DI_SADD4 | 34094 |
| `eggs/DYNAROO/odd/sounds/DI_SADD5.wav` | sounds | WAV/DI_SADD5 | 38252 |
| `eggs/DYNAROO/odd/sounds/DI_SCRH1.wav` | sounds | WAV/DI_SCRH1 | 22354 |
| `eggs/DYNAROO/odd/sounds/DI_SCRH2.wav` | sounds | WAV/DI_SCRH2 | 27255 |
| `eggs/DYNAROO/odd/sounds/DI_SING1.wav` | sounds | WAV/DI_SING1 | 8143 |
| `eggs/DYNAROO/odd/sounds/DI_SING2.wav` | sounds | WAV/DI_SING2 | 12950 |
| `eggs/DYNAROO/odd/sounds/DI_SING3.wav` | sounds | WAV/DI_SING3 | 10280 |
| `eggs/DYNAROO/odd/sounds/DI_SING4.wav` | sounds | WAV/DI_SING4 | 10751 |
| `eggs/DYNAROO/odd/sounds/DI_SING5.wav` | sounds | WAV/DI_SING5 | 10188 |
| `eggs/DYNAROO/odd/sounds/DI_SING6.wav` | sounds | WAV/DI_SING6 | 10914 |
| `eggs/DYNAROO/odd/sounds/DI_SING7.wav` | sounds | WAV/DI_SING7 | 10815 |
| `eggs/DYNAROO/odd/sounds/DI_SING8.wav` | sounds | WAV/DI_SING8 | 10449 |
| `eggs/DYNAROO/odd/sounds/DI_SNEZ1.wav` | sounds | WAV/DI_SNEZ1 | 17645 |
| `eggs/DYNAROO/odd/sounds/DI_SNOO1.wav` | sounds | WAV/DI_SNOO1 | 24296 |
| `eggs/DYNAROO/odd/sounds/DI_SNOR1.wav` | sounds | WAV/DI_SNOR1 | 11045 |
| `eggs/DYNAROO/odd/sounds/DI_SNOR3.wav` | sounds | WAV/DI_SNOR3 | 21555 |
| `eggs/DYNAROO/odd/sounds/DI_SNOR4.wav` | sounds | WAV/DI_SNOR4 | 9264 |
| `eggs/DYNAROO/odd/sounds/DI_SNOR5.wav` | sounds | WAV/DI_SNOR5 | 15623 |
| `eggs/DYNAROO/odd/sounds/DI_SOBB1.wav` | sounds | WAV/DI_SOBB1 | 42546 |
| `eggs/DYNAROO/odd/sounds/DI_SOBB3.wav` | sounds | WAV/DI_SOBB3 | 16048 |
| `eggs/DYNAROO/odd/sounds/DI_STRG1.wav` | sounds | WAV/DI_STRG1 | 18841 |
| `eggs/DYNAROO/odd/sounds/DI_STRG3.wav` | sounds | WAV/DI_STRG3 | 17429 |
| `eggs/DYNAROO/odd/sounds/DI_STRL1.wav` | sounds | WAV/DI_STRL1 | 17758 |
| `eggs/DYNAROO/odd/sounds/DI_SURP1.wav` | sounds | WAV/DI_SURP1 | 17178 |
| `eggs/DYNAROO/odd/sounds/DI_SWAL1.wav` | sounds | WAV/DI_SWAL1 | 27936 |
| `eggs/DYNAROO/odd/sounds/DI_SWAT1.wav` | sounds | WAV/DI_SWAT1 | 22293 |
| `eggs/DYNAROO/odd/sounds/DI_SWAT2.wav` | sounds | WAV/DI_SWAT2 | 17698 |
| `eggs/DYNAROO/odd/sounds/DI_SWAT3.wav` | sounds | WAV/DI_SWAT3 | 21038 |
| `eggs/DYNAROO/odd/sounds/DI_TERR1.wav` | sounds | WAV/DI_TERR1 | 29106 |
| `eggs/DYNAROO/odd/sounds/DI_TERR2.wav` | sounds | WAV/DI_TERR2 | 25118 |
| `eggs/DYNAROO/odd/sounds/DI_TERR3.wav` | sounds | WAV/DI_TERR3 | 25488 |
| `eggs/DYNAROO/odd/sounds/DI_WHIN3.wav` | sounds | WAV/DI_WHIN3 | 21971 |
| `eggs/DYNAROO/odd/sounds/DI_WHIN4.wav` | sounds | WAV/DI_WHIN4 | 25008 |
| `eggs/DYNAROO/odd/sounds/DI_WRES1.wav` | sounds | WAV/DI_WRES1 | 12277 |
| `eggs/DYNAROO/odd/sounds/DI_WRES2.wav` | sounds | WAV/DI_WRES2 | 5700 |
| `eggs/DYNAROO/odd/sounds/DI_WRES3.wav` | sounds | WAV/DI_WRES3 | 8537 |
| `eggs/DYNAROO/odd/sounds/DI_YAWN1.wav` | sounds | WAV/DI_YAWN1 | 39860 |
| `eggs/DYNAROO/odd/sounds/DOG1.wav` | sounds | WAV/DOG1 | 6872 |
| `eggs/DYNAROO/odd/sounds/FROG1.wav` | sounds | WAV/FROG1 | 6276 |
| `eggs/DYNAROO/odd/sounds/RABBIT.wav` (same bytes as `eggs/102/odd/sounds/RABBIT.wav`) | sounds | WAV/RABBIT | 13420 |
| `eggs/DYNAROO/odd/strings.json` | strings | 6/4, 6/63 | 93 |
| `eggs/DYNAROO/odd/text/DI.def` | text | DEF/DI | 174 |
| `eggs/DYNAROO/odd/text/DI.inf` (same bytes as `common/base/text/DI.inf`) | text | INF/DI | 613 |
| `eggs/DYNAROO/odd/text/DI.sdb` | text | SDB/DI | 7501 |
| `eggs/DYNAROO/odd/text/DI.stb` | text | STB/DI | 443 |
| `eggs/DYNAROO/odd/text/DI.tag` (same bytes as `common/base/text/DI.tag`) | text | TAG/DI | 14 |
| `eggs/DYNAROO/odd/text/DI_SND.txt` | text | TXT/DI_SND | 8938 |
| `eggs/DYNAROO/odd/version/1.json` | version | 16/1 | 635 |
| `eggs/DYNAROO/odx/names/1.json` | names | 15/1 | 53 |
| `eggs/DYNAROO/odx/ne/headers.bin` | ne |  | 1024 |
| `eggs/DYNAROO/odx/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/DYNAROO/odx/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/DYNAROO/odx/strings.json` | strings | 6/4 | 17 |
| `eggs/DYNAROO/odx/text/DI.rdb` (same bytes as `eggs/DYNAROO/odd/text/DI.sdb`) | text | RDB/DI | 7501 |
| `eggs/DYNAROO/odx/version/1.json` | version | 16/1 | 638 |
| `eggs/GRINNZ/odd/filmstrips/GZ.json` | filmstrips | FLH/GZ | 3550 |
| `eggs/GRINNZ/odd/filmstrips/GZ.jxl` | filmstrips | FLM/GZ | 10918 |
| `eggs/GRINNZ/odd/lnz/FROG.lnz` | lnz | LNZ/FROG | 21088 |
| `eggs/GRINNZ/odd/lnz/GZ.lnz` | lnz | LNZ/GZ | 31698 |
| `eggs/GRINNZ/odd/lnz/GZ_SMALL.lnz` | lnz | LNZ/GZ_SMALL | 30421 |
| `eggs/GRINNZ/odd/lnz/KANGAROO.lnz` | lnz | LNZ/KANGAROO | 20470 |
| `eggs/GRINNZ/odd/lnz/PIG.lnz` | lnz | LNZ/PIG | 20658 |
| `eggs/GRINNZ/odd/names/1.json` | names | 15/1 | 5453 |
| `eggs/GRINNZ/odd/ne/headers.bin` | ne |  | 3072 |
| `eggs/GRINNZ/odd/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/GRINNZ/odd/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/GRINNZ/odd/scripts/GZ.json` | scripts | SCP/GZ | 342847 |
| `eggs/GRINNZ/odd/sounds/GZ_ANGR2.wav` | sounds | WAV/GZ_ANGR2 | 7532 |
| `eggs/GRINNZ/odd/sounds/GZ_ANGR3.wav` | sounds | WAV/GZ_ANGR3 | 17222 |
| `eggs/GRINNZ/odd/sounds/GZ_ANGR4.wav` | sounds | WAV/GZ_ANGR4 | 11716 |
| `eggs/GRINNZ/odd/sounds/GZ_ANGR5.wav` | sounds | WAV/GZ_ANGR5 | 6476 |
| `eggs/GRINNZ/odd/sounds/GZ_BARF1.wav` | sounds | WAV/GZ_BARF1 | 16472 |
| `eggs/GRINNZ/odd/sounds/GZ_BORD3.wav` | sounds | WAV/GZ_BORD3 | 11054 |
| `eggs/GRINNZ/odd/sounds/GZ_BURP.wav` | sounds | WAV/GZ_BURP | 9516 |
| `eggs/GRINNZ/odd/sounds/GZ_CURI1.wav` | sounds | WAV/GZ_CURI1 | 15224 |
| `eggs/GRINNZ/odd/sounds/GZ_CURI5.wav` | sounds | WAV/GZ_CURI5 | 14188 |
| `eggs/GRINNZ/odd/sounds/GZ_DELI1.wav` | sounds | WAV/GZ_DELI1 | 23126 |
| `eggs/GRINNZ/odd/sounds/GZ_DELI2.wav` | sounds | WAV/GZ_DELI2 | 24976 |
| `eggs/GRINNZ/odd/sounds/GZ_DELI3.wav` | sounds | WAV/GZ_DELI3 | 14412 |
| `eggs/GRINNZ/odd/sounds/GZ_DISG1.wav` | sounds | WAV/GZ_DISG1 | 13080 |
| `eggs/GRINNZ/odd/sounds/GZ_DISG2.wav` | sounds | WAV/GZ_DISG2 | 10146 |
| `eggs/GRINNZ/odd/sounds/GZ_DISG3.wav` | sounds | WAV/GZ_DISG3 | 15334 |
| `eggs/GRINNZ/odd/sounds/GZ_EATG1.wav` | sounds | WAV/GZ_EATG1 | 22638 |
| `eggs/GRINNZ/odd/sounds/GZ_EATG2.wav` | sounds | WAV/GZ_EATG2 | 10084 |
| `eggs/GRINNZ/odd/sounds/GZ_EATG3.wav` (same bytes as `eggs/GRINNZ/odd/sounds/GZ_EATG2.wav`) | sounds | WAV/GZ_EATG3 | 10084 |
| `eggs/GRINNZ/odd/sounds/GZ_EATS2.wav` | sounds | WAV/GZ_EATS2 | 6776 |
| `eggs/GRINNZ/odd/sounds/GZ_EATS3.wav` | sounds | WAV/GZ_EATS3 | 10351 |
| `eggs/GRINNZ/odd/sounds/GZ_EATS4.wav` | sounds | WAV/GZ_EATS4 | 11601 |
| `eggs/GRINNZ/odd/sounds/GZ_EATS6.wav` | sounds | WAV/GZ_EATS6 | 8038 |
| `eggs/GRINNZ/odd/sounds/GZ_EGGG1.wav` | sounds | WAV/GZ_EGGG1 | 13376 |
| `eggs/GRINNZ/odd/sounds/GZ_EGGG2.wav` | sounds | WAV/GZ_EGGG2 | 20038 |
| `eggs/GRINNZ/odd/sounds/GZ_EGIN1.wav` | sounds | WAV/GZ_EGIN1 | 30965 |
| `eggs/GRINNZ/odd/sounds/GZ_EGIN2.wav` | sounds | WAV/GZ_EGIN2 | 30965 |
| `eggs/GRINNZ/odd/sounds/GZ_EGOT1.wav` | sounds | WAV/GZ_EGOT1 | 28195 |
| `eggs/GRINNZ/odd/sounds/GZ_EGOT2.wav` | sounds | WAV/GZ_EGOT2 | 28195 |
| `eggs/GRINNZ/odd/sounds/GZ_FEAR1.wav` | sounds | WAV/GZ_FEAR1 | 9886 |
| `eggs/GRINNZ/odd/sounds/GZ_FEAR3.wav` | sounds | WAV/GZ_FEAR3 | 5022 |
| `eggs/GRINNZ/odd/sounds/GZ_FEAR4.wav` | sounds | WAV/GZ_FEAR4 | 4542 |
| `eggs/GRINNZ/odd/sounds/GZ_FEAR5.wav` | sounds | WAV/GZ_FEAR5 | 6850 |
| `eggs/GRINNZ/odd/sounds/GZ_FEAR6.wav` | sounds | WAV/GZ_FEAR6 | 6614 |
| `eggs/GRINNZ/odd/sounds/GZ_GIGL2.wav` | sounds | WAV/GZ_GIGL2 | 3228 |
| `eggs/GRINNZ/odd/sounds/GZ_GIGL3.wav` | sounds | WAV/GZ_GIGL3 | 11281 |
| `eggs/GRINNZ/odd/sounds/GZ_GIGL4.wav` | sounds | WAV/GZ_GIGL4 | 7420 |
| `eggs/GRINNZ/odd/sounds/GZ_GIGL5.wav` | sounds | WAV/GZ_GIGL5 | 7597 |
| `eggs/GRINNZ/odd/sounds/GZ_GIGL7.wav` | sounds | WAV/GZ_GIGL7 | 12696 |
| `eggs/GRINNZ/odd/sounds/GZ_GIGL8.wav` | sounds | WAV/GZ_GIGL8 | 10396 |
| `eggs/GRINNZ/odd/sounds/GZ_HICC1.wav` | sounds | WAV/GZ_HICC1 | 8745 |
| `eggs/GRINNZ/odd/sounds/GZ_HISS1.wav` | sounds | WAV/GZ_HISS1 | 16988 |
| `eggs/GRINNZ/odd/sounds/GZ_HOWL1.wav` | sounds | WAV/GZ_HOWL1 | 12516 |
| `eggs/GRINNZ/odd/sounds/GZ_HOWL2.wav` | sounds | WAV/GZ_HOWL2 | 4206 |
| `eggs/GRINNZ/odd/sounds/GZ_HOWL3.wav` | sounds | WAV/GZ_HOWL3 | 12242 |
| `eggs/GRINNZ/odd/sounds/GZ_HOWL4.wav` | sounds | WAV/GZ_HOWL4 | 13818 |
| `eggs/GRINNZ/odd/sounds/GZ_IDL10.wav` | sounds | WAV/GZ_IDL10 | 8460 |
| `eggs/GRINNZ/odd/sounds/GZ_IDL11.wav` | sounds | WAV/GZ_IDL11 | 7102 |
| `eggs/GRINNZ/odd/sounds/GZ_IDL13.wav` | sounds | WAV/GZ_IDL13 | 3144 |
| `eggs/GRINNZ/odd/sounds/GZ_IDL16.wav` | sounds | WAV/GZ_IDL16 | 2654 |
| `eggs/GRINNZ/odd/sounds/GZ_IDL18.wav` | sounds | WAV/GZ_IDL18 | 6088 |
| `eggs/GRINNZ/odd/sounds/GZ_IDL19.wav` | sounds | WAV/GZ_IDL19 | 11052 |
| `eggs/GRINNZ/odd/sounds/GZ_IDL26.wav` | sounds | WAV/GZ_IDL26 | 4140 |
| `eggs/GRINNZ/odd/sounds/GZ_IDL27.wav` | sounds | WAV/GZ_IDL27 | 6968 |
| `eggs/GRINNZ/odd/sounds/GZ_IDL28.wav` | sounds | WAV/GZ_IDL28 | 4168 |
| `eggs/GRINNZ/odd/sounds/GZ_IDL29.wav` | sounds | WAV/GZ_IDL29 | 8620 |
| `eggs/GRINNZ/odd/sounds/GZ_IDL31.wav` | sounds | WAV/GZ_IDL31 | 11116 |
| `eggs/GRINNZ/odd/sounds/GZ_IDL33.wav` | sounds | WAV/GZ_IDL33 | 16590 |
| `eggs/GRINNZ/odd/sounds/GZ_IDLE3.wav` | sounds | WAV/GZ_IDLE3 | 14008 |
| `eggs/GRINNZ/odd/sounds/GZ_IDLE8.wav` | sounds | WAV/GZ_IDLE8 | 7032 |
| `eggs/GRINNZ/odd/sounds/GZ_IDLE9.wav` | sounds | WAV/GZ_IDLE9 | 6912 |
| `eggs/GRINNZ/odd/sounds/GZ_LAFF1.wav` | sounds | WAV/GZ_LAFF1 | 9678 |
| `eggs/GRINNZ/odd/sounds/GZ_LAFF2.wav` (same bytes as `eggs/GRINNZ/odd/sounds/GZ_IDL10.wav`) | sounds | WAV/GZ_LAFF2 | 8460 |
| `eggs/GRINNZ/odd/sounds/GZ_LAFF3.wav` | sounds | WAV/GZ_LAFF3 | 7020 |
| `eggs/GRINNZ/odd/sounds/GZ_LAFF4.wav` | sounds | WAV/GZ_LAFF4 | 10796 |
| `eggs/GRINNZ/odd/sounds/GZ_LAFF6.wav` | sounds | WAV/GZ_LAFF6 | 6004 |
| `eggs/GRINNZ/odd/sounds/GZ_ODDD2.wav` | sounds | WAV/GZ_ODDD2 | 4656 |
| `eggs/GRINNZ/odd/sounds/GZ_ODDD3.wav` | sounds | WAV/GZ_ODDD3 | 6902 |
| `eggs/GRINNZ/odd/sounds/GZ_ODDD4.wav` | sounds | WAV/GZ_ODDD4 | 5830 |
| `eggs/GRINNZ/odd/sounds/GZ_ODDD5.wav` | sounds | WAV/GZ_ODDD5 | 5906 |
| `eggs/GRINNZ/odd/sounds/GZ_PAIN1.wav` (same bytes as `eggs/GRINNZ/odd/sounds/GZ_HOWL1.wav`) | sounds | WAV/GZ_PAIN1 | 12516 |
| `eggs/GRINNZ/odd/sounds/GZ_PAIN2.wav` | sounds | WAV/GZ_PAIN2 | 11036 |
| `eggs/GRINNZ/odd/sounds/GZ_PAIN3.wav` | sounds | WAV/GZ_PAIN3 | 5048 |
| `eggs/GRINNZ/odd/sounds/GZ_PAIN4.wav` | sounds | WAV/GZ_PAIN4 | 6774 |
| `eggs/GRINNZ/odd/sounds/GZ_PAIN5.wav` (same bytes as `eggs/GRINNZ/odd/sounds/GZ_HOWL1.wav`) | sounds | WAV/GZ_PAIN5 | 12516 |
| `eggs/GRINNZ/odd/sounds/GZ_PAIN8.wav` (same bytes as `eggs/GRINNZ/odd/sounds/GZ_PAIN2.wav`) | sounds | WAV/GZ_PAIN8 | 11036 |
| `eggs/GRINNZ/odd/sounds/GZ_PICK1.wav` | sounds | WAV/GZ_PICK1 | 6072 |
| `eggs/GRINNZ/odd/sounds/GZ_PICK2.wav` | sounds | WAV/GZ_PICK2 | 7308 |
| `eggs/GRINNZ/odd/sounds/GZ_PICK3.wav` | sounds | WAV/GZ_PICK3 | 3116 |
| `eggs/GRINNZ/odd/sounds/GZ_PLAY1.wav` (same bytes as `eggs/GRINNZ/odd/sounds/GZ_ANGR4.wav`) | sounds | WAV/GZ_PLAY1 | 11716 |
| `eggs/GRINNZ/odd/sounds/GZ_PLAY2.wav` | sounds | WAV/GZ_PLAY2 | 8764 |
| `eggs/GRINNZ/odd/sounds/GZ_PLAY3.wav` | sounds | WAV/GZ_PLAY3 | 6158 |
| `eggs/GRINNZ/odd/sounds/GZ_PLAY4.wav` | sounds | WAV/GZ_PLAY4 | 5448 |
| `eggs/GRINNZ/odd/sounds/GZ_PLAY5.wav` | sounds | WAV/GZ_PLAY5 | 4820 |
| `eggs/GRINNZ/odd/sounds/GZ_PLAY6.wav` | sounds | WAV/GZ_PLAY6 | 4140 |
| `eggs/GRINNZ/odd/sounds/GZ_PLES1.wav` (same bytes as `eggs/GRINNZ/odd/sounds/GZ_EGGG2.wav`) | sounds | WAV/GZ_PLES1 | 20038 |
| `eggs/GRINNZ/odd/sounds/GZ_PLES3.wav` | sounds | WAV/GZ_PLES3 | 2848 |
| `eggs/GRINNZ/odd/sounds/GZ_PLES4.wav` | sounds | WAV/GZ_PLES4 | 8504 |
| `eggs/GRINNZ/odd/sounds/GZ_PONC1.wav` | sounds | WAV/GZ_PONC1 | 10318 |
| `eggs/GRINNZ/odd/sounds/GZ_ROAR1.wav` | sounds | WAV/GZ_ROAR1 | 17964 |
| `eggs/GRINNZ/odd/sounds/GZ_ROAR2.wav` (same bytes as `eggs/GRINNZ/odd/sounds/GZ_PAIN2.wav`) | sounds | WAV/GZ_ROAR2 | 11036 |
| `eggs/GRINNZ/odd/sounds/GZ_SADD1.wav` | sounds | WAV/GZ_SADD1 | 17046 |
| `eggs/GRINNZ/odd/sounds/GZ_SADD3.wav` | sounds | WAV/GZ_SADD3 | 12193 |
| `eggs/GRINNZ/odd/sounds/GZ_SADD4.wav` | sounds | WAV/GZ_SADD4 | 7852 |
| `eggs/GRINNZ/odd/sounds/GZ_SADD5.wav` | sounds | WAV/GZ_SADD5 | 9762 |
| `eggs/GRINNZ/odd/sounds/GZ_SADD6.wav` | sounds | WAV/GZ_SADD6 | 9772 |
| `eggs/GRINNZ/odd/sounds/GZ_SADD7.wav` | sounds | WAV/GZ_SADD7 | 17978 |
| `eggs/GRINNZ/odd/sounds/GZ_SING1.wav` | sounds | WAV/GZ_SING1 | 4778 |
| `eggs/GRINNZ/odd/sounds/GZ_SING2.wav` | sounds | WAV/GZ_SING2 | 4504 |
| `eggs/GRINNZ/odd/sounds/GZ_SING3.wav` | sounds | WAV/GZ_SING3 | 3786 |
| `eggs/GRINNZ/odd/sounds/GZ_SING4.wav` | sounds | WAV/GZ_SING4 | 5944 |
| `eggs/GRINNZ/odd/sounds/GZ_SING5.wav` | sounds | WAV/GZ_SING5 | 5436 |
| `eggs/GRINNZ/odd/sounds/GZ_SING6.wav` | sounds | WAV/GZ_SING6 | 4394 |
| `eggs/GRINNZ/odd/sounds/GZ_SING7.wav` | sounds | WAV/GZ_SING7 | 15084 |
| `eggs/GRINNZ/odd/sounds/GZ_SNEZ1.wav` | sounds | WAV/GZ_SNEZ1 | 14401 |
| `eggs/GRINNZ/odd/sounds/GZ_SNEZ2.wav` | sounds | WAV/GZ_SNEZ2 | 11031 |
| `eggs/GRINNZ/odd/sounds/GZ_SNEZ3.wav` | sounds | WAV/GZ_SNEZ3 | 5550 |
| `eggs/GRINNZ/odd/sounds/GZ_SNOR1.wav` | sounds | WAV/GZ_SNOR1 | 40046 |
| `eggs/GRINNZ/odd/sounds/GZ_SNOR2.wav` | sounds | WAV/GZ_SNOR2 | 30124 |
| `eggs/GRINNZ/odd/sounds/GZ_SNOR3.wav` | sounds | WAV/GZ_SNOR3 | 12374 |
| `eggs/GRINNZ/odd/sounds/GZ_SNOR4.wav` | sounds | WAV/GZ_SNOR4 | 52344 |
| `eggs/GRINNZ/odd/sounds/GZ_SPEC2.wav` | sounds | WAV/GZ_SPEC2 | 7292 |
| `eggs/GRINNZ/odd/sounds/GZ_SPEC3.wav` | sounds | WAV/GZ_SPEC3 | 21176 |
| `eggs/GRINNZ/odd/sounds/GZ_SPEC4.wav` | sounds | WAV/GZ_SPEC4 | 3910 |
| `eggs/GRINNZ/odd/sounds/GZ_SPEC5.wav` | sounds | WAV/GZ_SPEC5 | 3391 |
| `eggs/GRINNZ/odd/sounds/GZ_STRL1.wav` | sounds | WAV/GZ_STRL1 | 3628 |
| `eggs/GRINNZ/odd/sounds/GZ_STRL2.wav` | sounds | WAV/GZ_STRL2 | 6072 |
| `eggs/GRINNZ/odd/sounds/GZ_STRL3.wav` | sounds | WAV/GZ_STRL3 | 8136 |
| `eggs/GRINNZ/odd/sounds/GZ_SWAL2.wav` | sounds | WAV/GZ_SWAL2 | 5816 |
| `eggs/GRINNZ/odd/sounds/GZ_SWAT1.wav` | sounds | WAV/GZ_SWAT1 | 8824 |
| `eggs/GRINNZ/odd/sounds/GZ_TERR1.wav` | sounds | WAV/GZ_TERR1 | 13166 |
| `eggs/GRINNZ/odd/sounds/GZ_TERR2.wav` | sounds | WAV/GZ_TERR2 | 13898 |
| `eggs/GRINNZ/odd/sounds/GZ_WHIN1.wav` | sounds | WAV/GZ_WHIN1 | 11692 |
| `eggs/GRINNZ/odd/sounds/GZ_WHIN2.wav` | sounds | WAV/GZ_WHIN2 | 8716 |
| `eggs/GRINNZ/odd/sounds/GZ_WRES1.wav` | sounds | WAV/GZ_WRES1 | 10412 |
| `eggs/GRINNZ/odd/sounds/GZ_WRES2.wav` | sounds | WAV/GZ_WRES2 | 9976 |
| `eggs/GRINNZ/odd/sounds/GZ_WRES3.wav` | sounds | WAV/GZ_WRES3 | 8120 |
| `eggs/GRINNZ/odd/sounds/GZ_YAWN1.wav` | sounds | WAV/GZ_YAWN1 | 15562 |
| `eggs/GRINNZ/odd/strings.json` | strings | 6/4 | 17 |
| `eggs/GRINNZ/odd/text/GZ.def` | text | DEF/GZ | 230 |
| `eggs/GRINNZ/odd/text/GZ.inf` | text | INF/GZ | 547 |
| `eggs/GRINNZ/odd/text/GZ.sdb` | text | SDB/GZ | 7040 |
| `eggs/GRINNZ/odd/text/GZ.stb` | text | STB/GZ | 533 |
| `eggs/GRINNZ/odd/text/GZ.tag` | text | TAG/GZ | 13 |
| `eggs/GRINNZ/odd/text/GZ_SND.txt` | text | TXT/GZ_SND | 9443 |
| `eggs/GRINNZ/odd/version/1.json` | version | 16/1 | 634 |
| `eggs/GRINNZ/odx/names/1.json` | names | 15/1 | 53 |
| `eggs/GRINNZ/odx/ne/headers.bin` | ne |  | 1024 |
| `eggs/GRINNZ/odx/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/GRINNZ/odx/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/GRINNZ/odx/strings.json` (same bytes as `eggs/GRINNZ/odd/strings.json`) | strings | 6/4 | 17 |
| `eggs/GRINNZ/odx/text/GZ.rdb` (same bytes as `eggs/GRINNZ/odd/text/GZ.sdb`) | text | RDB/GZ | 7040 |
| `eggs/GRINNZ/odx/version/1.json` (same bytes as `eggs/GRINNZ/odd/version/1.json`) | version | 16/1 | 634 |
| `eggs/HONKER/odd/bitmaps/COW2.jxl` (same bytes as `common/retail/bitmaps/COW2.jxl`) | bitmaps | BMP/COW2 | 1405 |
| `eggs/HONKER/odd/bitmaps/COW3.jxl` (same bytes as `common/retail/bitmaps/COW3.jxl`) | bitmaps | BMP/COW3 | 1474 |
| `eggs/HONKER/odd/bitmaps/FEATHERS.jxl` (same bytes as `common/retail/bitmaps/FEATHERS.jxl`) | bitmaps | BMP/FEATHERS | 2226 |
| `eggs/HONKER/odd/filmstrips/HK.json` | filmstrips | FLH/HK | 3339 |
| `eggs/HONKER/odd/filmstrips/HK.jxl` | filmstrips | FLM/HK | 12350 |
| `eggs/HONKER/odd/lnz/BIRD.lnz` (same bytes as `eggs/DYNAROO/odd/lnz/BIRD.lnz`) | lnz | LNZ/BIRD | 19198 |
| `eggs/HONKER/odd/lnz/COW.lnz` | lnz | LNZ/COW | 21328 |
| `eggs/HONKER/odd/lnz/COW2.lnz` | lnz | LNZ/COW2 | 6733 |
| `eggs/HONKER/odd/lnz/DUCK.lnz` | lnz | LNZ/DUCK | 19396 |
| `eggs/HONKER/odd/lnz/HK.lnz` (same bytes as `common/base/lnz/HK.lnz`) | lnz | LNZ/HK | 22135 |
| `eggs/HONKER/odd/lnz/HK_SMALL.lnz` | lnz | LNZ/HK_SMALL | 10744 |
| `eggs/HONKER/odd/lnz/HOMEBODY.lnz` | lnz | LNZ/HOMEBODY | 18941 |
| `eggs/HONKER/odd/lnz/PIG.lnz` (same bytes as `common/retail/lnz/PIG.lnz`) | lnz | LNZ/PIG | 18477 |
| `eggs/HONKER/odd/names/1.json` | names | 15/1 | 5492 |
| `eggs/HONKER/odd/ne/headers.bin` | ne |  | 3072 |
| `eggs/HONKER/odd/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/HONKER/odd/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/HONKER/odd/scripts/HK.json` | scripts | SCP/HK | 308802 |
| `eggs/HONKER/odd/sounds/BIRD2.wav` (same bytes as `eggs/DYNAROO/odd/sounds/BIRD2.wav`) | sounds | WAV/BIRD2 | 3176 |
| `eggs/HONKER/odd/sounds/CAT1.wav` | sounds | WAV/CAT1 | 17839 |
| `eggs/HONKER/odd/sounds/COW.wav` | sounds | WAV/COW | 24264 |
| `eggs/HONKER/odd/sounds/DUCK2.wav` (same bytes as `eggs/102/odd/sounds/DUCK2.wav`) | sounds | WAV/DUCK2 | 6514 |
| `eggs/HONKER/odd/sounds/HK_ANGR1.wav` | sounds | WAV/HK_ANGR1 | 18308 |
| `eggs/HONKER/odd/sounds/HK_ANGR2.wav` | sounds | WAV/HK_ANGR2 | 18815 |
| `eggs/HONKER/odd/sounds/HK_ANGR3.wav` | sounds | WAV/HK_ANGR3 | 6354 |
| `eggs/HONKER/odd/sounds/HK_ANGR4.wav` | sounds | WAV/HK_ANGR4 | 19282 |
| `eggs/HONKER/odd/sounds/HK_BARF1.wav` | sounds | WAV/HK_BARF1 | 22002 |
| `eggs/HONKER/odd/sounds/HK_BLND2.wav` | sounds | WAV/HK_BLND2 | 8679 |
| `eggs/HONKER/odd/sounds/HK_BLND3.wav` | sounds | WAV/HK_BLND3 | 7075 |
| `eggs/HONKER/odd/sounds/HK_BORE2.wav` | sounds | WAV/HK_BORE2 | 15015 |
| `eggs/HONKER/odd/sounds/HK_BURP2.wav` | sounds | WAV/HK_BURP2 | 14299 |
| `eggs/HONKER/odd/sounds/HK_CALL1.wav` | sounds | WAV/HK_CALL1 | 20344 |
| `eggs/HONKER/odd/sounds/HK_CURI1.wav` | sounds | WAV/HK_CURI1 | 4897 |
| `eggs/HONKER/odd/sounds/HK_DELI1.wav` | sounds | WAV/HK_DELI1 | 22799 |
| `eggs/HONKER/odd/sounds/HK_DELI2.wav` | sounds | WAV/HK_DELI2 | 22045 |
| `eggs/HONKER/odd/sounds/HK_DISG1.wav` | sounds | WAV/HK_DISG1 | 9474 |
| `eggs/HONKER/odd/sounds/HK_DISG2.wav` | sounds | WAV/HK_DISG2 | 13703 |
| `eggs/HONKER/odd/sounds/HK_EGGG2.wav` | sounds | WAV/HK_EGGG2 | 12332 |
| `eggs/HONKER/odd/sounds/HK_EGGG3.wav` | sounds | WAV/HK_EGGG3 | 15148 |
| `eggs/HONKER/odd/sounds/HK_EGIN1.wav` | sounds | WAV/HK_EGIN1 | 28195 |
| `eggs/HONKER/odd/sounds/HK_EGOT1.wav` | sounds | WAV/HK_EGOT1 | 44695 |
| `eggs/HONKER/odd/sounds/HK_EGOT2.wav` | sounds | WAV/HK_EGOT2 | 43418 |
| `eggs/HONKER/odd/sounds/HK_FEAR1.wav` | sounds | WAV/HK_FEAR1 | 7463 |
| `eggs/HONKER/odd/sounds/HK_FEAR2.wav` | sounds | WAV/HK_FEAR2 | 5328 |
| `eggs/HONKER/odd/sounds/HK_FEAR3.wav` | sounds | WAV/HK_FEAR3 | 15000 |
| `eggs/HONKER/odd/sounds/HK_FEAR5.wav` | sounds | WAV/HK_FEAR5 | 12915 |
| `eggs/HONKER/odd/sounds/HK_FEAR6.wav` | sounds | WAV/HK_FEAR6 | 18217 |
| `eggs/HONKER/odd/sounds/HK_FEAR7.wav` | sounds | WAV/HK_FEAR7 | 15095 |
| `eggs/HONKER/odd/sounds/HK_GIGL1.wav` | sounds | WAV/HK_GIGL1 | 10268 |
| `eggs/HONKER/odd/sounds/HK_GIGL2.wav` | sounds | WAV/HK_GIGL2 | 11226 |
| `eggs/HONKER/odd/sounds/HK_GIGL3.wav` | sounds | WAV/HK_GIGL3 | 15353 |
| `eggs/HONKER/odd/sounds/HK_GIGL4.wav` | sounds | WAV/HK_GIGL4 | 22537 |
| `eggs/HONKER/odd/sounds/HK_GIGL5.wav` | sounds | WAV/HK_GIGL5 | 12073 |
| `eggs/HONKER/odd/sounds/HK_GIGL8.wav` | sounds | WAV/HK_GIGL8 | 21256 |
| `eggs/HONKER/odd/sounds/HK_GROS1.wav` | sounds | WAV/HK_GROS1 | 19099 |
| `eggs/HONKER/odd/sounds/HK_HICC1.wav` | sounds | WAV/HK_HICC1 | 11516 |
| `eggs/HONKER/odd/sounds/HK_HISS1.wav` | sounds | WAV/HK_HISS1 | 19391 |
| `eggs/HONKER/odd/sounds/HK_HISS2.wav` | sounds | WAV/HK_HISS2 | 33068 |
| `eggs/HONKER/odd/sounds/HK_HNGR1.wav` | sounds | WAV/HK_HNGR1 | 13401 |
| `eggs/HONKER/odd/sounds/HK_HNGR3.wav` | sounds | WAV/HK_HNGR3 | 16857 |
| `eggs/HONKER/odd/sounds/HK_HOWL1.wav` | sounds | WAV/HK_HOWL1 | 21178 |
| `eggs/HONKER/odd/sounds/HK_HOWL2.wav` | sounds | WAV/HK_HOWL2 | 28849 |
| `eggs/HONKER/odd/sounds/HK_HUHH1.wav` | sounds | WAV/HK_HUHH1 | 8090 |
| `eggs/HONKER/odd/sounds/HK_IDL10.wav` | sounds | WAV/HK_IDL10 | 18350 |
| `eggs/HONKER/odd/sounds/HK_IDL12.wav` | sounds | WAV/HK_IDL12 | 10647 |
| `eggs/HONKER/odd/sounds/HK_IDL13.wav` | sounds | WAV/HK_IDL13 | 7716 |
| `eggs/HONKER/odd/sounds/HK_IDLE1.wav` | sounds | WAV/HK_IDLE1 | 4717 |
| `eggs/HONKER/odd/sounds/HK_IDLE3.wav` | sounds | WAV/HK_IDLE3 | 18673 |
| `eggs/HONKER/odd/sounds/HK_IDLE5.wav` | sounds | WAV/HK_IDLE5 | 23201 |
| `eggs/HONKER/odd/sounds/HK_IDLE6.wav` | sounds | WAV/HK_IDLE6 | 11598 |
| `eggs/HONKER/odd/sounds/HK_IDLE7.wav` | sounds | WAV/HK_IDLE7 | 5707 |
| `eggs/HONKER/odd/sounds/HK_IDLE9.wav` | sounds | WAV/HK_IDLE9 | 20924 |
| `eggs/HONKER/odd/sounds/HK_JUMP1.wav` | sounds | WAV/HK_JUMP1 | 20619 |
| `eggs/HONKER/odd/sounds/HK_LAFF1.wav` | sounds | WAV/HK_LAFF1 | 19767 |
| `eggs/HONKER/odd/sounds/HK_LAFF2.wav` | sounds | WAV/HK_LAFF2 | 12219 |
| `eggs/HONKER/odd/sounds/HK_LAFF3.wav` | sounds | WAV/HK_LAFF3 | 14775 |
| `eggs/HONKER/odd/sounds/HK_LAFF4.wav` | sounds | WAV/HK_LAFF4 | 19159 |
| `eggs/HONKER/odd/sounds/HK_LAFF5.wav` | sounds | WAV/HK_LAFF5 | 32429 |
| `eggs/HONKER/odd/sounds/HK_LAFF6.wav` | sounds | WAV/HK_LAFF6 | 9662 |
| `eggs/HONKER/odd/sounds/HK_ODDD1.wav` | sounds | WAV/HK_ODDD1 | 19732 |
| `eggs/HONKER/odd/sounds/HK_ODDD3.wav` | sounds | WAV/HK_ODDD3 | 26290 |
| `eggs/HONKER/odd/sounds/HK_ODDD4.wav` | sounds | WAV/HK_ODDD4 | 27964 |
| `eggs/HONKER/odd/sounds/HK_ODDD5.wav` | sounds | WAV/HK_ODDD5 | 25044 |
| `eggs/HONKER/odd/sounds/HK_PAIN1.wav` | sounds | WAV/HK_PAIN1 | 17698 |
| `eggs/HONKER/odd/sounds/HK_PAIN2.wav` | sounds | WAV/HK_PAIN2 | 9385 |
| `eggs/HONKER/odd/sounds/HK_PAIN3.wav` | sounds | WAV/HK_PAIN3 | 19149 |
| `eggs/HONKER/odd/sounds/HK_PAIN4.wav` | sounds | WAV/HK_PAIN4 | 9814 |
| `eggs/HONKER/odd/sounds/HK_PAIN5.wav` | sounds | WAV/HK_PAIN5 | 7163 |
| `eggs/HONKER/odd/sounds/HK_PICK1.wav` | sounds | WAV/HK_PICK1 | 11856 |
| `eggs/HONKER/odd/sounds/HK_PICK2.wav` | sounds | WAV/HK_PICK2 | 6962 |
| `eggs/HONKER/odd/sounds/HK_PICK3.wav` | sounds | WAV/HK_PICK3 | 8409 |
| `eggs/HONKER/odd/sounds/HK_PLAY1.wav` | sounds | WAV/HK_PLAY1 | 4732 |
| `eggs/HONKER/odd/sounds/HK_PLAY2.wav` | sounds | WAV/HK_PLAY2 | 16296 |
| `eggs/HONKER/odd/sounds/HK_PLES1.wav` | sounds | WAV/HK_PLES1 | 21163 |
| `eggs/HONKER/odd/sounds/HK_PLES3.wav` | sounds | WAV/HK_PLES3 | 23566 |
| `eggs/HONKER/odd/sounds/HK_PLES4.wav` | sounds | WAV/HK_PLES4 | 23265 |
| `eggs/HONKER/odd/sounds/HK_PONC1.wav` | sounds | WAV/HK_PONC1 | 17094 |
| `eggs/HONKER/odd/sounds/HK_PROU1.wav` | sounds | WAV/HK_PROU1 | 21575 |
| `eggs/HONKER/odd/sounds/HK_ROAR1.wav` | sounds | WAV/HK_ROAR1 | 11708 |
| `eggs/HONKER/odd/sounds/HK_ROAR2.wav` | sounds | WAV/HK_ROAR2 | 19204 |
| `eggs/HONKER/odd/sounds/HK_SADD1.wav` | sounds | WAV/HK_SADD1 | 24353 |
| `eggs/HONKER/odd/sounds/HK_SADD2.wav` | sounds | WAV/HK_SADD2 | 21784 |
| `eggs/HONKER/odd/sounds/HK_SADD3.wav` | sounds | WAV/HK_SADD3 | 29557 |
| `eggs/HONKER/odd/sounds/HK_SADD4.wav` | sounds | WAV/HK_SADD4 | 11865 |
| `eggs/HONKER/odd/sounds/HK_SADD5.wav` | sounds | WAV/HK_SADD5 | 17842 |
| `eggs/HONKER/odd/sounds/HK_SADD6.wav` | sounds | WAV/HK_SADD6 | 16391 |
| `eggs/HONKER/odd/sounds/HK_SCRH1.wav` | sounds | WAV/HK_SCRH1 | 21051 |
| `eggs/HONKER/odd/sounds/HK_SCRH2.wav` | sounds | WAV/HK_SCRH2 | 38203 |
| `eggs/HONKER/odd/sounds/HK_SING1.wav` | sounds | WAV/HK_SING1 | 5233 |
| `eggs/HONKER/odd/sounds/HK_SING2.wav` | sounds | WAV/HK_SING2 | 3884 |
| `eggs/HONKER/odd/sounds/HK_SING3.wav` | sounds | WAV/HK_SING3 | 4268 |
| `eggs/HONKER/odd/sounds/HK_SING4.wav` | sounds | WAV/HK_SING4 | 4140 |
| `eggs/HONKER/odd/sounds/HK_SING5.wav` | sounds | WAV/HK_SING5 | 4140 |
| `eggs/HONKER/odd/sounds/HK_SING6.wav` | sounds | WAV/HK_SING6 | 5205 |
| `eggs/HONKER/odd/sounds/HK_SING7.wav` | sounds | WAV/HK_SING7 | 4603 |
| `eggs/HONKER/odd/sounds/HK_SNEZ1.wav` | sounds | WAV/HK_SNEZ1 | 22131 |
| `eggs/HONKER/odd/sounds/HK_SNOO1.wav` | sounds | WAV/HK_SNOO1 | 17099 |
| `eggs/HONKER/odd/sounds/HK_SNOR1.wav` | sounds | WAV/HK_SNOR1 | 12469 |
| `eggs/HONKER/odd/sounds/HK_SNOR2.wav` | sounds | WAV/HK_SNOR2 | 10796 |
| `eggs/HONKER/odd/sounds/HK_SNOR3.wav` | sounds | WAV/HK_SNOR3 | 12805 |
| `eggs/HONKER/odd/sounds/HK_SNOR4.wav` | sounds | WAV/HK_SNOR4 | 10622 |
| `eggs/HONKER/odd/sounds/HK_SOBB3.wav` | sounds | WAV/HK_SOBB3 | 23055 |
| `eggs/HONKER/odd/sounds/HK_SOBB4.wav` | sounds | WAV/HK_SOBB4 | 18865 |
| `eggs/HONKER/odd/sounds/HK_STRG1.wav` | sounds | WAV/HK_STRG1 | 12189 |
| `eggs/HONKER/odd/sounds/HK_STRG3.wav` | sounds | WAV/HK_STRG3 | 17389 |
| `eggs/HONKER/odd/sounds/HK_STRL1.wav` | sounds | WAV/HK_STRL1 | 6207 |
| `eggs/HONKER/odd/sounds/HK_STRL2.wav` | sounds | WAV/HK_STRL2 | 6605 |
| `eggs/HONKER/odd/sounds/HK_SWAT2.wav` | sounds | WAV/HK_SWAT2 | 4105 |
| `eggs/HONKER/odd/sounds/HK_SWAT3.wav` | sounds | WAV/HK_SWAT3 | 7684 |
| `eggs/HONKER/odd/sounds/HK_SWAT4.wav` | sounds | WAV/HK_SWAT4 | 10076 |
| `eggs/HONKER/odd/sounds/HK_SWAT5.wav` | sounds | WAV/HK_SWAT5 | 5754 |
| `eggs/HONKER/odd/sounds/HK_TERR1.wav` | sounds | WAV/HK_TERR1 | 38339 |
| `eggs/HONKER/odd/sounds/HK_TERR2.wav` | sounds | WAV/HK_TERR2 | 34670 |
| `eggs/HONKER/odd/sounds/HK_WHIN1.wav` | sounds | WAV/HK_WHIN1 | 25721 |
| `eggs/HONKER/odd/sounds/HK_WHIN3.wav` | sounds | WAV/HK_WHIN3 | 16405 |
| `eggs/HONKER/odd/sounds/HK_WRES1.wav` | sounds | WAV/HK_WRES1 | 4780 |
| `eggs/HONKER/odd/sounds/HK_WRES2.wav` | sounds | WAV/HK_WRES2 | 4590 |
| `eggs/HONKER/odd/sounds/HK_WRES3.wav` | sounds | WAV/HK_WRES3 | 9644 |
| `eggs/HONKER/odd/sounds/HK_WRES4.wav` | sounds | WAV/HK_WRES4 | 6247 |
| `eggs/HONKER/odd/sounds/HK_YAWN3.wav` | sounds | WAV/HK_YAWN3 | 19472 |
| `eggs/HONKER/odd/sounds/PIG1.wav` (same bytes as `common/retail/sounds/PIG1.wav`) | sounds | WAV/PIG1 | 16584 |
| `eggs/HONKER/odd/strings.json` | strings | 6/4, 6/63 | 87 |
| `eggs/HONKER/odd/text/HK.def` | text | DEF/HK | 168 |
| `eggs/HONKER/odd/text/HK.inf` (same bytes as `common/base/text/HK.inf`) | text | INF/HK | 569 |
| `eggs/HONKER/odd/text/HK.sdb` | text | SDB/HK | 7387 |
| `eggs/HONKER/odd/text/HK.stb` | text | STB/HK | 450 |
| `eggs/HONKER/odd/text/HK.tag` (same bytes as `common/base/text/HK.tag`) | text | TAG/HK | 13 |
| `eggs/HONKER/odd/text/HK_SND.txt` | text | TXT/HK_SND | 8748 |
| `eggs/HONKER/odd/version/1.json` (same bytes as `eggs/DYNAROO/odd/version/1.json`) | version | 16/1 | 635 |
| `eggs/HONKER/odx/names/1.json` | names | 15/1 | 53 |
| `eggs/HONKER/odx/ne/headers.bin` | ne |  | 1024 |
| `eggs/HONKER/odx/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/HONKER/odx/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/HONKER/odx/strings.json` | strings | 6/4 | 17 |
| `eggs/HONKER/odx/text/HK.rdb` (same bytes as `eggs/HONKER/odd/text/HK.sdb`) | text | RDB/HK | 7387 |
| `eggs/HONKER/odx/version/1.json` (same bytes as `eggs/DYNAROO/odx/version/1.json`) | version | 16/1 | 638 |
| `eggs/JESTER/odd/animations/ODD.bhd` | animations | BHD/ODD | 48798 |
| `eggs/JESTER/odd/animations/ODD10.bdt` | animations | BDT/ODD10 | 10129 |
| `eggs/JESTER/odd/animations/ODD339.bdt` | animations | BDT/ODD339 | 34729 |
| `eggs/JESTER/odd/animations/ODD340.bdt` (same bytes as `common/base/animations/GRUB5.bdt`) | animations | BDT/ODD340 | 79 |
| `eggs/JESTER/odd/bitmaps/EIGHTBAL.jxl` | bitmaps | BMP/EIGHTBAL | 404 |
| `eggs/JESTER/odd/bitmaps/EYE.jxl` | bitmaps | BMP/EYE | 275 |
| `eggs/JESTER/odd/bitmaps/HAPPY.jxl` | bitmaps | BMP/HAPPY | 107 |
| `eggs/JESTER/odd/bitmaps/SAD.jxl` | bitmaps | BMP/SAD | 123 |
| `eggs/JESTER/odd/filmstrips/JE.json` | filmstrips | FLH/JE | 3339 |
| `eggs/JESTER/odd/filmstrips/JE.jxl` | filmstrips | FLM/JE | 13284 |
| `eggs/JESTER/odd/lnz/FUTURE10.lnz` | lnz | LNZ/FUTURE10 | 26796 |
| `eggs/JESTER/odd/lnz/FUTURE11.lnz` | lnz | LNZ/FUTURE11 | 26781 |
| `eggs/JESTER/odd/lnz/FUTURE12.lnz` | lnz | LNZ/FUTURE12 | 26622 |
| `eggs/JESTER/odd/lnz/FUTURE13.lnz` | lnz | LNZ/FUTURE13 | 26870 |
| `eggs/JESTER/odd/lnz/FUTURE14.lnz` | lnz | LNZ/FUTURE14 | 26739 |
| `eggs/JESTER/odd/lnz/JE.lnz` | lnz | LNZ/JE | 28533 |
| `eggs/JESTER/odd/lnz/JE_SMALL.lnz` | lnz | LNZ/JE_SMALL | 26784 |
| `eggs/JESTER/odd/names/1.json` | names | 15/1 | 4931 |
| `eggs/JESTER/odd/ne/headers.bin` | ne |  | 3072 |
| `eggs/JESTER/odd/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/JESTER/odd/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/JESTER/odd/scripts/JE.json` | scripts | SCP/JE | 313679 |
| `eggs/JESTER/odd/sounds/AE_SING2.wav` | sounds | WAV/AE_SING2 | 13892 |
| `eggs/JESTER/odd/sounds/DI_GIGL4.wav` (same bytes as `eggs/DYNAROO/odd/sounds/DI_GIGL4.wav`) | sounds | WAV/DI_GIGL4 | 11347 |
| `eggs/JESTER/odd/sounds/HK_IDLE1.wav` (same bytes as `eggs/HONKER/odd/sounds/HK_IDLE1.wav`) | sounds | WAV/HK_IDLE1 | 4717 |
| `eggs/JESTER/odd/sounds/JE_ANGR3.wav` | sounds | WAV/JE_ANGR3 | 17837 |
| `eggs/JESTER/odd/sounds/JE_BARF1.wav` | sounds | WAV/JE_BARF1 | 30433 |
| `eggs/JESTER/odd/sounds/JE_BLND1.wav` | sounds | WAV/JE_BLND1 | 9606 |
| `eggs/JESTER/odd/sounds/JE_BLND2.wav` | sounds | WAV/JE_BLND2 | 8157 |
| `eggs/JESTER/odd/sounds/JE_BORE1.wav` | sounds | WAV/JE_BORE1 | 11905 |
| `eggs/JESTER/odd/sounds/JE_BURP1.wav` | sounds | WAV/JE_BURP1 | 6773 |
| `eggs/JESTER/odd/sounds/JE_CALL1.wav` | sounds | WAV/JE_CALL1 | 14030 |
| `eggs/JESTER/odd/sounds/JE_CURI1.wav` | sounds | WAV/JE_CURI1 | 11972 |
| `eggs/JESTER/odd/sounds/JE_DELI1.wav` | sounds | WAV/JE_DELI1 | 30569 |
| `eggs/JESTER/odd/sounds/JE_DELI2.wav` | sounds | WAV/JE_DELI2 | 37420 |
| `eggs/JESTER/odd/sounds/JE_EATS1.wav` | sounds | WAV/JE_EATS1 | 17214 |
| `eggs/JESTER/odd/sounds/JE_EATS2.wav` | sounds | WAV/JE_EATS2 | 22938 |
| `eggs/JESTER/odd/sounds/JE_EGGG2.wav` | sounds | WAV/JE_EGGG2 | 9409 |
| `eggs/JESTER/odd/sounds/JE_EGIN1.wav` | sounds | WAV/JE_EGIN1 | 30965 |
| `eggs/JESTER/odd/sounds/JE_EGOT1.wav` | sounds | WAV/JE_EGOT1 | 28195 |
| `eggs/JESTER/odd/sounds/JE_FEAR1.wav` | sounds | WAV/JE_FEAR1 | 12244 |
| `eggs/JESTER/odd/sounds/JE_FEAR2.wav` | sounds | WAV/JE_FEAR2 | 13679 |
| `eggs/JESTER/odd/sounds/JE_FEAR3.wav` | sounds | WAV/JE_FEAR3 | 12070 |
| `eggs/JESTER/odd/sounds/JE_FEAR4.wav` | sounds | WAV/JE_FEAR4 | 11667 |
| `eggs/JESTER/odd/sounds/JE_GIGL1.wav` | sounds | WAV/JE_GIGL1 | 24418 |
| `eggs/JESTER/odd/sounds/JE_GIGL2.wav` | sounds | WAV/JE_GIGL2 | 15888 |
| `eggs/JESTER/odd/sounds/JE_GIGL3.wav` | sounds | WAV/JE_GIGL3 | 15264 |
| `eggs/JESTER/odd/sounds/JE_GIGL5.wav` | sounds | WAV/JE_GIGL5 | 13684 |
| `eggs/JESTER/odd/sounds/JE_GIGL6.wav` | sounds | WAV/JE_GIGL6 | 16428 |
| `eggs/JESTER/odd/sounds/JE_GIGL7.wav` | sounds | WAV/JE_GIGL7 | 14872 |
| `eggs/JESTER/odd/sounds/JE_GROS1.wav` | sounds | WAV/JE_GROS1 | 23791 |
| `eggs/JESTER/odd/sounds/JE_HICC1.wav` | sounds | WAV/JE_HICC1 | 9034 |
| `eggs/JESTER/odd/sounds/JE_HOWL1.wav` | sounds | WAV/JE_HOWL1 | 37797 |
| `eggs/JESTER/odd/sounds/JE_HOWL2.wav` | sounds | WAV/JE_HOWL2 | 39292 |
| `eggs/JESTER/odd/sounds/JE_HUHH1.wav` | sounds | WAV/JE_HUHH1 | 10172 |
| `eggs/JESTER/odd/sounds/JE_IDL10.wav` | sounds | WAV/JE_IDL10 | 15519 |
| `eggs/JESTER/odd/sounds/JE_IDL11.wav` | sounds | WAV/JE_IDL11 | 20664 |
| `eggs/JESTER/odd/sounds/JE_IDLE1.wav` | sounds | WAV/JE_IDLE1 | 18951 |
| `eggs/JESTER/odd/sounds/JE_IDLE3.wav` | sounds | WAV/JE_IDLE3 | 16297 |
| `eggs/JESTER/odd/sounds/JE_IDLE5.wav` | sounds | WAV/JE_IDLE5 | 12427 |
| `eggs/JESTER/odd/sounds/JE_IDLE6.wav` | sounds | WAV/JE_IDLE6 | 12641 |
| `eggs/JESTER/odd/sounds/JE_IDLE7.wav` | sounds | WAV/JE_IDLE7 | 10981 |
| `eggs/JESTER/odd/sounds/JE_IDLE8.wav` | sounds | WAV/JE_IDLE8 | 17490 |
| `eggs/JESTER/odd/sounds/JE_IDLE9.wav` | sounds | WAV/JE_IDLE9 | 21813 |
| `eggs/JESTER/odd/sounds/JE_LAFF1.wav` | sounds | WAV/JE_LAFF1 | 27552 |
| `eggs/JESTER/odd/sounds/JE_LAFF2.wav` | sounds | WAV/JE_LAFF2 | 22281 |
| `eggs/JESTER/odd/sounds/JE_LAFF3.wav` | sounds | WAV/JE_LAFF3 | 18153 |
| `eggs/JESTER/odd/sounds/JE_LAFF4.wav` | sounds | WAV/JE_LAFF4 | 22429 |
| `eggs/JESTER/odd/sounds/JE_LAFF5.wav` | sounds | WAV/JE_LAFF5 | 18164 |
| `eggs/JESTER/odd/sounds/JE_ODDD4.wav` | sounds | WAV/JE_ODDD4 | 34262 |
| `eggs/JESTER/odd/sounds/JE_ODDD6.wav` | sounds | WAV/JE_ODDD6 | 33759 |
| `eggs/JESTER/odd/sounds/JE_ODDD7.wav` | sounds | WAV/JE_ODDD7 | 21958 |
| `eggs/JESTER/odd/sounds/JE_ODDD8.wav` | sounds | WAV/JE_ODDD8 | 20594 |
| `eggs/JESTER/odd/sounds/JE_PAIN2.wav` | sounds | WAV/JE_PAIN2 | 13113 |
| `eggs/JESTER/odd/sounds/JE_PAIN3.wav` | sounds | WAV/JE_PAIN3 | 14652 |
| `eggs/JESTER/odd/sounds/JE_PAIN4.wav` | sounds | WAV/JE_PAIN4 | 12501 |
| `eggs/JESTER/odd/sounds/JE_PICK1.wav` | sounds | WAV/JE_PICK1 | 8382 |
| `eggs/JESTER/odd/sounds/JE_PICK2.wav` | sounds | WAV/JE_PICK2 | 7909 |
| `eggs/JESTER/odd/sounds/JE_PLAY2.wav` | sounds | WAV/JE_PLAY2 | 15403 |
| `eggs/JESTER/odd/sounds/JE_PLAY3.wav` | sounds | WAV/JE_PLAY3 | 7917 |
| `eggs/JESTER/odd/sounds/JE_PLAY4.wav` | sounds | WAV/JE_PLAY4 | 19825 |
| `eggs/JESTER/odd/sounds/JE_PLES1.wav` | sounds | WAV/JE_PLES1 | 31989 |
| `eggs/JESTER/odd/sounds/JE_PLES5.wav` | sounds | WAV/JE_PLES5 | 26824 |
| `eggs/JESTER/odd/sounds/JE_PONC1.wav` | sounds | WAV/JE_PONC1 | 19477 |
| `eggs/JESTER/odd/sounds/JE_PROU1.wav` | sounds | WAV/JE_PROU1 | 42017 |
| `eggs/JESTER/odd/sounds/JE_ROAR1.wav` | sounds | WAV/JE_ROAR1 | 28644 |
| `eggs/JESTER/odd/sounds/JE_ROAR2.wav` | sounds | WAV/JE_ROAR2 | 30543 |
| `eggs/JESTER/odd/sounds/JE_SADD1.wav` | sounds | WAV/JE_SADD1 | 17557 |
| `eggs/JESTER/odd/sounds/JE_SADD2.wav` | sounds | WAV/JE_SADD2 | 27326 |
| `eggs/JESTER/odd/sounds/JE_SADD3.wav` | sounds | WAV/JE_SADD3 | 22225 |
| `eggs/JESTER/odd/sounds/JE_SADD4.wav` | sounds | WAV/JE_SADD4 | 17166 |
| `eggs/JESTER/odd/sounds/JE_SCRH1.wav` | sounds | WAV/JE_SCRH1 | 11876 |
| `eggs/JESTER/odd/sounds/JE_SCRH2.wav` | sounds | WAV/JE_SCRH2 | 20600 |
| `eggs/JESTER/odd/sounds/JE_SING1.wav` | sounds | WAV/JE_SING1 | 11215 |
| `eggs/JESTER/odd/sounds/JE_SING2.wav` | sounds | WAV/JE_SING2 | 11302 |
| `eggs/JESTER/odd/sounds/JE_SING3.wav` | sounds | WAV/JE_SING3 | 11193 |
| `eggs/JESTER/odd/sounds/JE_SING4.wav` | sounds | WAV/JE_SING4 | 8842 |
| `eggs/JESTER/odd/sounds/JE_SING5.wav` | sounds | WAV/JE_SING5 | 8840 |
| `eggs/JESTER/odd/sounds/JE_SNEZ1.wav` | sounds | WAV/JE_SNEZ1 | 17207 |
| `eggs/JESTER/odd/sounds/JE_SNOO1.wav` | sounds | WAV/JE_SNOO1 | 19673 |
| `eggs/JESTER/odd/sounds/JE_SNOR7.wav` | sounds | WAV/JE_SNOR7 | 25550 |
| `eggs/JESTER/odd/sounds/JE_SNOR8.wav` | sounds | WAV/JE_SNOR8 | 25264 |
| `eggs/JESTER/odd/sounds/JE_SNOR9.wav` | sounds | WAV/JE_SNOR9 | 26290 |
| `eggs/JESTER/odd/sounds/JE_SOBB1.wav` | sounds | WAV/JE_SOBB1 | 28651 |
| `eggs/JESTER/odd/sounds/JE_SOBB2.wav` | sounds | WAV/JE_SOBB2 | 20790 |
| `eggs/JESTER/odd/sounds/JE_STRG1.wav` | sounds | WAV/JE_STRG1 | 5237 |
| `eggs/JESTER/odd/sounds/JE_STRG4.wav` | sounds | WAV/JE_STRG4 | 8405 |
| `eggs/JESTER/odd/sounds/JE_STRL1.wav` | sounds | WAV/JE_STRL1 | 8110 |
| `eggs/JESTER/odd/sounds/JE_SURP2.wav` | sounds | WAV/JE_SURP2 | 11738 |
| `eggs/JESTER/odd/sounds/JE_SWAT1.wav` | sounds | WAV/JE_SWAT1 | 5144 |
| `eggs/JESTER/odd/sounds/JE_SWAT2.wav` | sounds | WAV/JE_SWAT2 | 6185 |
| `eggs/JESTER/odd/sounds/JE_SWAT3.wav` | sounds | WAV/JE_SWAT3 | 7180 |
| `eggs/JESTER/odd/sounds/JE_TERR1.wav` | sounds | WAV/JE_TERR1 | 18368 |
| `eggs/JESTER/odd/sounds/JE_TERR2.wav` | sounds | WAV/JE_TERR2 | 24459 |
| `eggs/JESTER/odd/sounds/JE_WHIN2.wav` | sounds | WAV/JE_WHIN2 | 32832 |
| `eggs/JESTER/odd/sounds/JE_WHIN3.wav` | sounds | WAV/JE_WHIN3 | 10102 |
| `eggs/JESTER/odd/sounds/JE_WRES1.wav` | sounds | WAV/JE_WRES1 | 11789 |
| `eggs/JESTER/odd/sounds/JE_WRES2.wav` | sounds | WAV/JE_WRES2 | 6551 |
| `eggs/JESTER/odd/sounds/JE_WRES3.wav` | sounds | WAV/JE_WRES3 | 10135 |
| `eggs/JESTER/odd/sounds/JE_WRES4.wav` | sounds | WAV/JE_WRES4 | 12568 |
| `eggs/JESTER/odd/sounds/JE_XTRA1.wav` | sounds | WAV/JE_XTRA1 | 11872 |
| `eggs/JESTER/odd/sounds/JE_XTRA2.wav` | sounds | WAV/JE_XTRA2 | 6686 |
| `eggs/JESTER/odd/sounds/JE_XTRA3.wav` | sounds | WAV/JE_XTRA3 | 5406 |
| `eggs/JESTER/odd/sounds/JE_XTRA4.wav` | sounds | WAV/JE_XTRA4 | 8860 |
| `eggs/JESTER/odd/sounds/JE_YAWN2.wav` | sounds | WAV/JE_YAWN2 | 29636 |
| `eggs/JESTER/odd/sounds/WA_IDLE7.wav` | sounds | WAV/WA_IDLE7 | 8572 |
| `eggs/JESTER/odd/strings.json` | strings | 6/4, 6/63 | 108 |
| `eggs/JESTER/odd/text/JE.def` | text | DEF/JE | 182 |
| `eggs/JESTER/odd/text/JE.inf` | text | INF/JE | 599 |
| `eggs/JESTER/odd/text/JE.sdb` | text | SDB/JE | 7501 |
| `eggs/JESTER/odd/text/JE.stb` | text | STB/JE | 479 |
| `eggs/JESTER/odd/text/JE.tag` (same bytes as `common/base/text/JE.tag`) | text | TAG/JE | 13 |
| `eggs/JESTER/odd/text/JE_SND.txt` | text | TXT/JE_SND | 8852 |
| `eggs/JESTER/odd/version/1.json` | version | 16/1 | 629 |
| `eggs/JESTER/odx/names/1.json` | names | 15/1 | 53 |
| `eggs/JESTER/odx/ne/headers.bin` | ne |  | 1024 |
| `eggs/JESTER/odx/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/JESTER/odx/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/JESTER/odx/strings.json` | strings | 6/4 | 17 |
| `eggs/JESTER/odx/text/JE.rdb` (same bytes as `eggs/JESTER/odd/text/JE.sdb`) | text | RDB/JE | 7501 |
| `eggs/JESTER/odx/version/1.json` | version | 16/1 | 636 |
| `eggs/LIPS/odd/bitmaps/SNAKE1.jxl` (same bytes as `common/retail/bitmaps/SNAKE1.jxl`) | bitmaps | BMP/SNAKE1 | 4558 |
| `eggs/LIPS/odd/filmstrips/LP.json` | filmstrips | FLH/LP | 3339 |
| `eggs/LIPS/odd/filmstrips/LP.jxl` | filmstrips | FLM/LP | 13834 |
| `eggs/LIPS/odd/lnz/BULL.lnz` | lnz | LNZ/BULL | 20282 |
| `eggs/LIPS/odd/lnz/LIPSRAT.lnz` | lnz | LNZ/LIPSRAT | 20448 |
| `eggs/LIPS/odd/lnz/LP.lnz` (same bytes as `common/base/lnz/LP.lnz`) | lnz | LNZ/LP | 30005 |
| `eggs/LIPS/odd/lnz/LP_SMALL.lnz` | lnz | LNZ/LP_SMALL | 11944 |
| `eggs/LIPS/odd/lnz/RABBIT.lnz` (same bytes as `eggs/DYNAROO/odd/lnz/RABBIT.lnz`) | lnz | LNZ/RABBIT | 18738 |
| `eggs/LIPS/odd/lnz/RABBIT2.lnz` | lnz | LNZ/RABBIT2 | 409 |
| `eggs/LIPS/odd/lnz/RAT.lnz` | lnz | LNZ/RAT | 18808 |
| `eggs/LIPS/odd/lnz/TURKEY.lnz` | lnz | LNZ/TURKEY | 19131 |
| `eggs/LIPS/odd/names/1.json` | names | 15/1 | 5864 |
| `eggs/LIPS/odd/ne/headers.bin` | ne |  | 3072 |
| `eggs/LIPS/odd/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/LIPS/odd/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/LIPS/odd/scripts/LP.json` | scripts | SCP/LP | 310368 |
| `eggs/LIPS/odd/sounds/BULL.wav` | sounds | WAV/BULL | 31578 |
| `eggs/LIPS/odd/sounds/LP_ANGR1.wav` | sounds | WAV/LP_ANGR1 | 15442 |
| `eggs/LIPS/odd/sounds/LP_ANGR2.wav` | sounds | WAV/LP_ANGR2 | 20794 |
| `eggs/LIPS/odd/sounds/LP_ANGR3.wav` | sounds | WAV/LP_ANGR3 | 32122 |
| `eggs/LIPS/odd/sounds/LP_ANGR7.wav` | sounds | WAV/LP_ANGR7 | 19960 |
| `eggs/LIPS/odd/sounds/LP_BARF2.wav` | sounds | WAV/LP_BARF2 | 25473 |
| `eggs/LIPS/odd/sounds/LP_BLND1.wav` | sounds | WAV/LP_BLND1 | 8244 |
| `eggs/LIPS/odd/sounds/LP_BLND2.wav` | sounds | WAV/LP_BLND2 | 9666 |
| `eggs/LIPS/odd/sounds/LP_BORE2.wav` | sounds | WAV/LP_BORE2 | 44294 |
| `eggs/LIPS/odd/sounds/LP_BURP1.wav` | sounds | WAV/LP_BURP1 | 9183 |
| `eggs/LIPS/odd/sounds/LP_CALL1.wav` | sounds | WAV/LP_CALL1 | 29115 |
| `eggs/LIPS/odd/sounds/LP_CURI2.wav` | sounds | WAV/LP_CURI2 | 18194 |
| `eggs/LIPS/odd/sounds/LP_DELI3.wav` | sounds | WAV/LP_DELI3 | 26394 |
| `eggs/LIPS/odd/sounds/LP_DELI4.wav` | sounds | WAV/LP_DELI4 | 36453 |
| `eggs/LIPS/odd/sounds/LP_DELI5.wav` | sounds | WAV/LP_DELI5 | 18227 |
| `eggs/LIPS/odd/sounds/LP_DISG4.wav` | sounds | WAV/LP_DISG4 | 25463 |
| `eggs/LIPS/odd/sounds/LP_DRNK1.wav` | sounds | WAV/LP_DRNK1 | 27354 |
| `eggs/LIPS/odd/sounds/LP_DRNK4.wav` | sounds | WAV/LP_DRNK4 | 13274 |
| `eggs/LIPS/odd/sounds/LP_EATG1.wav` | sounds | WAV/LP_EATG1 | 17885 |
| `eggs/LIPS/odd/sounds/LP_EATG2.wav` | sounds | WAV/LP_EATG2 | 18321 |
| `eggs/LIPS/odd/sounds/LP_EATG5.wav` | sounds | WAV/LP_EATG5 | 18226 |
| `eggs/LIPS/odd/sounds/LP_EATG6.wav` | sounds | WAV/LP_EATG6 | 15115 |
| `eggs/LIPS/odd/sounds/LP_EATS1.wav` | sounds | WAV/LP_EATS1 | 17647 |
| `eggs/LIPS/odd/sounds/LP_EATS2.wav` | sounds | WAV/LP_EATS2 | 21474 |
| `eggs/LIPS/odd/sounds/LP_EGGG1.wav` | sounds | WAV/LP_EGGG1 | 16077 |
| `eggs/LIPS/odd/sounds/LP_EGGG2.wav` | sounds | WAV/LP_EGGG2 | 13055 |
| `eggs/LIPS/odd/sounds/LP_EGIN1.wav` | sounds | WAV/LP_EGIN1 | 30965 |
| `eggs/LIPS/odd/sounds/LP_EGOT2.wav` | sounds | WAV/LP_EGOT2 | 28195 |
| `eggs/LIPS/odd/sounds/LP_FEAR1.wav` | sounds | WAV/LP_FEAR1 | 18666 |
| `eggs/LIPS/odd/sounds/LP_FEAR2.wav` | sounds | WAV/LP_FEAR2 | 18912 |
| `eggs/LIPS/odd/sounds/LP_FEAR3.wav` | sounds | WAV/LP_FEAR3 | 24590 |
| `eggs/LIPS/odd/sounds/LP_FEAR4.wav` | sounds | WAV/LP_FEAR4 | 17157 |
| `eggs/LIPS/odd/sounds/LP_FEAR5.wav` | sounds | WAV/LP_FEAR5 | 15195 |
| `eggs/LIPS/odd/sounds/LP_GIGL1.wav` | sounds | WAV/LP_GIGL1 | 16499 |
| `eggs/LIPS/odd/sounds/LP_GIGL2.wav` | sounds | WAV/LP_GIGL2 | 15460 |
| `eggs/LIPS/odd/sounds/LP_GIGL3.wav` | sounds | WAV/LP_GIGL3 | 23015 |
| `eggs/LIPS/odd/sounds/LP_GIGL4.wav` | sounds | WAV/LP_GIGL4 | 26410 |
| `eggs/LIPS/odd/sounds/LP_GIGL6.wav` | sounds | WAV/LP_GIGL6 | 17866 |
| `eggs/LIPS/odd/sounds/LP_GIGL7.wav` | sounds | WAV/LP_GIGL7 | 24317 |
| `eggs/LIPS/odd/sounds/LP_GROS1.wav` | sounds | WAV/LP_GROS1 | 20027 |
| `eggs/LIPS/odd/sounds/LP_GROS2.wav` | sounds | WAV/LP_GROS2 | 16333 |
| `eggs/LIPS/odd/sounds/LP_HICC1.wav` | sounds | WAV/LP_HICC1 | 16773 |
| `eggs/LIPS/odd/sounds/LP_HISS1.wav` | sounds | WAV/LP_HISS1 | 25082 |
| `eggs/LIPS/odd/sounds/LP_HISS2.wav` | sounds | WAV/LP_HISS2 | 34904 |
| `eggs/LIPS/odd/sounds/LP_HNGR1.wav` | sounds | WAV/LP_HNGR1 | 11097 |
| `eggs/LIPS/odd/sounds/LP_HNGR2.wav` | sounds | WAV/LP_HNGR2 | 14272 |
| `eggs/LIPS/odd/sounds/LP_HOWL1.wav` | sounds | WAV/LP_HOWL1 | 30986 |
| `eggs/LIPS/odd/sounds/LP_HOWL2.wav` | sounds | WAV/LP_HOWL2 | 32241 |
| `eggs/LIPS/odd/sounds/LP_HOWL3.wav` | sounds | WAV/LP_HOWL3 | 35093 |
| `eggs/LIPS/odd/sounds/LP_HOWL4.wav` | sounds | WAV/LP_HOWL4 | 40827 |
| `eggs/LIPS/odd/sounds/LP_HUHH1.wav` | sounds | WAV/LP_HUHH1 | 22842 |
| `eggs/LIPS/odd/sounds/LP_IDL10.wav` | sounds | WAV/LP_IDL10 | 9853 |
| `eggs/LIPS/odd/sounds/LP_IDL11.wav` | sounds | WAV/LP_IDL11 | 13960 |
| `eggs/LIPS/odd/sounds/LP_IDL12.wav` | sounds | WAV/LP_IDL12 | 21123 |
| `eggs/LIPS/odd/sounds/LP_IDLE3.wav` | sounds | WAV/LP_IDLE3 | 22079 |
| `eggs/LIPS/odd/sounds/LP_IDLE4.wav` | sounds | WAV/LP_IDLE4 | 18074 |
| `eggs/LIPS/odd/sounds/LP_IDLE6.wav` | sounds | WAV/LP_IDLE6 | 30508 |
| `eggs/LIPS/odd/sounds/LP_IDLE7.wav` | sounds | WAV/LP_IDLE7 | 20996 |
| `eggs/LIPS/odd/sounds/LP_IDLE8.wav` | sounds | WAV/LP_IDLE8 | 18241 |
| `eggs/LIPS/odd/sounds/LP_IDLE9.wav` | sounds | WAV/LP_IDLE9 | 14536 |
| `eggs/LIPS/odd/sounds/LP_JUMP1.wav` | sounds | WAV/LP_JUMP1 | 19127 |
| `eggs/LIPS/odd/sounds/LP_LAFF1.wav` | sounds | WAV/LP_LAFF1 | 37656 |
| `eggs/LIPS/odd/sounds/LP_LAFF2.wav` | sounds | WAV/LP_LAFF2 | 22298 |
| `eggs/LIPS/odd/sounds/LP_LAFF3.wav` | sounds | WAV/LP_LAFF3 | 21656 |
| `eggs/LIPS/odd/sounds/LP_LAFF4.wav` | sounds | WAV/LP_LAFF4 | 17757 |
| `eggs/LIPS/odd/sounds/LP_LAFF5.wav` | sounds | WAV/LP_LAFF5 | 25738 |
| `eggs/LIPS/odd/sounds/LP_LAFF6.wav` | sounds | WAV/LP_LAFF6 | 30112 |
| `eggs/LIPS/odd/sounds/LP_ODDD1.wav` | sounds | WAV/LP_ODDD1 | 19737 |
| `eggs/LIPS/odd/sounds/LP_ODDD2.wav` | sounds | WAV/LP_ODDD2 | 25898 |
| `eggs/LIPS/odd/sounds/LP_ODDD3.wav` | sounds | WAV/LP_ODDD3 | 14755 |
| `eggs/LIPS/odd/sounds/LP_ODDD4.wav` | sounds | WAV/LP_ODDD4 | 7462 |
| `eggs/LIPS/odd/sounds/LP_PAIN1.wav` | sounds | WAV/LP_PAIN1 | 15132 |
| `eggs/LIPS/odd/sounds/LP_PAIN2.wav` | sounds | WAV/LP_PAIN2 | 14914 |
| `eggs/LIPS/odd/sounds/LP_PAIN3.wav` | sounds | WAV/LP_PAIN3 | 13337 |
| `eggs/LIPS/odd/sounds/LP_PAIN4.wav` | sounds | WAV/LP_PAIN4 | 19500 |
| `eggs/LIPS/odd/sounds/LP_PAIN5.wav` | sounds | WAV/LP_PAIN5 | 17793 |
| `eggs/LIPS/odd/sounds/LP_PAIN6.wav` | sounds | WAV/LP_PAIN6 | 12836 |
| `eggs/LIPS/odd/sounds/LP_PICK1.wav` | sounds | WAV/LP_PICK1 | 22178 |
| `eggs/LIPS/odd/sounds/LP_PICK2.wav` | sounds | WAV/LP_PICK2 | 28799 |
| `eggs/LIPS/odd/sounds/LP_PICK4.wav` | sounds | WAV/LP_PICK4 | 16007 |
| `eggs/LIPS/odd/sounds/LP_PLAY3.wav` | sounds | WAV/LP_PLAY3 | 8791 |
| `eggs/LIPS/odd/sounds/LP_PLAY5.wav` | sounds | WAV/LP_PLAY5 | 16058 |
| `eggs/LIPS/odd/sounds/LP_PLAY6.wav` | sounds | WAV/LP_PLAY6 | 19397 |
| `eggs/LIPS/odd/sounds/LP_PLES1.wav` | sounds | WAV/LP_PLES1 | 28389 |
| `eggs/LIPS/odd/sounds/LP_PLES2.wav` | sounds | WAV/LP_PLES2 | 26941 |
| `eggs/LIPS/odd/sounds/LP_PLES3.wav` | sounds | WAV/LP_PLES3 | 26540 |
| `eggs/LIPS/odd/sounds/LP_PONC3.wav` | sounds | WAV/LP_PONC3 | 30002 |
| `eggs/LIPS/odd/sounds/LP_PROU2.wav` | sounds | WAV/LP_PROU2 | 20818 |
| `eggs/LIPS/odd/sounds/LP_ROAR1.wav` | sounds | WAV/LP_ROAR1 | 40563 |
| `eggs/LIPS/odd/sounds/LP_ROAR2.wav` | sounds | WAV/LP_ROAR2 | 35616 |
| `eggs/LIPS/odd/sounds/LP_SADD2.wav` | sounds | WAV/LP_SADD2 | 18741 |
| `eggs/LIPS/odd/sounds/LP_SADD3.wav` | sounds | WAV/LP_SADD3 | 22021 |
| `eggs/LIPS/odd/sounds/LP_SADD4.wav` | sounds | WAV/LP_SADD4 | 25847 |
| `eggs/LIPS/odd/sounds/LP_SADD5.wav` | sounds | WAV/LP_SADD5 | 29128 |
| `eggs/LIPS/odd/sounds/LP_SADD6.wav` | sounds | WAV/LP_SADD6 | 27925 |
| `eggs/LIPS/odd/sounds/LP_SADD7.wav` | sounds | WAV/LP_SADD7 | 18740 |
| `eggs/LIPS/odd/sounds/LP_SCRH1.wav` | sounds | WAV/LP_SCRH1 | 18084 |
| `eggs/LIPS/odd/sounds/LP_SCRH2.wav` | sounds | WAV/LP_SCRH2 | 30986 |
| `eggs/LIPS/odd/sounds/LP_SING4.wav` | sounds | WAV/LP_SING4 | 4268 |
| `eggs/LIPS/odd/sounds/LP_SING6.wav` | sounds | WAV/LP_SING6 | 3543 |
| `eggs/LIPS/odd/sounds/LP_SING7.wav` | sounds | WAV/LP_SING7 | 3628 |
| `eggs/LIPS/odd/sounds/LP_SING8.wav` | sounds | WAV/LP_SING8 | 3628 |
| `eggs/LIPS/odd/sounds/LP_SNEZ1.wav` | sounds | WAV/LP_SNEZ1 | 13032 |
| `eggs/LIPS/odd/sounds/LP_SNG10.wav` | sounds | WAV/LP_SNG10 | 2043 |
| `eggs/LIPS/odd/sounds/LP_SNG11.wav` | sounds | WAV/LP_SNG11 | 3124 |
| `eggs/LIPS/odd/sounds/LP_SNG14.wav` | sounds | WAV/LP_SNG14 | 2709 |
| `eggs/LIPS/odd/sounds/LP_SNG15.wav` | sounds | WAV/LP_SNG15 | 2077 |
| `eggs/LIPS/odd/sounds/LP_SNG16.wav` | sounds | WAV/LP_SNG16 | 3116 |
| `eggs/LIPS/odd/sounds/LP_SNOO1.wav` | sounds | WAV/LP_SNOO1 | 16903 |
| `eggs/LIPS/odd/sounds/LP_SNOR2.wav` | sounds | WAV/LP_SNOR2 | 10868 |
| `eggs/LIPS/odd/sounds/LP_SNOR3.wav` | sounds | WAV/LP_SNOR3 | 16226 |
| `eggs/LIPS/odd/sounds/LP_SNOR4.wav` | sounds | WAV/LP_SNOR4 | 13602 |
| `eggs/LIPS/odd/sounds/LP_SNOR6.wav` | sounds | WAV/LP_SNOR6 | 17319 |
| `eggs/LIPS/odd/sounds/LP_SOBB1.wav` | sounds | WAV/LP_SOBB1 | 35836 |
| `eggs/LIPS/odd/sounds/LP_SOBB2.wav` | sounds | WAV/LP_SOBB2 | 30776 |
| `eggs/LIPS/odd/sounds/LP_STRG3.wav` | sounds | WAV/LP_STRG3 | 12290 |
| `eggs/LIPS/odd/sounds/LP_STRG4.wav` | sounds | WAV/LP_STRG4 | 16335 |
| `eggs/LIPS/odd/sounds/LP_STRL2.wav` | sounds | WAV/LP_STRL2 | 10977 |
| `eggs/LIPS/odd/sounds/LP_SURP1.wav` | sounds | WAV/LP_SURP1 | 9447 |
| `eggs/LIPS/odd/sounds/LP_SWAT1.wav` | sounds | WAV/LP_SWAT1 | 13164 |
| `eggs/LIPS/odd/sounds/LP_SWAT2.wav` | sounds | WAV/LP_SWAT2 | 16882 |
| `eggs/LIPS/odd/sounds/LP_SWAT3.wav` | sounds | WAV/LP_SWAT3 | 12618 |
| `eggs/LIPS/odd/sounds/LP_TERR1.wav` | sounds | WAV/LP_TERR1 | 24207 |
| `eggs/LIPS/odd/sounds/LP_TERR3.wav` | sounds | WAV/LP_TERR3 | 27597 |
| `eggs/LIPS/odd/sounds/LP_TERR4.wav` | sounds | WAV/LP_TERR4 | 29479 |
| `eggs/LIPS/odd/sounds/LP_WHIN2.wav` | sounds | WAV/LP_WHIN2 | 15909 |
| `eggs/LIPS/odd/sounds/LP_WHIN3.wav` | sounds | WAV/LP_WHIN3 | 15449 |
| `eggs/LIPS/odd/sounds/LP_WRES1.wav` | sounds | WAV/LP_WRES1 | 11752 |
| `eggs/LIPS/odd/sounds/LP_WRES2.wav` | sounds | WAV/LP_WRES2 | 12946 |
| `eggs/LIPS/odd/sounds/LP_WRES3.wav` | sounds | WAV/LP_WRES3 | 14217 |
| `eggs/LIPS/odd/sounds/LP_YAWN2.wav` | sounds | WAV/LP_YAWN2 | 32071 |
| `eggs/LIPS/odd/sounds/RABBIT.wav` (same bytes as `eggs/102/odd/sounds/RABBIT.wav`) | sounds | WAV/RABBIT | 13420 |
| `eggs/LIPS/odd/sounds/RAT1.wav` | sounds | WAV/RAT1 | 10643 |
| `eggs/LIPS/odd/sounds/TURKEY1.wav` | sounds | WAV/TURKEY1 | 22026 |
| `eggs/LIPS/odd/strings.json` | strings | 6/4, 6/63 | 41 |
| `eggs/LIPS/odd/text/LP.def` | text | DEF/LP | 290 |
| `eggs/LIPS/odd/text/LP.inf` (same bytes as `common/base/text/LP.inf`) | text | INF/LP | 727 |
| `eggs/LIPS/odd/text/LP.sdb` | text | SDB/LP | 7387 |
| `eggs/LIPS/odd/text/LP.stb` | text | STB/LP | 456 |
| `eggs/LIPS/odd/text/LP.tag` (same bytes as `common/base/text/LP.tag`) | text | TAG/LP | 12 |
| `eggs/LIPS/odd/text/LP_SND.txt` | text | TXT/LP_SND | 8900 |
| `eggs/LIPS/odd/version/1.json` (same bytes as `eggs/DYNAROO/odd/version/1.json`) | version | 16/1 | 635 |
| `eggs/LIPS/odx/names/1.json` | names | 15/1 | 53 |
| `eggs/LIPS/odx/ne/headers.bin` | ne |  | 1024 |
| `eggs/LIPS/odx/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/LIPS/odx/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/LIPS/odx/strings.json` | strings | 6/4 | 17 |
| `eggs/LIPS/odx/text/LP.rdb` (same bytes as `eggs/LIPS/odd/text/LP.sdb`) | text | RDB/LP | 7387 |
| `eggs/LIPS/odx/version/1.json` (same bytes as `eggs/DYNAROO/odx/version/1.json`) | version | 16/1 | 638 |
| `eggs/MODVARK/odd/bitmaps/FEATHERS.jxl` (same bytes as `common/retail/bitmaps/FEATHERS.jxl`) | bitmaps | BMP/FEATHERS | 2226 |
| `eggs/MODVARK/odd/filmstrips/AE.json` | filmstrips | FLH/AE | 3339 |
| `eggs/MODVARK/odd/filmstrips/AE.jxl` | filmstrips | FLM/AE | 18551 |
| `eggs/MODVARK/odd/lnz/AE.lnz` (same bytes as `common/base/lnz/AE.lnz`) | lnz | LNZ/AE | 29940 |
| `eggs/MODVARK/odd/lnz/AE_SMALL.lnz` | lnz | LNZ/AE_SMALL | 10873 |
| `eggs/MODVARK/odd/lnz/DUCK.lnz` (same bytes as `eggs/HONKER/odd/lnz/DUCK.lnz`) | lnz | LNZ/DUCK | 19396 |
| `eggs/MODVARK/odd/lnz/DUCK2.lnz` | lnz | LNZ/DUCK2 | 6503 |
| `eggs/MODVARK/odd/lnz/GOAT.lnz` | lnz | LNZ/GOAT | 20405 |
| `eggs/MODVARK/odd/lnz/PANDA.lnz` | lnz | LNZ/PANDA | 18337 |
| `eggs/MODVARK/odd/lnz/SHEEP.lnz` | lnz | LNZ/SHEEP | 19208 |
| `eggs/MODVARK/odd/lnz/SHEEP2.lnz` | lnz | LNZ/SHEEP2 | 6418 |
| `eggs/MODVARK/odd/names/1.json` | names | 15/1 | 5200 |
| `eggs/MODVARK/odd/ne/headers.bin` | ne |  | 3072 |
| `eggs/MODVARK/odd/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/MODVARK/odd/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/MODVARK/odd/scripts/AE.json` | scripts | SCP/AE | 312602 |
| `eggs/MODVARK/odd/sounds/AE_ANGR1.wav` | sounds | WAV/AE_ANGR1 | 17563 |
| `eggs/MODVARK/odd/sounds/AE_ANGR2.wav` | sounds | WAV/AE_ANGR2 | 20388 |
| `eggs/MODVARK/odd/sounds/AE_ANGR3.wav` | sounds | WAV/AE_ANGR3 | 24360 |
| `eggs/MODVARK/odd/sounds/AE_ANGR4.wav` | sounds | WAV/AE_ANGR4 | 16686 |
| `eggs/MODVARK/odd/sounds/AE_BARF1.wav` | sounds | WAV/AE_BARF1 | 40315 |
| `eggs/MODVARK/odd/sounds/AE_BLND1.wav` | sounds | WAV/AE_BLND1 | 12703 |
| `eggs/MODVARK/odd/sounds/AE_BLND2.wav` | sounds | WAV/AE_BLND2 | 7428 |
| `eggs/MODVARK/odd/sounds/AE_BORE1.wav` | sounds | WAV/AE_BORE1 | 10171 |
| `eggs/MODVARK/odd/sounds/AE_BURP1.wav` | sounds | WAV/AE_BURP1 | 38914 |
| `eggs/MODVARK/odd/sounds/AE_CALL1.wav` | sounds | WAV/AE_CALL1 | 22232 |
| `eggs/MODVARK/odd/sounds/AE_CURI2.wav` | sounds | WAV/AE_CURI2 | 11889 |
| `eggs/MODVARK/odd/sounds/AE_DELI1.wav` | sounds | WAV/AE_DELI1 | 17687 |
| `eggs/MODVARK/odd/sounds/AE_DELI2.wav` | sounds | WAV/AE_DELI2 | 24778 |
| `eggs/MODVARK/odd/sounds/AE_DISG1.wav` | sounds | WAV/AE_DISG1 | 16246 |
| `eggs/MODVARK/odd/sounds/AE_DRNK1.wav` | sounds | WAV/AE_DRNK1 | 39808 |
| `eggs/MODVARK/odd/sounds/AE_DRNK2.wav` | sounds | WAV/AE_DRNK2 | 22171 |
| `eggs/MODVARK/odd/sounds/AE_EATG1.wav` | sounds | WAV/AE_EATG1 | 25533 |
| `eggs/MODVARK/odd/sounds/AE_EATG2.wav` | sounds | WAV/AE_EATG2 | 21411 |
| `eggs/MODVARK/odd/sounds/AE_EATG3.wav` | sounds | WAV/AE_EATG3 | 26245 |
| `eggs/MODVARK/odd/sounds/AE_EATG4.wav` | sounds | WAV/AE_EATG4 | 12745 |
| `eggs/MODVARK/odd/sounds/AE_EGGG1.wav` | sounds | WAV/AE_EGGG1 | 20510 |
| `eggs/MODVARK/odd/sounds/AE_EGGG2.wav` | sounds | WAV/AE_EGGG2 | 11642 |
| `eggs/MODVARK/odd/sounds/AE_EGIN1.wav` | sounds | WAV/AE_EGIN1 | 30965 |
| `eggs/MODVARK/odd/sounds/AE_EGOT1.wav` | sounds | WAV/AE_EGOT1 | 35014 |
| `eggs/MODVARK/odd/sounds/AE_FEAR1.wav` | sounds | WAV/AE_FEAR1 | 28191 |
| `eggs/MODVARK/odd/sounds/AE_FEAR2.wav` | sounds | WAV/AE_FEAR2 | 22654 |
| `eggs/MODVARK/odd/sounds/AE_FEAR3.wav` | sounds | WAV/AE_FEAR3 | 17729 |
| `eggs/MODVARK/odd/sounds/AE_FEAR4.wav` | sounds | WAV/AE_FEAR4 | 33063 |
| `eggs/MODVARK/odd/sounds/AE_GIGL1.wav` | sounds | WAV/AE_GIGL1 | 13665 |
| `eggs/MODVARK/odd/sounds/AE_GIGL2.wav` | sounds | WAV/AE_GIGL2 | 21678 |
| `eggs/MODVARK/odd/sounds/AE_GIGL3.wav` | sounds | WAV/AE_GIGL3 | 6444 |
| `eggs/MODVARK/odd/sounds/AE_GIGL4.wav` | sounds | WAV/AE_GIGL4 | 15148 |
| `eggs/MODVARK/odd/sounds/AE_GROS2.wav` | sounds | WAV/AE_GROS2 | 18821 |
| `eggs/MODVARK/odd/sounds/AE_HICC1.wav` | sounds | WAV/AE_HICC1 | 24694 |
| `eggs/MODVARK/odd/sounds/AE_HISS2.wav` | sounds | WAV/AE_HISS2 | 18629 |
| `eggs/MODVARK/odd/sounds/AE_HISS4.wav` | sounds | WAV/AE_HISS4 | 20363 |
| `eggs/MODVARK/odd/sounds/AE_HNGR1.wav` | sounds | WAV/AE_HNGR1 | 9701 |
| `eggs/MODVARK/odd/sounds/AE_HNGR2.wav` | sounds | WAV/AE_HNGR2 | 15235 |
| `eggs/MODVARK/odd/sounds/AE_HOWL1.wav` | sounds | WAV/AE_HOWL1 | 33596 |
| `eggs/MODVARK/odd/sounds/AE_HOWL2.wav` | sounds | WAV/AE_HOWL2 | 35545 |
| `eggs/MODVARK/odd/sounds/AE_IDL10.wav` | sounds | WAV/AE_IDL10 | 16940 |
| `eggs/MODVARK/odd/sounds/AE_IDLE1.wav` | sounds | WAV/AE_IDLE1 | 14844 |
| `eggs/MODVARK/odd/sounds/AE_IDLE2.wav` | sounds | WAV/AE_IDLE2 | 21984 |
| `eggs/MODVARK/odd/sounds/AE_IDLE3.wav` | sounds | WAV/AE_IDLE3 | 27108 |
| `eggs/MODVARK/odd/sounds/AE_IDLE4.wav` | sounds | WAV/AE_IDLE4 | 11438 |
| `eggs/MODVARK/odd/sounds/AE_IDLE6.wav` | sounds | WAV/AE_IDLE6 | 13534 |
| `eggs/MODVARK/odd/sounds/AE_IDLE7.wav` | sounds | WAV/AE_IDLE7 | 17723 |
| `eggs/MODVARK/odd/sounds/AE_IDLE8.wav` | sounds | WAV/AE_IDLE8 | 16101 |
| `eggs/MODVARK/odd/sounds/AE_IDLE9.wav` | sounds | WAV/AE_IDLE9 | 18459 |
| `eggs/MODVARK/odd/sounds/AE_JUMP1.wav` | sounds | WAV/AE_JUMP1 | 31481 |
| `eggs/MODVARK/odd/sounds/AE_LAFF1.wav` | sounds | WAV/AE_LAFF1 | 18732 |
| `eggs/MODVARK/odd/sounds/AE_LAFF2.wav` | sounds | WAV/AE_LAFF2 | 15236 |
| `eggs/MODVARK/odd/sounds/AE_LAFF3.wav` | sounds | WAV/AE_LAFF3 | 24089 |
| `eggs/MODVARK/odd/sounds/AE_LAFF4.wav` | sounds | WAV/AE_LAFF4 | 10353 |
| `eggs/MODVARK/odd/sounds/AE_LAFF5.wav` | sounds | WAV/AE_LAFF5 | 27180 |
| `eggs/MODVARK/odd/sounds/AE_LAFF6.wav` | sounds | WAV/AE_LAFF6 | 20036 |
| `eggs/MODVARK/odd/sounds/AE_ODDD2.wav` | sounds | WAV/AE_ODDD2 | 30644 |
| `eggs/MODVARK/odd/sounds/AE_ODDD3.wav` | sounds | WAV/AE_ODDD3 | 37748 |
| `eggs/MODVARK/odd/sounds/AE_ODDD5.wav` | sounds | WAV/AE_ODDD5 | 44768 |
| `eggs/MODVARK/odd/sounds/AE_PAIN1.wav` | sounds | WAV/AE_PAIN1 | 14750 |
| `eggs/MODVARK/odd/sounds/AE_PAIN2.wav` | sounds | WAV/AE_PAIN2 | 31730 |
| `eggs/MODVARK/odd/sounds/AE_PAIN3.wav` | sounds | WAV/AE_PAIN3 | 8603 |
| `eggs/MODVARK/odd/sounds/AE_PAIN4.wav` | sounds | WAV/AE_PAIN4 | 8694 |
| `eggs/MODVARK/odd/sounds/AE_PICK1.wav` | sounds | WAV/AE_PICK1 | 10349 |
| `eggs/MODVARK/odd/sounds/AE_PICK2.wav` | sounds | WAV/AE_PICK2 | 23922 |
| `eggs/MODVARK/odd/sounds/AE_PLAY1.wav` | sounds | WAV/AE_PLAY1 | 6162 |
| `eggs/MODVARK/odd/sounds/AE_PLAY2.wav` | sounds | WAV/AE_PLAY2 | 8483 |
| `eggs/MODVARK/odd/sounds/AE_PLAY3.wav` | sounds | WAV/AE_PLAY3 | 17141 |
| `eggs/MODVARK/odd/sounds/AE_PLES1.wav` | sounds | WAV/AE_PLES1 | 26964 |
| `eggs/MODVARK/odd/sounds/AE_PLES4.wav` | sounds | WAV/AE_PLES4 | 25428 |
| `eggs/MODVARK/odd/sounds/AE_PLES5.wav` | sounds | WAV/AE_PLES5 | 14567 |
| `eggs/MODVARK/odd/sounds/AE_PONC1.wav` | sounds | WAV/AE_PONC1 | 28404 |
| `eggs/MODVARK/odd/sounds/AE_PROU1.wav` | sounds | WAV/AE_PROU1 | 26901 |
| `eggs/MODVARK/odd/sounds/AE_ROAR1.wav` | sounds | WAV/AE_ROAR1 | 39903 |
| `eggs/MODVARK/odd/sounds/AE_ROAR2.wav` | sounds | WAV/AE_ROAR2 | 40508 |
| `eggs/MODVARK/odd/sounds/AE_SADD1.wav` | sounds | WAV/AE_SADD1 | 23074 |
| `eggs/MODVARK/odd/sounds/AE_SADD2.wav` | sounds | WAV/AE_SADD2 | 26440 |
| `eggs/MODVARK/odd/sounds/AE_SADD3.wav` | sounds | WAV/AE_SADD3 | 26239 |
| `eggs/MODVARK/odd/sounds/AE_SADD4.wav` | sounds | WAV/AE_SADD4 | 18179 |
| `eggs/MODVARK/odd/sounds/AE_SADD5.wav` | sounds | WAV/AE_SADD5 | 19973 |
| `eggs/MODVARK/odd/sounds/AE_SCRH1.wav` | sounds | WAV/AE_SCRH1 | 21117 |
| `eggs/MODVARK/odd/sounds/AE_SCRH2.wav` | sounds | WAV/AE_SCRH2 | 19243 |
| `eggs/MODVARK/odd/sounds/AE_SING1.wav` | sounds | WAV/AE_SING1 | 10124 |
| `eggs/MODVARK/odd/sounds/AE_SING2.wav` (same bytes as `eggs/JESTER/odd/sounds/AE_SING2.wav`) | sounds | WAV/AE_SING2 | 13892 |
| `eggs/MODVARK/odd/sounds/AE_SING3.wav` | sounds | WAV/AE_SING3 | 10521 |
| `eggs/MODVARK/odd/sounds/AE_SING4.wav` | sounds | WAV/AE_SING4 | 13033 |
| `eggs/MODVARK/odd/sounds/AE_SING5.wav` | sounds | WAV/AE_SING5 | 16496 |
| `eggs/MODVARK/odd/sounds/AE_SING6.wav` | sounds | WAV/AE_SING6 | 23604 |
| `eggs/MODVARK/odd/sounds/AE_SNEZ1.wav` | sounds | WAV/AE_SNEZ1 | 28057 |
| `eggs/MODVARK/odd/sounds/AE_SNOO1.wav` | sounds | WAV/AE_SNOO1 | 16469 |
| `eggs/MODVARK/odd/sounds/AE_SNOR7.wav` | sounds | WAV/AE_SNOR7 | 21959 |
| `eggs/MODVARK/odd/sounds/AE_SNOR9.wav` | sounds | WAV/AE_SNOR9 | 19829 |
| `eggs/MODVARK/odd/sounds/AE_SOBB1.wav` | sounds | WAV/AE_SOBB1 | 24359 |
| `eggs/MODVARK/odd/sounds/AE_SOBB3.wav` | sounds | WAV/AE_SOBB3 | 27339 |
| `eggs/MODVARK/odd/sounds/AE_STRG1.wav` | sounds | WAV/AE_STRG1 | 8061 |
| `eggs/MODVARK/odd/sounds/AE_STRG2.wav` | sounds | WAV/AE_STRG2 | 15806 |
| `eggs/MODVARK/odd/sounds/AE_STRL1.wav` | sounds | WAV/AE_STRL1 | 12467 |
| `eggs/MODVARK/odd/sounds/AE_SURP1.wav` | sounds | WAV/AE_SURP1 | 9327 |
| `eggs/MODVARK/odd/sounds/AE_SURP2.wav` | sounds | WAV/AE_SURP2 | 11291 |
| `eggs/MODVARK/odd/sounds/AE_SWAL1.wav` | sounds | WAV/AE_SWAL1 | 23885 |
| `eggs/MODVARK/odd/sounds/AE_SWAT1.wav` | sounds | WAV/AE_SWAT1 | 20790 |
| `eggs/MODVARK/odd/sounds/AE_SWAT3.wav` | sounds | WAV/AE_SWAT3 | 8236 |
| `eggs/MODVARK/odd/sounds/AE_SWAT4.wav` | sounds | WAV/AE_SWAT4 | 9186 |
| `eggs/MODVARK/odd/sounds/AE_TERR1.wav` | sounds | WAV/AE_TERR1 | 28585 |
| `eggs/MODVARK/odd/sounds/AE_TERR2.wav` | sounds | WAV/AE_TERR2 | 17261 |
| `eggs/MODVARK/odd/sounds/AE_TERR5.wav` | sounds | WAV/AE_TERR5 | 27838 |
| `eggs/MODVARK/odd/sounds/AE_WHIN1.wav` | sounds | WAV/AE_WHIN1 | 10052 |
| `eggs/MODVARK/odd/sounds/AE_WHIN3.wav` | sounds | WAV/AE_WHIN3 | 10382 |
| `eggs/MODVARK/odd/sounds/AE_WRES1.wav` | sounds | WAV/AE_WRES1 | 7205 |
| `eggs/MODVARK/odd/sounds/AE_WRES2.wav` | sounds | WAV/AE_WRES2 | 16923 |
| `eggs/MODVARK/odd/sounds/AE_WRES3.wav` | sounds | WAV/AE_WRES3 | 5530 |
| `eggs/MODVARK/odd/sounds/AE_WRES4.wav` | sounds | WAV/AE_WRES4 | 10804 |
| `eggs/MODVARK/odd/sounds/AE_YAWN2.wav` | sounds | WAV/AE_YAWN2 | 28708 |
| `eggs/MODVARK/odd/sounds/DUCK2.wav` (same bytes as `eggs/102/odd/sounds/DUCK2.wav`) | sounds | WAV/DUCK2 | 6514 |
| `eggs/MODVARK/odd/sounds/GOAT1.wav` (same bytes as `eggs/102/odd/sounds/GOAT1.wav`) | sounds | WAV/GOAT1 | 23336 |
| `eggs/MODVARK/odd/sounds/PANDA2.wav` | sounds | WAV/PANDA2 | 25490 |
| `eggs/MODVARK/odd/sounds/SHEEP1.wav` (same bytes as `eggs/102/odd/sounds/SHEEP1.wav`) | sounds | WAV/SHEEP1 | 17194 |
| `eggs/MODVARK/odd/strings.json` | strings | 6/4, 6/63 | 43 |
| `eggs/MODVARK/odd/text/AE.def` | text | DEF/AE | 187 |
| `eggs/MODVARK/odd/text/AE.inf` (same bytes as `common/base/text/AE.inf`) | text | INF/AE | 546 |
| `eggs/MODVARK/odd/text/AE.sdb` | text | SDB/AE | 7216 |
| `eggs/MODVARK/odd/text/AE.stb` | text | STB/AE | 383 |
| `eggs/MODVARK/odd/text/AE.tag` (same bytes as `common/base/text/AE.tag`) | text | TAG/AE | 14 |
| `eggs/MODVARK/odd/text/AE_SND.txt` | text | TXT/AE_SND | 8881 |
| `eggs/MODVARK/odd/version/1.json` (same bytes as `eggs/DYNAROO/odd/version/1.json`) | version | 16/1 | 635 |
| `eggs/MODVARK/odx/names/1.json` | names | 15/1 | 53 |
| `eggs/MODVARK/odx/ne/headers.bin` | ne |  | 1024 |
| `eggs/MODVARK/odx/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/MODVARK/odx/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/MODVARK/odx/strings.json` | strings | 6/4 | 17 |
| `eggs/MODVARK/odx/text/AE.rdb` (same bytes as `eggs/MODVARK/odd/text/AE.sdb`) | text | RDB/AE | 7216 |
| `eggs/MODVARK/odx/version/1.json` (same bytes as `eggs/DYNAROO/odx/version/1.json`) | version | 16/1 | 638 |
| `eggs/NORVIL/odd/filmstrips/NV.json` | filmstrips | FLH/NV | 3339 |
| `eggs/NORVIL/odd/filmstrips/NV.jxl` | filmstrips | FLM/NV | 14238 |
| `eggs/NORVIL/odd/lnz/FUTURE10.lnz` | lnz | LNZ/FUTURE10 | 19739 |
| `eggs/NORVIL/odd/lnz/FUTURE11.lnz` | lnz | LNZ/FUTURE11 | 17902 |
| `eggs/NORVIL/odd/lnz/FUTURE9.lnz` | lnz | LNZ/FUTURE9 | 20840 |
| `eggs/NORVIL/odd/lnz/NV.lnz` | lnz | LNZ/NV | 30368 |
| `eggs/NORVIL/odd/lnz/NV_SMALL.lnz` | lnz | LNZ/NV_SMALL | 28680 |
| `eggs/NORVIL/odd/names/1.json` | names | 15/1 | 6902 |
| `eggs/NORVIL/odd/ne/headers.bin` | ne |  | 3584 |
| `eggs/NORVIL/odd/ne/segment-1.bin` | ne |  | 6144 |
| `eggs/NORVIL/odd/ne/segment-2.bin` | ne |  | 2560 |
| `eggs/NORVIL/odd/scripts/NV.json` | scripts | SCP/NV | 330470 |
| `eggs/NORVIL/odd/sounds/MONKEY.wav` | sounds | WAV/MONKEY | 18360 |
| `eggs/NORVIL/odd/sounds/NV_ANGR2.wav` | sounds | WAV/NV_ANGR2 | 8701 |
| `eggs/NORVIL/odd/sounds/NV_ANGR3.wav` | sounds | WAV/NV_ANGR3 | 9242 |
| `eggs/NORVIL/odd/sounds/NV_ANGR4.wav` | sounds | WAV/NV_ANGR4 | 19525 |
| `eggs/NORVIL/odd/sounds/NV_ANGR5.wav` | sounds | WAV/NV_ANGR5 | 11378 |
| `eggs/NORVIL/odd/sounds/NV_BARF1.wav` | sounds | WAV/NV_BARF1 | 19387 |
| `eggs/NORVIL/odd/sounds/NV_BLND1.wav` | sounds | WAV/NV_BLND1 | 8980 |
| `eggs/NORVIL/odd/sounds/NV_BORD1.wav` | sounds | WAV/NV_BORD1 | 30278 |
| `eggs/NORVIL/odd/sounds/NV_BORD2.wav` | sounds | WAV/NV_BORD2 | 26059 |
| `eggs/NORVIL/odd/sounds/NV_BORD3.wav` | sounds | WAV/NV_BORD3 | 19964 |
| `eggs/NORVIL/odd/sounds/NV_BURP1.wav` | sounds | WAV/NV_BURP1 | 8581 |
| `eggs/NORVIL/odd/sounds/NV_BURP2.wav` | sounds | WAV/NV_BURP2 | 4747 |
| `eggs/NORVIL/odd/sounds/NV_CURI1.wav` | sounds | WAV/NV_CURI1 | 4962 |
| `eggs/NORVIL/odd/sounds/NV_CURI2.wav` | sounds | WAV/NV_CURI2 | 7305 |
| `eggs/NORVIL/odd/sounds/NV_CURI3.wav` | sounds | WAV/NV_CURI3 | 10804 |
| `eggs/NORVIL/odd/sounds/NV_CURI5.wav` | sounds | WAV/NV_CURI5 | 16269 |
| `eggs/NORVIL/odd/sounds/NV_DISG1.wav` | sounds | WAV/NV_DISG1 | 9808 |
| `eggs/NORVIL/odd/sounds/NV_DISG2.wav` | sounds | WAV/NV_DISG2 | 16036 |
| `eggs/NORVIL/odd/sounds/NV_DISG3.wav` | sounds | WAV/NV_DISG3 | 11000 |
| `eggs/NORVIL/odd/sounds/NV_EATG1.wav` | sounds | WAV/NV_EATG1 | 8510 |
| `eggs/NORVIL/odd/sounds/NV_EATG2.wav` | sounds | WAV/NV_EATG2 | 8980 |
| `eggs/NORVIL/odd/sounds/NV_EATG3.wav` | sounds | WAV/NV_EATG3 | 12912 |
| `eggs/NORVIL/odd/sounds/NV_EATS2.wav` (same bytes as `eggs/GRINNZ/odd/sounds/GZ_EATS2.wav`) | sounds | WAV/NV_EATS2 | 6776 |
| `eggs/NORVIL/odd/sounds/NV_EATS3.wav` (same bytes as `eggs/GRINNZ/odd/sounds/GZ_EATS3.wav`) | sounds | WAV/NV_EATS3 | 10351 |
| `eggs/NORVIL/odd/sounds/NV_EATS4.wav` (same bytes as `eggs/GRINNZ/odd/sounds/GZ_EATS4.wav`) | sounds | WAV/NV_EATS4 | 11601 |
| `eggs/NORVIL/odd/sounds/NV_EATS6.wav` (same bytes as `eggs/GRINNZ/odd/sounds/GZ_EATS6.wav`) | sounds | WAV/NV_EATS6 | 8038 |
| `eggs/NORVIL/odd/sounds/NV_EGGG1.wav` | sounds | WAV/NV_EGGG1 | 19443 |
| `eggs/NORVIL/odd/sounds/NV_EGGG2.wav` | sounds | WAV/NV_EGGG2 | 14295 |
| `eggs/NORVIL/odd/sounds/NV_EGIN1.wav` | sounds | WAV/NV_EGIN1 | 34846 |
| `eggs/NORVIL/odd/sounds/NV_EGIN2.wav` | sounds | WAV/NV_EGIN2 | 31800 |
| `eggs/NORVIL/odd/sounds/NV_EGOT1.wav` | sounds | WAV/NV_EGOT1 | 42820 |
| `eggs/NORVIL/odd/sounds/NV_EGOT2.wav` | sounds | WAV/NV_EGOT2 | 38866 |
| `eggs/NORVIL/odd/sounds/NV_FEAR1.wav` | sounds | WAV/NV_FEAR1 | 11732 |
| `eggs/NORVIL/odd/sounds/NV_FEAR3.wav` | sounds | WAV/NV_FEAR3 | 9430 |
| `eggs/NORVIL/odd/sounds/NV_FEAR4.wav` | sounds | WAV/NV_FEAR4 | 9554 |
| `eggs/NORVIL/odd/sounds/NV_FEAR5.wav` | sounds | WAV/NV_FEAR5 | 7127 |
| `eggs/NORVIL/odd/sounds/NV_FEAR6.wav` | sounds | WAV/NV_FEAR6 | 7128 |
| `eggs/NORVIL/odd/sounds/NV_FOOT1.wav` | sounds | WAV/NV_FOOT1 | 4563 |
| `eggs/NORVIL/odd/sounds/NV_FOOT2.wav` | sounds | WAV/NV_FOOT2 | 5042 |
| `eggs/NORVIL/odd/sounds/NV_FOOT3.wav` | sounds | WAV/NV_FOOT3 | 4376 |
| `eggs/NORVIL/odd/sounds/NV_FOOT4.wav` | sounds | WAV/NV_FOOT4 | 3709 |
| `eggs/NORVIL/odd/sounds/NV_GIGL2.wav` | sounds | WAV/NV_GIGL2 | 10717 |
| `eggs/NORVIL/odd/sounds/NV_GIGL3.wav` | sounds | WAV/NV_GIGL3 | 14622 |
| `eggs/NORVIL/odd/sounds/NV_GIGL4.wav` | sounds | WAV/NV_GIGL4 | 8589 |
| `eggs/NORVIL/odd/sounds/NV_GIGL5.wav` | sounds | WAV/NV_GIGL5 | 7393 |
| `eggs/NORVIL/odd/sounds/NV_GIGL7.wav` | sounds | WAV/NV_GIGL7 | 7619 |
| `eggs/NORVIL/odd/sounds/NV_GIGL8.wav` | sounds | WAV/NV_GIGL8 | 6585 |
| `eggs/NORVIL/odd/sounds/NV_GIGL9.wav` | sounds | WAV/NV_GIGL9 | 7071 |
| `eggs/NORVIL/odd/sounds/NV_HICC1.wav` (same bytes as `eggs/GRINNZ/odd/sounds/GZ_HICC1.wav`) | sounds | WAV/NV_HICC1 | 8745 |
| `eggs/NORVIL/odd/sounds/NV_HOWL1.wav` | sounds | WAV/NV_HOWL1 | 15193 |
| `eggs/NORVIL/odd/sounds/NV_HOWL2.wav` | sounds | WAV/NV_HOWL2 | 16438 |
| `eggs/NORVIL/odd/sounds/NV_HOWL3.wav` | sounds | WAV/NV_HOWL3 | 16602 |
| `eggs/NORVIL/odd/sounds/NV_HOWL4.wav` | sounds | WAV/NV_HOWL4 | 7571 |
| `eggs/NORVIL/odd/sounds/NV_IDEA.wav` | sounds | WAV/NV_IDEA | 17093 |
| `eggs/NORVIL/odd/sounds/NV_IDL10.wav` | sounds | WAV/NV_IDL10 | 10836 |
| `eggs/NORVIL/odd/sounds/NV_IDL11.wav` | sounds | WAV/NV_IDL11 | 4940 |
| `eggs/NORVIL/odd/sounds/NV_IDL13.wav` | sounds | WAV/NV_IDL13 | 16933 |
| `eggs/NORVIL/odd/sounds/NV_IDL16.wav` | sounds | WAV/NV_IDL16 | 6739 |
| `eggs/NORVIL/odd/sounds/NV_IDL17.wav` | sounds | WAV/NV_IDL17 | 3841 |
| `eggs/NORVIL/odd/sounds/NV_IDL18.wav` | sounds | WAV/NV_IDL18 | 4641 |
| `eggs/NORVIL/odd/sounds/NV_IDL19.wav` | sounds | WAV/NV_IDL19 | 5839 |
| `eggs/NORVIL/odd/sounds/NV_IDL21.wav` | sounds | WAV/NV_IDL21 | 7664 |
| `eggs/NORVIL/odd/sounds/NV_IDL23.wav` | sounds | WAV/NV_IDL23 | 17426 |
| `eggs/NORVIL/odd/sounds/NV_IDL24.wav` | sounds | WAV/NV_IDL24 | 10162 |
| `eggs/NORVIL/odd/sounds/NV_IDL26.wav` | sounds | WAV/NV_IDL26 | 15569 |
| `eggs/NORVIL/odd/sounds/NV_IDL27.wav` | sounds | WAV/NV_IDL27 | 6098 |
| `eggs/NORVIL/odd/sounds/NV_IDL28.wav` | sounds | WAV/NV_IDL28 | 5633 |
| `eggs/NORVIL/odd/sounds/NV_IDL29.wav` | sounds | WAV/NV_IDL29 | 8117 |
| `eggs/NORVIL/odd/sounds/NV_IDL31.wav` | sounds | WAV/NV_IDL31 | 9254 |
| `eggs/NORVIL/odd/sounds/NV_IDL33.wav` | sounds | WAV/NV_IDL33 | 7963 |
| `eggs/NORVIL/odd/sounds/NV_IDLE3.wav` | sounds | WAV/NV_IDLE3 | 10968 |
| `eggs/NORVIL/odd/sounds/NV_IDLE4.wav` | sounds | WAV/NV_IDLE4 | 6747 |
| `eggs/NORVIL/odd/sounds/NV_IDLE5.wav` | sounds | WAV/NV_IDLE5 | 5340 |
| `eggs/NORVIL/odd/sounds/NV_IDLE8.wav` | sounds | WAV/NV_IDLE8 | 10237 |
| `eggs/NORVIL/odd/sounds/NV_IDLE9.wav` | sounds | WAV/NV_IDLE9 | 19430 |
| `eggs/NORVIL/odd/sounds/NV_LAFF1.wav` | sounds | WAV/NV_LAFF1 | 17400 |
| `eggs/NORVIL/odd/sounds/NV_LAFF2.wav` | sounds | WAV/NV_LAFF2 | 5897 |
| `eggs/NORVIL/odd/sounds/NV_LAFF3.wav` | sounds | WAV/NV_LAFF3 | 8877 |
| `eggs/NORVIL/odd/sounds/NV_LAFF4.wav` | sounds | WAV/NV_LAFF4 | 25176 |
| `eggs/NORVIL/odd/sounds/NV_LAFF5.wav` | sounds | WAV/NV_LAFF5 | 12439 |
| `eggs/NORVIL/odd/sounds/NV_LAFF6.wav` | sounds | WAV/NV_LAFF6 | 18640 |
| `eggs/NORVIL/odd/sounds/NV_ODDD2.wav` | sounds | WAV/NV_ODDD2 | 2346 |
| `eggs/NORVIL/odd/sounds/NV_ODDD3.wav` | sounds | WAV/NV_ODDD3 | 3763 |
| `eggs/NORVIL/odd/sounds/NV_ODDD4.wav` | sounds | WAV/NV_ODDD4 | 3940 |
| `eggs/NORVIL/odd/sounds/NV_ODDD5.wav` | sounds | WAV/NV_ODDD5 | 14518 |
| `eggs/NORVIL/odd/sounds/NV_PAIN1.wav` | sounds | WAV/NV_PAIN1 | 5888 |
| `eggs/NORVIL/odd/sounds/NV_PAIN2.wav` | sounds | WAV/NV_PAIN2 | 8996 |
| `eggs/NORVIL/odd/sounds/NV_PAIN3.wav` | sounds | WAV/NV_PAIN3 | 10050 |
| `eggs/NORVIL/odd/sounds/NV_PAIN4.wav` (same bytes as `eggs/GRINNZ/odd/sounds/GZ_PAIN4.wav`) | sounds | WAV/NV_PAIN4 | 6774 |
| `eggs/NORVIL/odd/sounds/NV_PAIN5.wav` | sounds | WAV/NV_PAIN5 | 11113 |
| `eggs/NORVIL/odd/sounds/NV_PAIN7.wav` | sounds | WAV/NV_PAIN7 | 8810 |
| `eggs/NORVIL/odd/sounds/NV_PAIN8.wav` | sounds | WAV/NV_PAIN8 | 13214 |
| `eggs/NORVIL/odd/sounds/NV_PICK1.wav` | sounds | WAV/NV_PICK1 | 8013 |
| `eggs/NORVIL/odd/sounds/NV_PLAY1.wav` | sounds | WAV/NV_PLAY1 | 8279 |
| `eggs/NORVIL/odd/sounds/NV_PLAY2.wav` | sounds | WAV/NV_PLAY2 | 7217 |
| `eggs/NORVIL/odd/sounds/NV_PLAY3.wav` | sounds | WAV/NV_PLAY3 | 4211 |
| `eggs/NORVIL/odd/sounds/NV_PLAY4.wav` | sounds | WAV/NV_PLAY4 | 11062 |
| `eggs/NORVIL/odd/sounds/NV_PLAY5.wav` | sounds | WAV/NV_PLAY5 | 4499 |
| `eggs/NORVIL/odd/sounds/NV_PLAY6.wav` | sounds | WAV/NV_PLAY6 | 5379 |
| `eggs/NORVIL/odd/sounds/NV_PLES1.wav` | sounds | WAV/NV_PLES1 | 19348 |
| `eggs/NORVIL/odd/sounds/NV_PLES3.wav` | sounds | WAV/NV_PLES3 | 40423 |
| `eggs/NORVIL/odd/sounds/NV_PLES4.wav` | sounds | WAV/NV_PLES4 | 24944 |
| `eggs/NORVIL/odd/sounds/NV_PONC1.wav` | sounds | WAV/NV_PONC1 | 11733 |
| `eggs/NORVIL/odd/sounds/NV_ROAR1.wav` | sounds | WAV/NV_ROAR1 | 15332 |
| `eggs/NORVIL/odd/sounds/NV_ROAR2.wav` | sounds | WAV/NV_ROAR2 | 13149 |
| `eggs/NORVIL/odd/sounds/NV_SADD1.wav` (same bytes as `eggs/GRINNZ/odd/sounds/GZ_SADD1.wav`) | sounds | WAV/NV_SADD1 | 17046 |
| `eggs/NORVIL/odd/sounds/NV_SADD3.wav` (same bytes as `eggs/GRINNZ/odd/sounds/GZ_SADD3.wav`) | sounds | WAV/NV_SADD3 | 12193 |
| `eggs/NORVIL/odd/sounds/NV_SADD4.wav` | sounds | WAV/NV_SADD4 | 12832 |
| `eggs/NORVIL/odd/sounds/NV_SADD5.wav` | sounds | WAV/NV_SADD5 | 10914 |
| `eggs/NORVIL/odd/sounds/NV_SADD6.wav` | sounds | WAV/NV_SADD6 | 9506 |
| `eggs/NORVIL/odd/sounds/NV_SADD7.wav` | sounds | WAV/NV_SADD7 | 9616 |
| `eggs/NORVIL/odd/sounds/NV_SING1.wav` | sounds | WAV/NV_SING1 | 5682 |
| `eggs/NORVIL/odd/sounds/NV_SING2.wav` | sounds | WAV/NV_SING2 | 9502 |
| `eggs/NORVIL/odd/sounds/NV_SING3.wav` | sounds | WAV/NV_SING3 | 4905 |
| `eggs/NORVIL/odd/sounds/NV_SING4.wav` | sounds | WAV/NV_SING4 | 8054 |
| `eggs/NORVIL/odd/sounds/NV_SING5.wav` | sounds | WAV/NV_SING5 | 4861 |
| `eggs/NORVIL/odd/sounds/NV_SING6.wav` | sounds | WAV/NV_SING6 | 9702 |
| `eggs/NORVIL/odd/sounds/NV_SING7.wav` | sounds | WAV/NV_SING7 | 4618 |
| `eggs/NORVIL/odd/sounds/NV_SING8.wav` | sounds | WAV/NV_SING8 | 9146 |
| `eggs/NORVIL/odd/sounds/NV_SNEZ1.wav` | sounds | WAV/NV_SNEZ1 | 28283 |
| `eggs/NORVIL/odd/sounds/NV_SNEZ2.wav` | sounds | WAV/NV_SNEZ2 | 21503 |
| `eggs/NORVIL/odd/sounds/NV_SNEZ3.wav` | sounds | WAV/NV_SNEZ3 | 21727 |
| `eggs/NORVIL/odd/sounds/NV_SNIF2.wav` | sounds | WAV/NV_SNIF2 | 13684 |
| `eggs/NORVIL/odd/sounds/NV_SNIF3.wav` | sounds | WAV/NV_SNIF3 | 9463 |
| `eggs/NORVIL/odd/sounds/NV_SNIF4.wav` | sounds | WAV/NV_SNIF4 | 11803 |
| `eggs/NORVIL/odd/sounds/NV_SNIF5.wav` | sounds | WAV/NV_SNIF5 | 8820 |
| `eggs/NORVIL/odd/sounds/NV_SNIF6.wav` | sounds | WAV/NV_SNIF6 | 13307 |
| `eggs/NORVIL/odd/sounds/NV_SNIF7.wav` | sounds | WAV/NV_SNIF7 | 17463 |
| `eggs/NORVIL/odd/sounds/NV_SNOR1.wav` | sounds | WAV/NV_SNOR1 | 16506 |
| `eggs/NORVIL/odd/sounds/NV_SNOR2.wav` | sounds | WAV/NV_SNOR2 | 32969 |
| `eggs/NORVIL/odd/sounds/NV_SNOR3.wav` | sounds | WAV/NV_SNOR3 | 14154 |
| `eggs/NORVIL/odd/sounds/NV_SNOR4.wav` | sounds | WAV/NV_SNOR4 | 31507 |
| `eggs/NORVIL/odd/sounds/NV_SNRT1.wav` | sounds | WAV/NV_SNRT1 | 3409 |
| `eggs/NORVIL/odd/sounds/NV_SNRT3.wav` | sounds | WAV/NV_SNRT3 | 8436 |
| `eggs/NORVIL/odd/sounds/NV_SNRT4.wav` | sounds | WAV/NV_SNRT4 | 8341 |
| `eggs/NORVIL/odd/sounds/NV_SNRT6.wav` | sounds | WAV/NV_SNRT6 | 4982 |
| `eggs/NORVIL/odd/sounds/NV_SNRT8.wav` | sounds | WAV/NV_SNRT8 | 4982 |
| `eggs/NORVIL/odd/sounds/NV_SNRT9.wav` | sounds | WAV/NV_SNRT9 | 5100 |
| `eggs/NORVIL/odd/sounds/NV_SOBB1.wav` | sounds | WAV/NV_SOBB1 | 33870 |
| `eggs/NORVIL/odd/sounds/NV_SOBB3.wav` | sounds | WAV/NV_SOBB3 | 24484 |
| `eggs/NORVIL/odd/sounds/NV_SOBB4.wav` | sounds | WAV/NV_SOBB4 | 17821 |
| `eggs/NORVIL/odd/sounds/NV_SOBB5.wav` | sounds | WAV/NV_SOBB5 | 20587 |
| `eggs/NORVIL/odd/sounds/NV_SOBB6.wav` | sounds | WAV/NV_SOBB6 | 49969 |
| `eggs/NORVIL/odd/sounds/NV_SPEC1.wav` | sounds | WAV/NV_SPEC1 | 18101 |
| `eggs/NORVIL/odd/sounds/NV_STRL1.wav` | sounds | WAV/NV_STRL1 | 8367 |
| `eggs/NORVIL/odd/sounds/NV_STRL2.wav` | sounds | WAV/NV_STRL2 | 8544 |
| `eggs/NORVIL/odd/sounds/NV_STRL3.wav` | sounds | WAV/NV_STRL3 | 11378 |
| `eggs/NORVIL/odd/sounds/NV_SWAL2.wav` (same bytes as `eggs/GRINNZ/odd/sounds/GZ_SWAL2.wav`) | sounds | WAV/NV_SWAL2 | 5816 |
| `eggs/NORVIL/odd/sounds/NV_SWAT1.wav` | sounds | WAV/NV_SWAT1 | 15882 |
| `eggs/NORVIL/odd/sounds/NV_SWAT2.wav` | sounds | WAV/NV_SWAT2 | 12439 |
| `eggs/NORVIL/odd/sounds/NV_TDRP1.wav` | sounds | WAV/NV_TDRP1 | 5703 |
| `eggs/NORVIL/odd/sounds/NV_TDRP2.wav` | sounds | WAV/NV_TDRP2 | 4747 |
| `eggs/NORVIL/odd/sounds/NV_TDRP3.wav` | sounds | WAV/NV_TDRP3 | 4441 |
| `eggs/NORVIL/odd/sounds/NV_TDRP5.wav` | sounds | WAV/NV_TDRP5 | 6283 |
| `eggs/NORVIL/odd/sounds/NV_TDRP8.wav` | sounds | WAV/NV_TDRP8 | 4096 |
| `eggs/NORVIL/odd/sounds/NV_TERR1.wav` | sounds | WAV/NV_TERR1 | 21915 |
| `eggs/NORVIL/odd/sounds/NV_TERR2.wav` | sounds | WAV/NV_TERR2 | 17917 |
| `eggs/NORVIL/odd/sounds/NV_TERR3.wav` | sounds | WAV/NV_TERR3 | 12952 |
| `eggs/NORVIL/odd/sounds/NV_WHIN1.wav` | sounds | WAV/NV_WHIN1 | 17189 |
| `eggs/NORVIL/odd/sounds/NV_WHIN2.wav` | sounds | WAV/NV_WHIN2 | 30158 |
| `eggs/NORVIL/odd/sounds/NV_WRES1.wav` | sounds | WAV/NV_WRES1 | 17803 |
| `eggs/NORVIL/odd/sounds/NV_WRES2.wav` | sounds | WAV/NV_WRES2 | 13153 |
| `eggs/NORVIL/odd/sounds/NV_WRES3.wav` | sounds | WAV/NV_WRES3 | 12753 |
| `eggs/NORVIL/odd/sounds/NV_YAWN1.wav` | sounds | WAV/NV_YAWN1 | 40468 |
| `eggs/NORVIL/odd/strings.json` | strings | 6/4 | 17 |
| `eggs/NORVIL/odd/text/NV.def` | text | DEF/NV | 158 |
| `eggs/NORVIL/odd/text/NV.inf` | text | INF/NV | 727 |
| `eggs/NORVIL/odd/text/NV.sdb` | text | SDB/NV | 6983 |
| `eggs/NORVIL/odd/text/NV.stb` | text | STB/NV | 542 |
| `eggs/NORVIL/odd/text/NV.tag` | text | TAG/NV | 15 |
| `eggs/NORVIL/odd/text/NV_SND.txt` | text | TXT/NV_SND | 9443 |
| `eggs/NORVIL/odd/version/1.json` | version | 16/1 | 634 |
| `eggs/NORVIL/odx/names/1.json` | names | 15/1 | 53 |
| `eggs/NORVIL/odx/ne/headers.bin` | ne |  | 1024 |
| `eggs/NORVIL/odx/ne/segment-1.bin` (same bytes as `eggs/NORVIL/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/NORVIL/odx/ne/segment-2.bin` (same bytes as `eggs/NORVIL/odd/ne/segment-2.bin`) | ne |  | 2560 |
| `eggs/NORVIL/odx/strings.json` (same bytes as `eggs/NORVIL/odd/strings.json`) | strings | 6/4 | 17 |
| `eggs/NORVIL/odx/text/NV.rdb` (same bytes as `eggs/NORVIL/odd/text/NV.sdb`) | text | RDB/NV | 6983 |
| `eggs/NORVIL/odx/version/1.json` (same bytes as `eggs/NORVIL/odd/version/1.json`) | version | 16/1 | 634 |
| `eggs/QUADRPUS/odd/bitmaps/FEATHERS.jxl` (same bytes as `common/retail/bitmaps/FEATHERS.jxl`) | bitmaps | BMP/FEATHERS | 2226 |
| `eggs/QUADRPUS/odd/bitmaps/LEOPARD2.jxl` (same bytes as `common/retail/bitmaps/LEOPARD2.jxl`) | bitmaps | BMP/LEOPARD2 | 3652 |
| `eggs/QUADRPUS/odd/bitmaps/SNAKE1.jxl` (same bytes as `common/retail/bitmaps/SNAKE1.jxl`) | bitmaps | BMP/SNAKE1 | 4558 |
| `eggs/QUADRPUS/odd/filmstrips/QP.json` | filmstrips | FLH/QP | 3339 |
| `eggs/QUADRPUS/odd/filmstrips/QP.jxl` | filmstrips | FLM/QP | 15237 |
| `eggs/QUADRPUS/odd/lnz/ANT.lnz` | lnz | LNZ/ANT | 19083 |
| `eggs/QUADRPUS/odd/lnz/ANT2.lnz` | lnz | LNZ/ANT2 | 6496 |
| `eggs/QUADRPUS/odd/lnz/BIGGRUB.lnz` | lnz | LNZ/BIGGRUB | 17892 |
| `eggs/QUADRPUS/odd/lnz/CHICKEN.lnz` (same bytes as `common/retail/lnz/CHICKEN.lnz`) | lnz | LNZ/CHICKEN | 19840 |
| `eggs/QUADRPUS/odd/lnz/HUNTER.lnz` | lnz | LNZ/HUNTER | 18398 |
| `eggs/QUADRPUS/odd/lnz/QP.lnz` (same bytes as `common/base/lnz/QP.lnz`) | lnz | LNZ/QP | 25058 |
| `eggs/QUADRPUS/odd/lnz/QP_SMALL.lnz` | lnz | LNZ/QP_SMALL | 11219 |
| `eggs/QUADRPUS/odd/names/1.json` | names | 15/1 | 5210 |
| `eggs/QUADRPUS/odd/ne/headers.bin` | ne |  | 3072 |
| `eggs/QUADRPUS/odd/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/QUADRPUS/odd/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/QUADRPUS/odd/scripts/QP.json` | scripts | SCP/QP | 313503 |
| `eggs/QUADRPUS/odd/sounds/CAT2.wav` | sounds | WAV/CAT2 | 17160 |
| `eggs/QUADRPUS/odd/sounds/CHICKEN2.wav` (same bytes as `common/retail/sounds/CHICKEN2.wav`) | sounds | WAV/CHICKEN2 | 13548 |
| `eggs/QUADRPUS/odd/sounds/QP_ANGR1.wav` | sounds | WAV/QP_ANGR1 | 28716 |
| `eggs/QUADRPUS/odd/sounds/QP_ANGR2.wav` | sounds | WAV/QP_ANGR2 | 16044 |
| `eggs/QUADRPUS/odd/sounds/QP_ANGR3.wav` | sounds | WAV/QP_ANGR3 | 17452 |
| `eggs/QUADRPUS/odd/sounds/QP_BARF1.wav` | sounds | WAV/QP_BARF1 | 22444 |
| `eggs/QUADRPUS/odd/sounds/QP_BLND1.wav` | sounds | WAV/QP_BLND1 | 7660 |
| `eggs/QUADRPUS/odd/sounds/QP_BLND2.wav` | sounds | WAV/QP_BLND2 | 5868 |
| `eggs/QUADRPUS/odd/sounds/QP_BORE1.wav` | sounds | WAV/QP_BORE1 | 22700 |
| `eggs/QUADRPUS/odd/sounds/QP_BURP3.wav` | sounds | WAV/QP_BURP3 | 20268 |
| `eggs/QUADRPUS/odd/sounds/QP_CALL1.wav` | sounds | WAV/QP_CALL1 | 11564 |
| `eggs/QUADRPUS/odd/sounds/QP_CALL3.wav` | sounds | WAV/QP_CALL3 | 12716 |
| `eggs/QUADRPUS/odd/sounds/QP_CURI1.wav` | sounds | WAV/QP_CURI1 | 24108 |
| `eggs/QUADRPUS/odd/sounds/QP_DELI1.wav` | sounds | WAV/QP_DELI1 | 29676 |
| `eggs/QUADRPUS/odd/sounds/QP_DELI2.wav` | sounds | WAV/QP_DELI2 | 25132 |
| `eggs/QUADRPUS/odd/sounds/QP_DELI3.wav` | sounds | WAV/QP_DELI3 | 23084 |
| `eggs/QUADRPUS/odd/sounds/QP_DRNK1.wav` | sounds | WAV/QP_DRNK1 | 32556 |
| `eggs/QUADRPUS/odd/sounds/QP_DRNK2.wav` | sounds | WAV/QP_DRNK2 | 9964 |
| `eggs/QUADRPUS/odd/sounds/QP_EATG1.wav` | sounds | WAV/QP_EATG1 | 16556 |
| `eggs/QUADRPUS/odd/sounds/QP_EATG2.wav` | sounds | WAV/QP_EATG2 | 18092 |
| `eggs/QUADRPUS/odd/sounds/QP_EATG3.wav` | sounds | WAV/QP_EATG3 | 25004 |
| `eggs/QUADRPUS/odd/sounds/QP_EATG4.wav` | sounds | WAV/QP_EATG4 | 27948 |
| `eggs/QUADRPUS/odd/sounds/QP_EATS1.wav` | sounds | WAV/QP_EATS1 | 16044 |
| `eggs/QUADRPUS/odd/sounds/QP_EATS2.wav` | sounds | WAV/QP_EATS2 | 19628 |
| `eggs/QUADRPUS/odd/sounds/QP_EGGG1.wav` | sounds | WAV/QP_EGGG1 | 20524 |
| `eggs/QUADRPUS/odd/sounds/QP_EGGG2.wav` | sounds | WAV/QP_EGGG2 | 22316 |
| `eggs/QUADRPUS/odd/sounds/QP_EGIN1.wav` | sounds | WAV/QP_EGIN1 | 36084 |
| `eggs/QUADRPUS/odd/sounds/QP_EGOT1.wav` | sounds | WAV/QP_EGOT1 | 47660 |
| `eggs/QUADRPUS/odd/sounds/QP_FEAR3.wav` | sounds | WAV/QP_FEAR3 | 23596 |
| `eggs/QUADRPUS/odd/sounds/QP_FEAR4.wav` | sounds | WAV/QP_FEAR4 | 28460 |
| `eggs/QUADRPUS/odd/sounds/QP_FEAR5.wav` | sounds | WAV/QP_FEAR5 | 21036 |
| `eggs/QUADRPUS/odd/sounds/QP_FEAR6.wav` | sounds | WAV/QP_FEAR6 | 20268 |
| `eggs/QUADRPUS/odd/sounds/QP_FEAR8.wav` | sounds | WAV/QP_FEAR8 | 18732 |
| `eggs/QUADRPUS/odd/sounds/QP_FEAR9.wav` | sounds | WAV/QP_FEAR9 | 27180 |
| `eggs/QUADRPUS/odd/sounds/QP_GIGL1.wav` | sounds | WAV/QP_GIGL1 | 11948 |
| `eggs/QUADRPUS/odd/sounds/QP_GIGL2.wav` | sounds | WAV/QP_GIGL2 | 13812 |
| `eggs/QUADRPUS/odd/sounds/QP_GIGL3.wav` | sounds | WAV/QP_GIGL3 | 26028 |
| `eggs/QUADRPUS/odd/sounds/QP_GIGL4.wav` | sounds | WAV/QP_GIGL4 | 13880 |
| `eggs/QUADRPUS/odd/sounds/QP_GIGL5.wav` | sounds | WAV/QP_GIGL5 | 13612 |
| `eggs/QUADRPUS/odd/sounds/QP_HICC1.wav` | sounds | WAV/QP_HICC1 | 10540 |
| `eggs/QUADRPUS/odd/sounds/QP_HISS2.wav` | sounds | WAV/QP_HISS2 | 34348 |
| `eggs/QUADRPUS/odd/sounds/QP_HISS3.wav` | sounds | WAV/QP_HISS3 | 27436 |
| `eggs/QUADRPUS/odd/sounds/QP_HNGR1.wav` | sounds | WAV/QP_HNGR1 | 31020 |
| `eggs/QUADRPUS/odd/sounds/QP_HNGR3.wav` | sounds | WAV/QP_HNGR3 | 29996 |
| `eggs/QUADRPUS/odd/sounds/QP_HOWL1.wav` | sounds | WAV/QP_HOWL1 | 32300 |
| `eggs/QUADRPUS/odd/sounds/QP_HOWL2.wav` | sounds | WAV/QP_HOWL2 | 34604 |
| `eggs/QUADRPUS/odd/sounds/QP_HOWL3.wav` | sounds | WAV/QP_HOWL3 | 22188 |
| `eggs/QUADRPUS/odd/sounds/QP_HOWL4.wav` | sounds | WAV/QP_HOWL4 | 25790 |
| `eggs/QUADRPUS/odd/sounds/QP_IDL10.wav` | sounds | WAV/QP_IDL10 | 19500 |
| `eggs/QUADRPUS/odd/sounds/QP_IDL11.wav` | sounds | WAV/QP_IDL11 | 21548 |
| `eggs/QUADRPUS/odd/sounds/QP_IDL12.wav` | sounds | WAV/QP_IDL12 | 20524 |
| `eggs/QUADRPUS/odd/sounds/QP_IDL13.wav` | sounds | WAV/QP_IDL13 | 19500 |
| `eggs/QUADRPUS/odd/sounds/QP_IDLE1.wav` | sounds | WAV/QP_IDLE1 | 15276 |
| `eggs/QUADRPUS/odd/sounds/QP_IDLE2.wav` | sounds | WAV/QP_IDLE2 | 15532 |
| `eggs/QUADRPUS/odd/sounds/QP_IDLE7.wav` | sounds | WAV/QP_IDLE7 | 14124 |
| `eggs/QUADRPUS/odd/sounds/QP_IDLE8.wav` | sounds | WAV/QP_IDLE8 | 13100 |
| `eggs/QUADRPUS/odd/sounds/QP_IDLE9.wav` | sounds | WAV/QP_IDLE9 | 18220 |
| `eggs/QUADRPUS/odd/sounds/QP_JUMP1.wav` | sounds | WAV/QP_JUMP1 | 28204 |
| `eggs/QUADRPUS/odd/sounds/QP_LAFF1.wav` | sounds | WAV/QP_LAFF1 | 19500 |
| `eggs/QUADRPUS/odd/sounds/QP_LAFF3.wav` | sounds | WAV/QP_LAFF3 | 22060 |
| `eggs/QUADRPUS/odd/sounds/QP_LAFF4.wav` | sounds | WAV/QP_LAFF4 | 18348 |
| `eggs/QUADRPUS/odd/sounds/QP_LAFF5.wav` | sounds | WAV/QP_LAFF5 | 18476 |
| `eggs/QUADRPUS/odd/sounds/QP_LAFF6.wav` | sounds | WAV/QP_LAFF6 | 17964 |
| `eggs/QUADRPUS/odd/sounds/QP_LAFF7.wav` | sounds | WAV/QP_LAFF7 | 26156 |
| `eggs/QUADRPUS/odd/sounds/QP_ODDD1.wav` | sounds | WAV/QP_ODDD1 | 38700 |
| `eggs/QUADRPUS/odd/sounds/QP_ODDD3.wav` | sounds | WAV/QP_ODDD3 | 24620 |
| `eggs/QUADRPUS/odd/sounds/QP_ODDD4.wav` | sounds | WAV/QP_ODDD4 | 30764 |
| `eggs/QUADRPUS/odd/sounds/QP_PAIN1.wav` | sounds | WAV/QP_PAIN1 | 19884 |
| `eggs/QUADRPUS/odd/sounds/QP_PAIN2.wav` | sounds | WAV/QP_PAIN2 | 23468 |
| `eggs/QUADRPUS/odd/sounds/QP_PAIN3.wav` | sounds | WAV/QP_PAIN3 | 13996 |
| `eggs/QUADRPUS/odd/sounds/QP_PAIN4.wav` | sounds | WAV/QP_PAIN4 | 19244 |
| `eggs/QUADRPUS/odd/sounds/QP_PICK1.wav` | sounds | WAV/QP_PICK1 | 8556 |
| `eggs/QUADRPUS/odd/sounds/QP_PICK2.wav` | sounds | WAV/QP_PICK2 | 10028 |
| `eggs/QUADRPUS/odd/sounds/QP_PLAY3.wav` | sounds | WAV/QP_PLAY3 | 8236 |
| `eggs/QUADRPUS/odd/sounds/QP_PLAY4.wav` | sounds | WAV/QP_PLAY4 | 8492 |
| `eggs/QUADRPUS/odd/sounds/QP_PLES1.wav` | sounds | WAV/QP_PLES1 | 34348 |
| `eggs/QUADRPUS/odd/sounds/QP_PLES2.wav` | sounds | WAV/QP_PLES2 | 36140 |
| `eggs/QUADRPUS/odd/sounds/QP_PLES3.wav` | sounds | WAV/QP_PLES3 | 44332 |
| `eggs/QUADRPUS/odd/sounds/QP_PONC2.wav` | sounds | WAV/QP_PONC2 | 25900 |
| `eggs/QUADRPUS/odd/sounds/QP_ROAR1.wav` | sounds | WAV/QP_ROAR1 | 25132 |
| `eggs/QUADRPUS/odd/sounds/QP_ROAR2.wav` | sounds | WAV/QP_ROAR2 | 24620 |
| `eggs/QUADRPUS/odd/sounds/QP_SADD1.wav` | sounds | WAV/QP_SADD1 | 19756 |
| `eggs/QUADRPUS/odd/sounds/QP_SADD2.wav` | sounds | WAV/QP_SADD2 | 20908 |
| `eggs/QUADRPUS/odd/sounds/QP_SADD3.wav` | sounds | WAV/QP_SADD3 | 20908 |
| `eggs/QUADRPUS/odd/sounds/QP_SADD4.wav` | sounds | WAV/QP_SADD4 | 40492 |
| `eggs/QUADRPUS/odd/sounds/QP_SADD5.wav` | sounds | WAV/QP_SADD5 | 30354 |
| `eggs/QUADRPUS/odd/sounds/QP_SCRH1.wav` | sounds | WAV/QP_SCRH1 | 26668 |
| `eggs/QUADRPUS/odd/sounds/QP_SCRH2.wav` | sounds | WAV/QP_SCRH2 | 21292 |
| `eggs/QUADRPUS/odd/sounds/QP_SING1.wav` | sounds | WAV/QP_SING1 | 12140 |
| `eggs/QUADRPUS/odd/sounds/QP_SING2.wav` | sounds | WAV/QP_SING2 | 14892 |
| `eggs/QUADRPUS/odd/sounds/QP_SING5.wav` | sounds | WAV/QP_SING5 | 11628 |
| `eggs/QUADRPUS/odd/sounds/QP_SING6.wav` | sounds | WAV/QP_SING6 | 9836 |
| `eggs/QUADRPUS/odd/sounds/QP_SING7.wav` | sounds | WAV/QP_SING7 | 12844 |
| `eggs/QUADRPUS/odd/sounds/QP_SNEZ1.wav` | sounds | WAV/QP_SNEZ1 | 11052 |
| `eggs/QUADRPUS/odd/sounds/QP_SNOR1.wav` | sounds | WAV/QP_SNOR1 | 40236 |
| `eggs/QUADRPUS/odd/sounds/QP_SNOR2.wav` | sounds | WAV/QP_SNOR2 | 39468 |
| `eggs/QUADRPUS/odd/sounds/QP_SNOR3.wav` | sounds | WAV/QP_SNOR3 | 19116 |
| `eggs/QUADRPUS/odd/sounds/QP_SNOR4.wav` | sounds | WAV/QP_SNOR4 | 29484 |
| `eggs/QUADRPUS/odd/sounds/QP_SOBB1.wav` | sounds | WAV/QP_SOBB1 | 31788 |
| `eggs/QUADRPUS/odd/sounds/QP_SOBB2.wav` | sounds | WAV/QP_SOBB2 | 38188 |
| `eggs/QUADRPUS/odd/sounds/QP_STRG3.wav` | sounds | WAV/QP_STRG3 | 16556 |
| `eggs/QUADRPUS/odd/sounds/QP_STRG4.wav` | sounds | WAV/QP_STRG4 | 10796 |
| `eggs/QUADRPUS/odd/sounds/QP_STRL1.wav` | sounds | WAV/QP_STRL1 | 11692 |
| `eggs/QUADRPUS/odd/sounds/QP_STRL2.wav` | sounds | WAV/QP_STRL2 | 12204 |
| `eggs/QUADRPUS/odd/sounds/QP_SWAL2.wav` | sounds | WAV/QP_SWAL2 | 8364 |
| `eggs/QUADRPUS/odd/sounds/QP_SWAT1.wav` | sounds | WAV/QP_SWAT1 | 7596 |
| `eggs/QUADRPUS/odd/sounds/QP_SWAT2.wav` | sounds | WAV/QP_SWAT2 | 6572 |
| `eggs/QUADRPUS/odd/sounds/QP_SWAT3.wav` | sounds | WAV/QP_SWAT3 | 8492 |
| `eggs/QUADRPUS/odd/sounds/QP_SWAT4.wav` | sounds | WAV/QP_SWAT4 | 7020 |
| `eggs/QUADRPUS/odd/sounds/QP_TERR1.wav` | sounds | WAV/QP_TERR1 | 38956 |
| `eggs/QUADRPUS/odd/sounds/QP_TERR2.wav` | sounds | WAV/QP_TERR2 | 28716 |
| `eggs/QUADRPUS/odd/sounds/QP_WHIN1.wav` | sounds | WAV/QP_WHIN1 | 23340 |
| `eggs/QUADRPUS/odd/sounds/QP_WRES1.wav` | sounds | WAV/QP_WRES1 | 7404 |
| `eggs/QUADRPUS/odd/sounds/QP_WRES2.wav` | sounds | WAV/QP_WRES2 | 7468 |
| `eggs/QUADRPUS/odd/sounds/QP_WRES3.wav` | sounds | WAV/QP_WRES3 | 12908 |
| `eggs/QUADRPUS/odd/sounds/QP_YAWN1.wav` | sounds | WAV/QP_YAWN1 | 43308 |
| `eggs/QUADRPUS/odd/strings.json` | strings | 6/4, 6/63 | 93 |
| `eggs/QUADRPUS/odd/text/QP.def` | text | DEF/QP | 196 |
| `eggs/QUADRPUS/odd/text/QP.inf` (same bytes as `common/base/text/QP.inf`) | text | INF/QP | 481 |
| `eggs/QUADRPUS/odd/text/QP.sdb` | text | SDB/QP | 7444 |
| `eggs/QUADRPUS/odd/text/QP.stb` | text | STB/QP | 460 |
| `eggs/QUADRPUS/odd/text/QP.tag` (same bytes as `common/base/text/QP.tag`) | text | TAG/QP | 16 |
| `eggs/QUADRPUS/odd/text/QP_SND.txt` | text | TXT/QP_SND | 8919 |
| `eggs/QUADRPUS/odd/version/1.json` (same bytes as `eggs/DYNAROO/odd/version/1.json`) | version | 16/1 | 635 |
| `eggs/QUADRPUS/odx/names/1.json` | names | 15/1 | 53 |
| `eggs/QUADRPUS/odx/ne/headers.bin` | ne |  | 1024 |
| `eggs/QUADRPUS/odx/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/QUADRPUS/odx/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/QUADRPUS/odx/strings.json` | strings | 6/4 | 17 |
| `eggs/QUADRPUS/odx/text/QP.rdb` (same bytes as `eggs/QUADRPUS/odd/text/QP.sdb`) | text | RDB/QP | 7444 |
| `eggs/QUADRPUS/odx/version/1.json` (same bytes as `eggs/DYNAROO/odx/version/1.json`) | version | 16/1 | 638 |
| `eggs/SKORCH/odd/bitmaps/A3.jxl` | bitmaps | BMP/A3 | 3046 |
| `eggs/SKORCH/odd/bitmaps/FEATHERS.jxl` (same bytes as `common/retail/bitmaps/FEATHERS.jxl`) | bitmaps | BMP/FEATHERS | 2226 |
| `eggs/SKORCH/odd/bitmaps/HAIR10.jxl` (same bytes as `common/base/bitmaps/HAIR10.jxl`) | bitmaps | BMP/HAIR10 | 3989 |
| `eggs/SKORCH/odd/bitmaps/LAVA.jxl` | bitmaps | BMP/LAVA | 3690 |
| `eggs/SKORCH/odd/bitmaps/SNAKE1.jxl` (same bytes as `common/retail/bitmaps/SNAKE1.jxl`) | bitmaps | BMP/SNAKE1 | 4558 |
| `eggs/SKORCH/odd/filmstrips/PF.json` | filmstrips | FLH/PF | 3338 |
| `eggs/SKORCH/odd/filmstrips/PF.jxl` | filmstrips | FLM/PF | 18395 |
| `eggs/SKORCH/odd/lnz/FUTURE10.lnz` | lnz | LNZ/FUTURE10 | 27398 |
| `eggs/SKORCH/odd/lnz/FUTURE11.lnz` | lnz | LNZ/FUTURE11 | 27058 |
| `eggs/SKORCH/odd/lnz/PF.lnz` | lnz | LNZ/PF | 28951 |
| `eggs/SKORCH/odd/lnz/PF_SMALL.lnz` | lnz | LNZ/PF_SMALL | 24318 |
| `eggs/SKORCH/odd/names/1.json` | names | 15/1 | 6541 |
| `eggs/SKORCH/odd/ne/headers.bin` | ne |  | 3072 |
| `eggs/SKORCH/odd/ne/segment-1.bin` (same bytes as `eggs/NORVIL/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/SKORCH/odd/ne/segment-2.bin` (same bytes as `eggs/NORVIL/odd/ne/segment-2.bin`) | ne |  | 2560 |
| `eggs/SKORCH/odd/scripts/PF.json` | scripts | SCP/PF | 321399 |
| `eggs/SKORCH/odd/sounds/PF_ANGR1.wav` | sounds | WAV/PF_ANGR1 | 34250 |
| `eggs/SKORCH/odd/sounds/PF_ANGR2.wav` | sounds | WAV/PF_ANGR2 | 22118 |
| `eggs/SKORCH/odd/sounds/PF_ANGR3.wav` | sounds | WAV/PF_ANGR3 | 14113 |
| `eggs/SKORCH/odd/sounds/PF_BARF1.wav` | sounds | WAV/PF_BARF1 | 16449 |
| `eggs/SKORCH/odd/sounds/PF_BLND1.wav` | sounds | WAV/PF_BLND1 | 12296 |
| `eggs/SKORCH/odd/sounds/PF_BLND2.wav` | sounds | WAV/PF_BLND2 | 4984 |
| `eggs/SKORCH/odd/sounds/PF_BURP1.wav` | sounds | WAV/PF_BURP1 | 30196 |
| `eggs/SKORCH/odd/sounds/PF_CURI1.wav` | sounds | WAV/PF_CURI1 | 7850 |
| `eggs/SKORCH/odd/sounds/PF_CURI2.wav` | sounds | WAV/PF_CURI2 | 17318 |
| `eggs/SKORCH/odd/sounds/PF_CURI4.wav` | sounds | WAV/PF_CURI4 | 18603 |
| `eggs/SKORCH/odd/sounds/PF_CURI5.wav` | sounds | WAV/PF_CURI5 | 19261 |
| `eggs/SKORCH/odd/sounds/PF_CURI6.wav` | sounds | WAV/PF_CURI6 | 11548 |
| `eggs/SKORCH/odd/sounds/PF_DELI1.wav` | sounds | WAV/PF_DELI1 | 20771 |
| `eggs/SKORCH/odd/sounds/PF_DISG3.wav` | sounds | WAV/PF_DISG3 | 13000 |
| `eggs/SKORCH/odd/sounds/PF_DISG5.wav` | sounds | WAV/PF_DISG5 | 19174 |
| `eggs/SKORCH/odd/sounds/PF_EATG1.wav` | sounds | WAV/PF_EATG1 | 13983 |
| `eggs/SKORCH/odd/sounds/PF_EATG2.wav` | sounds | WAV/PF_EATG2 | 10710 |
| `eggs/SKORCH/odd/sounds/PF_EATG3.wav` | sounds | WAV/PF_EATG3 | 8338 |
| `eggs/SKORCH/odd/sounds/PF_EATG4.wav` | sounds | WAV/PF_EATG4 | 9119 |
| `eggs/SKORCH/odd/sounds/PF_EATS1.wav` | sounds | WAV/PF_EATS1 | 15403 |
| `eggs/SKORCH/odd/sounds/PF_EATS2.wav` | sounds | WAV/PF_EATS2 | 8364 |
| `eggs/SKORCH/odd/sounds/PF_EATS3.wav` | sounds | WAV/PF_EATS3 | 11980 |
| `eggs/SKORCH/odd/sounds/PF_EATS4.wav` | sounds | WAV/PF_EATS4 | 8569 |
| `eggs/SKORCH/odd/sounds/PF_EGGG1.wav` | sounds | WAV/PF_EGGG1 | 17581 |
| `eggs/SKORCH/odd/sounds/PF_EGGG2.wav` | sounds | WAV/PF_EGGG2 | 16044 |
| `eggs/SKORCH/odd/sounds/PF_EGIN1.wav` | sounds | WAV/PF_EGIN1 | 31187 |
| `eggs/SKORCH/odd/sounds/PF_EGOT2.wav` | sounds | WAV/PF_EGOT2 | 51455 |
| `eggs/SKORCH/odd/sounds/PF_FEAR1.wav` | sounds | WAV/PF_FEAR1 | 24615 |
| `eggs/SKORCH/odd/sounds/PF_FEAR2.wav` | sounds | WAV/PF_FEAR2 | 17485 |
| `eggs/SKORCH/odd/sounds/PF_FEAR3.wav` | sounds | WAV/PF_FEAR3 | 16084 |
| `eggs/SKORCH/odd/sounds/PF_FEAR4.wav` | sounds | WAV/PF_FEAR4 | 10628 |
| `eggs/SKORCH/odd/sounds/PF_FIRE1.wav` | sounds | WAV/PF_FIRE1 | 37121 |
| `eggs/SKORCH/odd/sounds/PF_FIRE3.wav` | sounds | WAV/PF_FIRE3 | 28707 |
| `eggs/SKORCH/odd/sounds/PF_FIRE4.wav` | sounds | WAV/PF_FIRE4 | 23256 |
| `eggs/SKORCH/odd/sounds/PF_FOOT1.wav` | sounds | WAV/PF_FOOT1 | 15974 |
| `eggs/SKORCH/odd/sounds/PF_FOOT2.wav` | sounds | WAV/PF_FOOT2 | 14385 |
| `eggs/SKORCH/odd/sounds/PF_FOOT3.wav` | sounds | WAV/PF_FOOT3 | 15288 |
| `eggs/SKORCH/odd/sounds/PF_FOOT4.wav` | sounds | WAV/PF_FOOT4 | 15054 |
| `eggs/SKORCH/odd/sounds/PF_FOOT5.wav` | sounds | WAV/PF_FOOT5 | 8262 |
| `eggs/SKORCH/odd/sounds/PF_FOOT6.wav` | sounds | WAV/PF_FOOT6 | 5722 |
| `eggs/SKORCH/odd/sounds/PF_FOOT7.wav` | sounds | WAV/PF_FOOT7 | 7275 |
| `eggs/SKORCH/odd/sounds/PF_FOOT8.wav` | sounds | WAV/PF_FOOT8 | 7555 |
| `eggs/SKORCH/odd/sounds/PF_GIGL1.wav` | sounds | WAV/PF_GIGL1 | 24135 |
| `eggs/SKORCH/odd/sounds/PF_GIGL2.wav` | sounds | WAV/PF_GIGL2 | 20266 |
| `eggs/SKORCH/odd/sounds/PF_GIGL5.wav` | sounds | WAV/PF_GIGL5 | 17914 |
| `eggs/SKORCH/odd/sounds/PF_GIGL6.wav` | sounds | WAV/PF_GIGL6 | 27488 |
| `eggs/SKORCH/odd/sounds/PF_GIGL7.wav` | sounds | WAV/PF_GIGL7 | 15143 |
| `eggs/SKORCH/odd/sounds/PF_GIGL8.wav` | sounds | WAV/PF_GIGL8 | 29462 |
| `eggs/SKORCH/odd/sounds/PF_GROS1.wav` | sounds | WAV/PF_GROS1 | 15379 |
| `eggs/SKORCH/odd/sounds/PF_HICC1.wav` | sounds | WAV/PF_HICC1 | 10714 |
| `eggs/SKORCH/odd/sounds/PF_HICC2.wav` | sounds | WAV/PF_HICC2 | 8367 |
| `eggs/SKORCH/odd/sounds/PF_HISS1.wav` | sounds | WAV/PF_HISS1 | 39882 |
| `eggs/SKORCH/odd/sounds/PF_HISS3.wav` | sounds | WAV/PF_HISS3 | 36568 |
| `eggs/SKORCH/odd/sounds/PF_HOWL4.wav` | sounds | WAV/PF_HOWL4 | 27535 |
| `eggs/SKORCH/odd/sounds/PF_HOWL5.wav` | sounds | WAV/PF_HOWL5 | 23977 |
| `eggs/SKORCH/odd/sounds/PF_HOWL8.wav` | sounds | WAV/PF_HOWL8 | 26172 |
| `eggs/SKORCH/odd/sounds/PF_HOWL9.wav` | sounds | WAV/PF_HOWL9 | 32349 |
| `eggs/SKORCH/odd/sounds/PF_IDL11.wav` | sounds | WAV/PF_IDL11 | 21794 |
| `eggs/SKORCH/odd/sounds/PF_IDL12.wav` | sounds | WAV/PF_IDL12 | 16452 |
| `eggs/SKORCH/odd/sounds/PF_IDL14.wav` | sounds | WAV/PF_IDL14 | 22190 |
| `eggs/SKORCH/odd/sounds/PF_IDL15.wav` | sounds | WAV/PF_IDL15 | 26921 |
| `eggs/SKORCH/odd/sounds/PF_IDL16.wav` | sounds | WAV/PF_IDL16 | 17698 |
| `eggs/SKORCH/odd/sounds/PF_IDLE1.wav` | sounds | WAV/PF_IDLE1 | 22960 |
| `eggs/SKORCH/odd/sounds/PF_IDLE2.wav` | sounds | WAV/PF_IDLE2 | 11644 |
| `eggs/SKORCH/odd/sounds/PF_IDLE6.wav` | sounds | WAV/PF_IDLE6 | 11714 |
| `eggs/SKORCH/odd/sounds/PF_IDLE7.wav` | sounds | WAV/PF_IDLE7 | 11799 |
| `eggs/SKORCH/odd/sounds/PF_IDLE8.wav` | sounds | WAV/PF_IDLE8 | 11536 |
| `eggs/SKORCH/odd/sounds/PF_IDLE9.wav` | sounds | WAV/PF_IDLE9 | 7725 |
| `eggs/SKORCH/odd/sounds/PF_LAFF1.wav` | sounds | WAV/PF_LAFF1 | 36955 |
| `eggs/SKORCH/odd/sounds/PF_LAFF2.wav` | sounds | WAV/PF_LAFF2 | 33627 |
| `eggs/SKORCH/odd/sounds/PF_LAFF3.wav` | sounds | WAV/PF_LAFF3 | 18467 |
| `eggs/SKORCH/odd/sounds/PF_LAFF4.wav` | sounds | WAV/PF_LAFF4 | 26066 |
| `eggs/SKORCH/odd/sounds/PF_LAFF6.wav` | sounds | WAV/PF_LAFF6 | 27679 |
| `eggs/SKORCH/odd/sounds/PF_LAFF7.wav` | sounds | WAV/PF_LAFF7 | 22528 |
| `eggs/SKORCH/odd/sounds/PF_ODDD1.wav` | sounds | WAV/PF_ODDD1 | 33645 |
| `eggs/SKORCH/odd/sounds/PF_ODDD2.wav` | sounds | WAV/PF_ODDD2 | 35270 |
| `eggs/SKORCH/odd/sounds/PF_ODDD3.wav` | sounds | WAV/PF_ODDD3 | 20703 |
| `eggs/SKORCH/odd/sounds/PF_PAIN2.wav` | sounds | WAV/PF_PAIN2 | 17664 |
| `eggs/SKORCH/odd/sounds/PF_PAIN3.wav` | sounds | WAV/PF_PAIN3 | 8271 |
| `eggs/SKORCH/odd/sounds/PF_PAIN4.wav` | sounds | WAV/PF_PAIN4 | 10536 |
| `eggs/SKORCH/odd/sounds/PF_PICK1.wav` | sounds | WAV/PF_PICK1 | 7711 |
| `eggs/SKORCH/odd/sounds/PF_PICK4.wav` | sounds | WAV/PF_PICK4 | 10801 |
| `eggs/SKORCH/odd/sounds/PF_PICK5.wav` | sounds | WAV/PF_PICK5 | 12467 |
| `eggs/SKORCH/odd/sounds/PF_PICK6.wav` | sounds | WAV/PF_PICK6 | 4485 |
| `eggs/SKORCH/odd/sounds/PF_PICK7.wav` | sounds | WAV/PF_PICK7 | 6017 |
| `eggs/SKORCH/odd/sounds/PF_PICK8.wav` | sounds | WAV/PF_PICK8 | 6375 |
| `eggs/SKORCH/odd/sounds/PF_PLAY1.wav` | sounds | WAV/PF_PLAY1 | 8058 |
| `eggs/SKORCH/odd/sounds/PF_PLAY3.wav` | sounds | WAV/PF_PLAY3 | 8771 |
| `eggs/SKORCH/odd/sounds/PF_PLAY4.wav` | sounds | WAV/PF_PLAY4 | 6513 |
| `eggs/SKORCH/odd/sounds/PF_PLES3.wav` | sounds | WAV/PF_PLES3 | 58062 |
| `eggs/SKORCH/odd/sounds/PF_PLES4.wav` | sounds | WAV/PF_PLES4 | 38981 |
| `eggs/SKORCH/odd/sounds/PF_PLES5.wav` | sounds | WAV/PF_PLES5 | 29483 |
| `eggs/SKORCH/odd/sounds/PF_PONC1.wav` | sounds | WAV/PF_PONC1 | 14737 |
| `eggs/SKORCH/odd/sounds/PF_RATL1.wav` | sounds | WAV/PF_RATL1 | 22252 |
| `eggs/SKORCH/odd/sounds/PF_RATL2.wav` | sounds | WAV/PF_RATL2 | 17132 |
| `eggs/SKORCH/odd/sounds/PF_ROAR1.wav` | sounds | WAV/PF_ROAR1 | 45785 |
| `eggs/SKORCH/odd/sounds/PF_ROAR2.wav` | sounds | WAV/PF_ROAR2 | 37979 |
| `eggs/SKORCH/odd/sounds/PF_ROAR3.wav` | sounds | WAV/PF_ROAR3 | 46513 |
| `eggs/SKORCH/odd/sounds/PF_ROAR4.wav` | sounds | WAV/PF_ROAR4 | 31654 |
| `eggs/SKORCH/odd/sounds/PF_SADD1.wav` | sounds | WAV/PF_SADD1 | 37792 |
| `eggs/SKORCH/odd/sounds/PF_SADD3.wav` | sounds | WAV/PF_SADD3 | 30592 |
| `eggs/SKORCH/odd/sounds/PF_SADD4.wav` | sounds | WAV/PF_SADD4 | 49607 |
| `eggs/SKORCH/odd/sounds/PF_SADD5.wav` | sounds | WAV/PF_SADD5 | 21377 |
| `eggs/SKORCH/odd/sounds/PF_SCRH1.wav` | sounds | WAV/PF_SCRH1 | 39020 |
| `eggs/SKORCH/odd/sounds/PF_SCRH2.wav` | sounds | WAV/PF_SCRH2 | 39264 |
| `eggs/SKORCH/odd/sounds/PF_SCRH3.wav` | sounds | WAV/PF_SCRH3 | 13228 |
| `eggs/SKORCH/odd/sounds/PF_SCRH4.wav` | sounds | WAV/PF_SCRH4 | 17874 |
| `eggs/SKORCH/odd/sounds/PF_SING1.wav` | sounds | WAV/PF_SING1 | 6703 |
| `eggs/SKORCH/odd/sounds/PF_SING2.wav` | sounds | WAV/PF_SING2 | 6351 |
| `eggs/SKORCH/odd/sounds/PF_SING3.wav` | sounds | WAV/PF_SING3 | 5307 |
| `eggs/SKORCH/odd/sounds/PF_SING4.wav` | sounds | WAV/PF_SING4 | 5473 |
| `eggs/SKORCH/odd/sounds/PF_SING5.wav` | sounds | WAV/PF_SING5 | 5682 |
| `eggs/SKORCH/odd/sounds/PF_SING6.wav` | sounds | WAV/PF_SING6 | 5873 |
| `eggs/SKORCH/odd/sounds/PF_SING7.wav` | sounds | WAV/PF_SING7 | 6384 |
| `eggs/SKORCH/odd/sounds/PF_SING8.wav` | sounds | WAV/PF_SING8 | 6458 |
| `eggs/SKORCH/odd/sounds/PF_SING9.wav` | sounds | WAV/PF_SING9 | 10910 |
| `eggs/SKORCH/odd/sounds/PF_SNEZ1.wav` | sounds | WAV/PF_SNEZ1 | 33187 |
| `eggs/SKORCH/odd/sounds/PF_SNG10.wav` | sounds | WAV/PF_SNG10 | 9748 |
| `eggs/SKORCH/odd/sounds/PF_SNG11.wav` | sounds | WAV/PF_SNG11 | 8040 |
| `eggs/SKORCH/odd/sounds/PF_SNG12.wav` | sounds | WAV/PF_SNG12 | 7811 |
| `eggs/SKORCH/odd/sounds/PF_SNG13.wav` | sounds | WAV/PF_SNG13 | 7991 |
| `eggs/SKORCH/odd/sounds/PF_SNG14.wav` | sounds | WAV/PF_SNG14 | 8519 |
| `eggs/SKORCH/odd/sounds/PF_SNG15.wav` | sounds | WAV/PF_SNG15 | 7987 |
| `eggs/SKORCH/odd/sounds/PF_SNG16.wav` | sounds | WAV/PF_SNG16 | 7460 |
| `eggs/SKORCH/odd/sounds/PF_SNOR1.wav` | sounds | WAV/PF_SNOR1 | 11299 |
| `eggs/SKORCH/odd/sounds/PF_SNOR3.wav` | sounds | WAV/PF_SNOR3 | 14386 |
| `eggs/SKORCH/odd/sounds/PF_SNOR6.wav` | sounds | WAV/PF_SNOR6 | 19882 |
| `eggs/SKORCH/odd/sounds/PF_SNOR7.wav` | sounds | WAV/PF_SNOR7 | 13619 |
| `eggs/SKORCH/odd/sounds/PF_SNRT1.wav` | sounds | WAV/PF_SNRT1 | 11975 |
| `eggs/SKORCH/odd/sounds/PF_SNRT4.wav` | sounds | WAV/PF_SNRT4 | 11111 |
| `eggs/SKORCH/odd/sounds/PF_SNRT5.wav` | sounds | WAV/PF_SNRT5 | 8521 |
| `eggs/SKORCH/odd/sounds/PF_SNRT7.wav` | sounds | WAV/PF_SNRT7 | 8341 |
| `eggs/SKORCH/odd/sounds/PF_STRG1.wav` | sounds | WAV/PF_STRG1 | 13889 |
| `eggs/SKORCH/odd/sounds/PF_STRG3.wav` | sounds | WAV/PF_STRG3 | 15649 |
| `eggs/SKORCH/odd/sounds/PF_STRL1.wav` | sounds | WAV/PF_STRL1 | 9287 |
| `eggs/SKORCH/odd/sounds/PF_STRL2.wav` | sounds | WAV/PF_STRL2 | 6793 |
| `eggs/SKORCH/odd/sounds/PF_STRL3.wav` | sounds | WAV/PF_STRL3 | 10214 |
| `eggs/SKORCH/odd/sounds/PF_SWAL5.wav` | sounds | WAV/PF_SWAL5 | 9004 |
| `eggs/SKORCH/odd/sounds/PF_SWAT1.wav` | sounds | WAV/PF_SWAT1 | 6307 |
| `eggs/SKORCH/odd/sounds/PF_SWAT2.wav` | sounds | WAV/PF_SWAT2 | 7306 |
| `eggs/SKORCH/odd/sounds/PF_SWAT3.wav` | sounds | WAV/PF_SWAT3 | 6138 |
| `eggs/SKORCH/odd/sounds/PF_SWAT4.wav` | sounds | WAV/PF_SWAT4 | 6635 |
| `eggs/SKORCH/odd/sounds/PF_TERR1.wav` | sounds | WAV/PF_TERR1 | 37349 |
| `eggs/SKORCH/odd/sounds/PF_TERR2.wav` | sounds | WAV/PF_TERR2 | 24815 |
| `eggs/SKORCH/odd/sounds/PF_TERR3.wav` | sounds | WAV/PF_TERR3 | 34852 |
| `eggs/SKORCH/odd/sounds/PF_WHIN1.wav` | sounds | WAV/PF_WHIN1 | 16473 |
| `eggs/SKORCH/odd/sounds/PF_WHIN2.wav` | sounds | WAV/PF_WHIN2 | 11309 |
| `eggs/SKORCH/odd/sounds/PF_WRES1.wav` | sounds | WAV/PF_WRES1 | 9196 |
| `eggs/SKORCH/odd/sounds/PF_WRES2.wav` | sounds | WAV/PF_WRES2 | 7348 |
| `eggs/SKORCH/odd/sounds/PF_WRES3.wav` | sounds | WAV/PF_WRES3 | 5466 |
| `eggs/SKORCH/odd/strings.json` | strings | 6/4, 6/63 | 133 |
| `eggs/SKORCH/odd/text/PF.def` | text | DEF/PF | 206 |
| `eggs/SKORCH/odd/text/PF.inf` | text | INF/PF | 647 |
| `eggs/SKORCH/odd/text/PF.sdb` | text | SDB/PF | 6869 |
| `eggs/SKORCH/odd/text/PF.stb` | text | STB/PF | 481 |
| `eggs/SKORCH/odd/text/PF.tag` | text | TAG/PF | 16 |
| `eggs/SKORCH/odd/text/PF_SMSND.txt` | text | TXT/PF_SMSND | 9444 |
| `eggs/SKORCH/odd/text/PF_SND.txt` | text | TXT/PF_SND | 9444 |
| `eggs/SKORCH/odd/version/1.json` | version | 16/1 | 634 |
| `eggs/SKORCH/odx/names/1.json` | names | 15/1 | 53 |
| `eggs/SKORCH/odx/ne/headers.bin` | ne |  | 1024 |
| `eggs/SKORCH/odx/ne/segment-1.bin` (same bytes as `eggs/NORVIL/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/SKORCH/odx/ne/segment-2.bin` (same bytes as `eggs/NORVIL/odd/ne/segment-2.bin`) | ne |  | 2560 |
| `eggs/SKORCH/odx/strings.json` | strings | 6/4 | 17 |
| `eggs/SKORCH/odx/text/PF.rdb` (same bytes as `eggs/SKORCH/odd/text/PF.sdb`) | text | RDB/PF | 6869 |
| `eggs/SKORCH/odx/version/1.json` (same bytes as `eggs/SKORCH/odd/version/1.json`) | version | 16/1 | 634 |
| `eggs/SNOWBO/odd/filmstrips/SM.json` | filmstrips | FLH/SM | 3339 |
| `eggs/SNOWBO/odd/filmstrips/SM.jxl` | filmstrips | FLM/SM | 11979 |
| `eggs/SNOWBO/odd/lnz/FUTURE10.lnz` | lnz | LNZ/FUTURE10 | 24349 |
| `eggs/SNOWBO/odd/lnz/FUTURE11.lnz` | lnz | LNZ/FUTURE11 | 25583 |
| `eggs/SNOWBO/odd/lnz/FUTURE12.lnz` | lnz | LNZ/FUTURE12 | 25934 |
| `eggs/SNOWBO/odd/lnz/SM.lnz` | lnz | LNZ/SM | 26849 |
| `eggs/SNOWBO/odd/lnz/SM_SMALL.lnz` (same bytes as `eggs/SNOWBO/odd/lnz/SM.lnz`) | lnz | LNZ/SM_SMALL | 26849 |
| `eggs/SNOWBO/odd/names/1.json` | names | 15/1 | 2655 |
| `eggs/SNOWBO/odd/ne/headers.bin` | ne |  | 2048 |
| `eggs/SNOWBO/odd/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/SNOWBO/odd/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/SNOWBO/odd/scripts/SM.json` | scripts | SCP/SM | 299076 |
| `eggs/SNOWBO/odd/sounds/EXPLODE1.wav` | sounds | WAV/EXPLODE1 | 22572 |
| `eggs/SNOWBO/odd/sounds/SM_BELL1.wav` | sounds | WAV/SM_BELL1 | 58156 |
| `eggs/SNOWBO/odd/sounds/SM_CURI1.wav` | sounds | WAV/SM_CURI1 | 20140 |
| `eggs/SNOWBO/odd/sounds/SM_CURI2.wav` | sounds | WAV/SM_CURI2 | 16300 |
| `eggs/SNOWBO/odd/sounds/SM_EGGG1.wav` | sounds | WAV/SM_EGGG1 | 9163 |
| `eggs/SNOWBO/odd/sounds/SM_EGIN2.wav` | sounds | WAV/SM_EGIN2 | 75727 |
| `eggs/SNOWBO/odd/sounds/SM_EGOT2.wav` | sounds | WAV/SM_EGOT2 | 67171 |
| `eggs/SNOWBO/odd/sounds/SM_FOOT1.wav` | sounds | WAV/SM_FOOT1 | 8318 |
| `eggs/SNOWBO/odd/sounds/SM_FOOT2.wav` | sounds | WAV/SM_FOOT2 | 11474 |
| `eggs/SNOWBO/odd/sounds/SM_FOOT3.wav` | sounds | WAV/SM_FOOT3 | 10468 |
| `eggs/SNOWBO/odd/sounds/SM_FOOT4.wav` | sounds | WAV/SM_FOOT4 | 10954 |
| `eggs/SNOWBO/odd/sounds/SM_FOOT5.wav` | sounds | WAV/SM_FOOT5 | 10368 |
| `eggs/SNOWBO/odd/sounds/SM_FOOT6.wav` | sounds | WAV/SM_FOOT6 | 10131 |
| `eggs/SNOWBO/odd/sounds/SM_GIGL1.wav` | sounds | WAV/SM_GIGL1 | 9148 |
| `eggs/SNOWBO/odd/sounds/SM_GIGL2.wav` | sounds | WAV/SM_GIGL2 | 12460 |
| `eggs/SNOWBO/odd/sounds/SM_GIGL3.wav` | sounds | WAV/SM_GIGL3 | 10476 |
| `eggs/SNOWBO/odd/sounds/SM_GIGL4.wav` | sounds | WAV/SM_GIGL4 | 15652 |
| `eggs/SNOWBO/odd/sounds/SM_HOWL1.wav` | sounds | WAV/SM_HOWL1 | 35116 |
| `eggs/SNOWBO/odd/sounds/SM_HOWL2.wav` | sounds | WAV/SM_HOWL2 | 28972 |
| `eggs/SNOWBO/odd/sounds/SM_HOWL3.wav` | sounds | WAV/SM_HOWL3 | 29100 |
| `eggs/SNOWBO/odd/sounds/SM_HOWL4.wav` | sounds | WAV/SM_HOWL4 | 35176 |
| `eggs/SNOWBO/odd/sounds/SM_IDLE2.wav` | sounds | WAV/SM_IDLE2 | 19116 |
| `eggs/SNOWBO/odd/sounds/SM_IDLE4.wav` | sounds | WAV/SM_IDLE4 | 21800 |
| `eggs/SNOWBO/odd/sounds/SM_IDLE5.wav` | sounds | WAV/SM_IDLE5 | 17460 |
| `eggs/SNOWBO/odd/sounds/SM_IDLE6.wav` | sounds | WAV/SM_IDLE6 | 9324 |
| `eggs/SNOWBO/odd/sounds/SM_IDLE7.wav` | sounds | WAV/SM_IDLE7 | 9836 |
| `eggs/SNOWBO/odd/sounds/SM_LAFF1.wav` | sounds | WAV/SM_LAFF1 | 12588 |
| `eggs/SNOWBO/odd/sounds/SM_LAFF2.wav` | sounds | WAV/SM_LAFF2 | 16108 |
| `eggs/SNOWBO/odd/sounds/SM_LAFF3.wav` | sounds | WAV/SM_LAFF3 | 19163 |
| `eggs/SNOWBO/odd/sounds/SM_LAFF4.wav` | sounds | WAV/SM_LAFF4 | 14316 |
| `eggs/SNOWBO/odd/sounds/SM_LAFF5.wav` | sounds | WAV/SM_LAFF5 | 22444 |
| `eggs/SNOWBO/odd/sounds/SM_MELT1.wav` | sounds | WAV/SM_MELT1 | 30188 |
| `eggs/SNOWBO/odd/sounds/SM_PICK1.wav` | sounds | WAV/SM_PICK1 | 10698 |
| `eggs/SNOWBO/odd/sounds/SM_PICK2.wav` | sounds | WAV/SM_PICK2 | 12346 |
| `eggs/SNOWBO/odd/sounds/SM_SING1.wav` | sounds | WAV/SM_SING1 | 41563 |
| `eggs/SNOWBO/odd/sounds/SM_SING2.wav` | sounds | WAV/SM_SING2 | 45612 |
| `eggs/SNOWBO/odd/sounds/SM_SING4.wav` | sounds | WAV/SM_SING4 | 47148 |
| `eggs/SNOWBO/odd/sounds/SM_SING5.wav` | sounds | WAV/SM_SING5 | 33866 |
| `eggs/SNOWBO/odd/sounds/SM_SING6.wav` | sounds | WAV/SM_SING6 | 48647 |
| `eggs/SNOWBO/odd/sounds/SM_SING7.wav` | sounds | WAV/SM_SING7 | 67292 |
| `eggs/SNOWBO/odd/sounds/SM_SING8.wav` | sounds | WAV/SM_SING8 | 42604 |
| `eggs/SNOWBO/odd/sounds/SM_SING9.wav` | sounds | WAV/SM_SING9 | 44524 |
| `eggs/SNOWBO/odd/sounds/SM_SLEI1.wav` | sounds | WAV/SM_SLEI1 | 60460 |
| `eggs/SNOWBO/odd/sounds/SM_SNEZ3.wav` | sounds | WAV/SM_SNEZ3 | 14777 |
| `eggs/SNOWBO/odd/sounds/SM_SNG10.wav` | sounds | WAV/SM_SNG10 | 52923 |
| `eggs/SNOWBO/odd/sounds/SM_SNG11.wav` | sounds | WAV/SM_SNG11 | 42911 |
| `eggs/SNOWBO/odd/sounds/SM_SNG13.wav` | sounds | WAV/SM_SNG13 | 28914 |
| `eggs/SNOWBO/odd/sounds/SM_SNG14.wav` | sounds | WAV/SM_SNG14 | 27114 |
| `eggs/SNOWBO/odd/sounds/SM_SNG15.wav` | sounds | WAV/SM_SNG15 | 29005 |
| `eggs/SNOWBO/odd/sounds/SM_SNG16.wav` | sounds | WAV/SM_SNG16 | 47618 |
| `eggs/SNOWBO/odd/sounds/SM_SNG17.wav` | sounds | WAV/SM_SNG17 | 43599 |
| `eggs/SNOWBO/odd/sounds/SM_STRL1.wav` | sounds | WAV/SM_STRL1 | 10510 |
| `eggs/SNOWBO/odd/sounds/SM_WIND1.wav` | sounds | WAV/SM_WIND1 | 72763 |
| `eggs/SNOWBO/odd/sounds/SM_WIND2.wav` | sounds | WAV/SM_WIND2 | 46821 |
| `eggs/SNOWBO/odd/sounds/SM_WIND3.wav` | sounds | WAV/SM_WIND3 | 74766 |
| `eggs/SNOWBO/odd/strings.json` | strings | 6/4 | 17 |
| `eggs/SNOWBO/odd/text/SM.def` | text | DEF/SM | 160 |
| `eggs/SNOWBO/odd/text/SM.inf` | text | INF/SM | 778 |
| `eggs/SNOWBO/odd/text/SM.sdb` | text | SDB/SM | 4140 |
| `eggs/SNOWBO/odd/text/SM.stb` | text | STB/SM | 569 |
| `eggs/SNOWBO/odd/text/SM.tag` | text | TAG/SM | 15 |
| `eggs/SNOWBO/odd/text/SM_SND.txt` | text | TXT/SM_SND | 9262 |
| `eggs/SNOWBO/odd/version/1.json` | version | 16/1 | 634 |
| `eggs/SNOWBO/odx/names/1.json` | names | 15/1 | 53 |
| `eggs/SNOWBO/odx/ne/headers.bin` | ne |  | 1024 |
| `eggs/SNOWBO/odx/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/SNOWBO/odx/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/SNOWBO/odx/strings.json` (same bytes as `eggs/SNOWBO/odd/strings.json`) | strings | 6/4 | 17 |
| `eggs/SNOWBO/odx/text/SM.rdb` (same bytes as `eggs/SNOWBO/odd/text/SM.sdb`) | text | RDB/SM | 4140 |
| `eggs/SNOWBO/odx/version/1.json` (same bytes as `eggs/SNOWBO/odd/version/1.json`) | version | 16/1 | 634 |
| `eggs/WALRET/odd/filmstrips/WA.json` (same bytes as `eggs/102/odd/filmstrips/DA.json`) | filmstrips | FLH/WA | 3232 |
| `eggs/WALRET/odd/filmstrips/WA.jxl` | filmstrips | FLM/WA | 16174 |
| `eggs/WALRET/odd/lnz/BEAR.lnz` | lnz | LNZ/BEAR | 6447 |
| `eggs/WALRET/odd/lnz/COW.lnz` (same bytes as `eggs/HONKER/odd/lnz/COW.lnz`) | lnz | LNZ/COW | 21328 |
| `eggs/WALRET/odd/lnz/DOG.lnz` (same bytes as `eggs/DYNAROO/odd/lnz/DOG.lnz`) | lnz | LNZ/DOG | 18955 |
| `eggs/WALRET/odd/lnz/DOG2.lnz` | lnz | LNZ/DOG2 | 6549 |
| `eggs/WALRET/odd/lnz/PANDA.lnz` (same bytes as `eggs/MODVARK/odd/lnz/PANDA.lnz`) | lnz | LNZ/PANDA | 18337 |
| `eggs/WALRET/odd/lnz/RABBIT.lnz` (same bytes as `eggs/DYNAROO/odd/lnz/RABBIT.lnz`) | lnz | LNZ/RABBIT | 18738 |
| `eggs/WALRET/odd/lnz/RABBIT3.lnz` | lnz | LNZ/RABBIT3 | 6487 |
| `eggs/WALRET/odd/lnz/WA.lnz` (same bytes as `common/base/lnz/WA.lnz`) | lnz | LNZ/WA | 27574 |
| `eggs/WALRET/odd/lnz/WA_SMALL.lnz` | lnz | LNZ/WA_SMALL | 11342 |
| `eggs/WALRET/odd/names/1.json` | names | 15/1 | 2579 |
| `eggs/WALRET/odd/ne/headers.bin` | ne |  | 2048 |
| `eggs/WALRET/odd/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/WALRET/odd/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/WALRET/odd/scripts/WA.json` | scripts | SCP/WA | 310836 |
| `eggs/WALRET/odd/sounds/COW.wav` (same bytes as `eggs/HONKER/odd/sounds/COW.wav`) | sounds | WAV/COW | 24264 |
| `eggs/WALRET/odd/sounds/DOG1.wav` (same bytes as `eggs/DYNAROO/odd/sounds/DOG1.wav`) | sounds | WAV/DOG1 | 6872 |
| `eggs/WALRET/odd/sounds/PANDA2.wav` (same bytes as `eggs/MODVARK/odd/sounds/PANDA2.wav`) | sounds | WAV/PANDA2 | 25490 |
| `eggs/WALRET/odd/sounds/RABBIT.wav` (same bytes as `eggs/102/odd/sounds/RABBIT.wav`) | sounds | WAV/RABBIT | 13420 |
| `eggs/WALRET/odd/sounds/WA_ANGR3.wav` | sounds | WAV/WA_ANGR3 | 15660 |
| `eggs/WALRET/odd/sounds/WA_CURI1.wav` | sounds | WAV/WA_CURI1 | 17836 |
| `eggs/WALRET/odd/sounds/WA_EATG4.wav` | sounds | WAV/WA_EATG4 | 12173 |
| `eggs/WALRET/odd/sounds/WA_EGGG1.wav` | sounds | WAV/WA_EGGG1 | 10961 |
| `eggs/WALRET/odd/sounds/WA_EGIN2.wav` | sounds | WAV/WA_EGIN2 | 30965 |
| `eggs/WALRET/odd/sounds/WA_EGOT1.wav` | sounds | WAV/WA_EGOT1 | 35797 |
| `eggs/WALRET/odd/sounds/WA_FEAR5.wav` | sounds | WAV/WA_FEAR5 | 10182 |
| `eggs/WALRET/odd/sounds/WA_FEAR6.wav` | sounds | WAV/WA_FEAR6 | 16179 |
| `eggs/WALRET/odd/sounds/WA_GIGL1.wav` | sounds | WAV/WA_GIGL1 | 17588 |
| `eggs/WALRET/odd/sounds/WA_GIGL2.wav` | sounds | WAV/WA_GIGL2 | 11410 |
| `eggs/WALRET/odd/sounds/WA_GIGL3.wav` | sounds | WAV/WA_GIGL3 | 20306 |
| `eggs/WALRET/odd/sounds/WA_GIGL4.wav` | sounds | WAV/WA_GIGL4 | 15280 |
| `eggs/WALRET/odd/sounds/WA_GIGL5.wav` | sounds | WAV/WA_GIGL5 | 18253 |
| `eggs/WALRET/odd/sounds/WA_HOWL1.wav` | sounds | WAV/WA_HOWL1 | 25635 |
| `eggs/WALRET/odd/sounds/WA_HOWL2.wav` | sounds | WAV/WA_HOWL2 | 17289 |
| `eggs/WALRET/odd/sounds/WA_HUHH1.wav` | sounds | WAV/WA_HUHH1 | 16791 |
| `eggs/WALRET/odd/sounds/WA_IDLE1.wav` | sounds | WAV/WA_IDLE1 | 11797 |
| `eggs/WALRET/odd/sounds/WA_IDLE2.wav` | sounds | WAV/WA_IDLE2 | 11749 |
| `eggs/WALRET/odd/sounds/WA_IDLE3.wav` | sounds | WAV/WA_IDLE3 | 5734 |
| `eggs/WALRET/odd/sounds/WA_IDLE5.wav` | sounds | WAV/WA_IDLE5 | 10187 |
| `eggs/WALRET/odd/sounds/WA_IDLE6.wav` | sounds | WAV/WA_IDLE6 | 12496 |
| `eggs/WALRET/odd/sounds/WA_IDLE7.wav` (same bytes as `eggs/JESTER/odd/sounds/WA_IDLE7.wav`) | sounds | WAV/WA_IDLE7 | 8572 |
| `eggs/WALRET/odd/sounds/WA_IDLE9.wav` | sounds | WAV/WA_IDLE9 | 10916 |
| `eggs/WALRET/odd/sounds/WA_LAFF1.wav` | sounds | WAV/WA_LAFF1 | 20570 |
| `eggs/WALRET/odd/sounds/WA_LAFF2.wav` | sounds | WAV/WA_LAFF2 | 19812 |
| `eggs/WALRET/odd/sounds/WA_LAFF3.wav` | sounds | WAV/WA_LAFF3 | 20801 |
| `eggs/WALRET/odd/sounds/WA_LAFF4.wav` | sounds | WAV/WA_LAFF4 | 22835 |
| `eggs/WALRET/odd/sounds/WA_PAIN5.wav` | sounds | WAV/WA_PAIN5 | 12479 |
| `eggs/WALRET/odd/sounds/WA_PICK3.wav` | sounds | WAV/WA_PICK3 | 11411 |
| `eggs/WALRET/odd/sounds/WA_PLAY2.wav` | sounds | WAV/WA_PLAY2 | 8548 |
| `eggs/WALRET/odd/sounds/WA_PLAY3.wav` | sounds | WAV/WA_PLAY3 | 6999 |
| `eggs/WALRET/odd/sounds/WA_PLES4.wav` | sounds | WAV/WA_PLES4 | 25316 |
| `eggs/WALRET/odd/sounds/WA_PONC1.wav` | sounds | WAV/WA_PONC1 | 14919 |
| `eggs/WALRET/odd/sounds/WA_SING1.wav` | sounds | WAV/WA_SING1 | 18626 |
| `eggs/WALRET/odd/sounds/WA_SING2.wav` | sounds | WAV/WA_SING2 | 15105 |
| `eggs/WALRET/odd/sounds/WA_SING3.wav` | sounds | WAV/WA_SING3 | 14217 |
| `eggs/WALRET/odd/sounds/WA_SING4.wav` | sounds | WAV/WA_SING4 | 15395 |
| `eggs/WALRET/odd/sounds/WA_SING5.wav` | sounds | WAV/WA_SING5 | 12972 |
| `eggs/WALRET/odd/sounds/WA_SING6.wav` | sounds | WAV/WA_SING6 | 13565 |
| `eggs/WALRET/odd/sounds/WA_SING7.wav` | sounds | WAV/WA_SING7 | 15532 |
| `eggs/WALRET/odd/sounds/WA_STRG2.wav` | sounds | WAV/WA_STRG2 | 19574 |
| `eggs/WALRET/odd/sounds/WA_SURP1.wav` | sounds | WAV/WA_SURP1 | 17361 |
| `eggs/WALRET/odd/sounds/WA_SWAL1.wav` | sounds | WAV/WA_SWAL1 | 11544 |
| `eggs/WALRET/odd/sounds/WA_SWAT1.wav` | sounds | WAV/WA_SWAT1 | 7346 |
| `eggs/WALRET/odd/sounds/WA_WRES1.wav` | sounds | WAV/WA_WRES1 | 14040 |
| `eggs/WALRET/odd/sounds/WA_WRES3.wav` | sounds | WAV/WA_WRES3 | 12602 |
| `eggs/WALRET/odd/strings.json` | strings | 6/4 | 17 |
| `eggs/WALRET/odd/text/WA.def` | text | DEF/WA | 166 |
| `eggs/WALRET/odd/text/WA.inf` (same bytes as `common/base/text/WA.inf`) | text | INF/WA | 585 |
| `eggs/WALRET/odd/text/WA.sdb` | text | SDB/WA | 2147 |
| `eggs/WALRET/odd/text/WA.stb` | text | STB/WA | 435 |
| `eggs/WALRET/odd/text/WA.tag` (same bytes as `common/base/text/WA.tag`) | text | TAG/WA | 13 |
| `eggs/WALRET/odd/text/WA_SND.txt` | text | TXT/WA_SND | 8952 |
| `eggs/WALRET/odd/version/1.json` (same bytes as `eggs/DYNAROO/odd/version/1.json`) | version | 16/1 | 635 |
| `eggs/WALRET/odx/names/1.json` | names | 15/1 | 3249 |
| `eggs/WALRET/odx/ne/headers.bin` | ne |  | 2048 |
| `eggs/WALRET/odx/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/WALRET/odx/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/WALRET/odx/sounds/WA_ANGR2.wav` | sounds | WAV/WA_ANGR2 | 16684 |
| `eggs/WALRET/odx/sounds/WA_ANGR5.wav` | sounds | WAV/WA_ANGR5 | 23110 |
| `eggs/WALRET/odx/sounds/WA_ANGR7.wav` | sounds | WAV/WA_ANGR7 | 17588 |
| `eggs/WALRET/odx/sounds/WA_BARF2.wav` | sounds | WAV/WA_BARF2 | 22068 |
| `eggs/WALRET/odx/sounds/WA_BLND1.wav` | sounds | WAV/WA_BLND1 | 7009 |
| `eggs/WALRET/odx/sounds/WA_BLND2.wav` | sounds | WAV/WA_BLND2 | 7549 |
| `eggs/WALRET/odx/sounds/WA_BORE1.wav` | sounds | WAV/WA_BORE1 | 15070 |
| `eggs/WALRET/odx/sounds/WA_BURP1.wav` | sounds | WAV/WA_BURP1 | 6614 |
| `eggs/WALRET/odx/sounds/WA_CALL1.wav` | sounds | WAV/WA_CALL1 | 29235 |
| `eggs/WALRET/odx/sounds/WA_DELI1.wav` | sounds | WAV/WA_DELI1 | 25037 |
| `eggs/WALRET/odx/sounds/WA_DELI2.wav` | sounds | WAV/WA_DELI2 | 23395 |
| `eggs/WALRET/odx/sounds/WA_DISG1.wav` | sounds | WAV/WA_DISG1 | 18732 |
| `eggs/WALRET/odx/sounds/WA_DISG2.wav` | sounds | WAV/WA_DISG2 | 18153 |
| `eggs/WALRET/odx/sounds/WA_DRNK1.wav` | sounds | WAV/WA_DRNK1 | 17982 |
| `eggs/WALRET/odx/sounds/WA_EATG1.wav` | sounds | WAV/WA_EATG1 | 13906 |
| `eggs/WALRET/odx/sounds/WA_EATG3.wav` | sounds | WAV/WA_EATG3 | 13642 |
| `eggs/WALRET/odx/sounds/WA_EATG5.wav` | sounds | WAV/WA_EATG5 | 13353 |
| `eggs/WALRET/odx/sounds/WA_EATS1.wav` | sounds | WAV/WA_EATS1 | 13290 |
| `eggs/WALRET/odx/sounds/WA_EATS2.wav` | sounds | WAV/WA_EATS2 | 25504 |
| `eggs/WALRET/odx/sounds/WA_EATS3.wav` | sounds | WAV/WA_EATS3 | 11615 |
| `eggs/WALRET/odx/sounds/WA_EATS4.wav` | sounds | WAV/WA_EATS4 | 17250 |
| `eggs/WALRET/odx/sounds/WA_EGGG6.wav` | sounds | WAV/WA_EGGG6 | 14081 |
| `eggs/WALRET/odx/sounds/WA_FEAR1.wav` | sounds | WAV/WA_FEAR1 | 14870 |
| `eggs/WALRET/odx/sounds/WA_FEAR2.wav` | sounds | WAV/WA_FEAR2 | 15021 |
| `eggs/WALRET/odx/sounds/WA_FEAR3.wav` | sounds | WAV/WA_FEAR3 | 15117 |
| `eggs/WALRET/odx/sounds/WA_FEAR4.wav` | sounds | WAV/WA_FEAR4 | 12145 |
| `eggs/WALRET/odx/sounds/WA_GROS1.wav` | sounds | WAV/WA_GROS1 | 16476 |
| `eggs/WALRET/odx/sounds/WA_HICC2.wav` | sounds | WAV/WA_HICC2 | 15611 |
| `eggs/WALRET/odx/sounds/WA_HISS1.wav` | sounds | WAV/WA_HISS1 | 30824 |
| `eggs/WALRET/odx/sounds/WA_HISS2.wav` | sounds | WAV/WA_HISS2 | 35133 |
| `eggs/WALRET/odx/sounds/WA_HNGR1.wav` | sounds | WAV/WA_HNGR1 | 17799 |
| `eggs/WALRET/odx/sounds/WA_HNGR2.wav` | sounds | WAV/WA_HNGR2 | 27048 |
| `eggs/WALRET/odx/sounds/WA_IDLE4.wav` | sounds | WAV/WA_IDLE4 | 5881 |
| `eggs/WALRET/odx/sounds/WA_IDLE8.wav` | sounds | WAV/WA_IDLE8 | 29874 |
| `eggs/WALRET/odx/sounds/WA_JUMP1.wav` | sounds | WAV/WA_JUMP1 | 28508 |
| `eggs/WALRET/odx/sounds/WA_ODDD1.wav` | sounds | WAV/WA_ODDD1 | 25070 |
| `eggs/WALRET/odx/sounds/WA_ODDD2.wav` | sounds | WAV/WA_ODDD2 | 24901 |
| `eggs/WALRET/odx/sounds/WA_ODDD3.wav` | sounds | WAV/WA_ODDD3 | 10870 |
| `eggs/WALRET/odx/sounds/WA_PAIN1.wav` | sounds | WAV/WA_PAIN1 | 8214 |
| `eggs/WALRET/odx/sounds/WA_PAIN2.wav` | sounds | WAV/WA_PAIN2 | 11330 |
| `eggs/WALRET/odx/sounds/WA_PAIN3.wav` | sounds | WAV/WA_PAIN3 | 12973 |
| `eggs/WALRET/odx/sounds/WA_PAIN4.wav` | sounds | WAV/WA_PAIN4 | 10735 |
| `eggs/WALRET/odx/sounds/WA_PANT1.wav` | sounds | WAV/WA_PANT1 | 16948 |
| `eggs/WALRET/odx/sounds/WA_PANT4.wav` | sounds | WAV/WA_PANT4 | 18500 |
| `eggs/WALRET/odx/sounds/WA_PICK1.wav` | sounds | WAV/WA_PICK1 | 8940 |
| `eggs/WALRET/odx/sounds/WA_PICK2.wav` | sounds | WAV/WA_PICK2 | 11163 |
| `eggs/WALRET/odx/sounds/WA_PLAY1.wav` | sounds | WAV/WA_PLAY1 | 11814 |
| `eggs/WALRET/odx/sounds/WA_PLAY4.wav` | sounds | WAV/WA_PLAY4 | 13122 |
| `eggs/WALRET/odx/sounds/WA_PLES1.wav` | sounds | WAV/WA_PLES1 | 23026 |
| `eggs/WALRET/odx/sounds/WA_PLES3.wav` | sounds | WAV/WA_PLES3 | 30621 |
| `eggs/WALRET/odx/sounds/WA_PROU1.wav` | sounds | WAV/WA_PROU1 | 23397 |
| `eggs/WALRET/odx/sounds/WA_ROAR1.wav` | sounds | WAV/WA_ROAR1 | 35206 |
| `eggs/WALRET/odx/sounds/WA_ROAR2.wav` | sounds | WAV/WA_ROAR2 | 21281 |
| `eggs/WALRET/odx/sounds/WA_SADD1.wav` | sounds | WAV/WA_SADD1 | 17094 |
| `eggs/WALRET/odx/sounds/WA_SADD2.wav` | sounds | WAV/WA_SADD2 | 18329 |
| `eggs/WALRET/odx/sounds/WA_SADD3.wav` | sounds | WAV/WA_SADD3 | 17835 |
| `eggs/WALRET/odx/sounds/WA_SADD4.wav` | sounds | WAV/WA_SADD4 | 22216 |
| `eggs/WALRET/odx/sounds/WA_SADD5.wav` | sounds | WAV/WA_SADD5 | 34886 |
| `eggs/WALRET/odx/sounds/WA_SADD6.wav` | sounds | WAV/WA_SADD6 | 29449 |
| `eggs/WALRET/odx/sounds/WA_SCRH1.wav` | sounds | WAV/WA_SCRH1 | 20050 |
| `eggs/WALRET/odx/sounds/WA_SCRH2.wav` | sounds | WAV/WA_SCRH2 | 18577 |
| `eggs/WALRET/odx/sounds/WA_SNEZ1.wav` | sounds | WAV/WA_SNEZ1 | 14892 |
| `eggs/WALRET/odx/sounds/WA_SNOO2.wav` | sounds | WAV/WA_SNOO2 | 16735 |
| `eggs/WALRET/odx/sounds/WA_SNOR1.wav` | sounds | WAV/WA_SNOR1 | 36589 |
| `eggs/WALRET/odx/sounds/WA_SNOR2.wav` | sounds | WAV/WA_SNOR2 | 37207 |
| `eggs/WALRET/odx/sounds/WA_SNOR3.wav` | sounds | WAV/WA_SNOR3 | 14793 |
| `eggs/WALRET/odx/sounds/WA_SNOR4.wav` | sounds | WAV/WA_SNOR4 | 10422 |
| `eggs/WALRET/odx/sounds/WA_SOBB1.wav` | sounds | WAV/WA_SOBB1 | 30191 |
| `eggs/WALRET/odx/sounds/WA_SOBB2.wav` | sounds | WAV/WA_SOBB2 | 32167 |
| `eggs/WALRET/odx/sounds/WA_STRG1.wav` | sounds | WAV/WA_STRG1 | 20717 |
| `eggs/WALRET/odx/sounds/WA_STRL1.wav` | sounds | WAV/WA_STRL1 | 8198 |
| `eggs/WALRET/odx/sounds/WA_SWAT2.wav` | sounds | WAV/WA_SWAT2 | 7749 |
| `eggs/WALRET/odx/sounds/WA_TERR1.wav` | sounds | WAV/WA_TERR1 | 21094 |
| `eggs/WALRET/odx/sounds/WA_TERR2.wav` | sounds | WAV/WA_TERR2 | 16762 |
| `eggs/WALRET/odx/sounds/WA_TERR3.wav` | sounds | WAV/WA_TERR3 | 19318 |
| `eggs/WALRET/odx/sounds/WA_WHIN1.wav` | sounds | WAV/WA_WHIN1 | 25001 |
| `eggs/WALRET/odx/sounds/WA_WHIN2.wav` | sounds | WAV/WA_WHIN2 | 26026 |
| `eggs/WALRET/odx/sounds/WA_WRES4.wav` | sounds | WAV/WA_WRES4 | 10519 |
| `eggs/WALRET/odx/sounds/WA_WRES9.wav` | sounds | WAV/WA_WRES9 | 12203 |
| `eggs/WALRET/odx/sounds/WA_XTRA3.wav` | sounds | WAV/WA_XTRA3 | 30467 |
| `eggs/WALRET/odx/sounds/WA_YAWN1.wav` | sounds | WAV/WA_YAWN1 | 25939 |
| `eggs/WALRET/odx/strings.json` (same bytes as `eggs/WALRET/odd/strings.json`) | strings | 6/4 | 17 |
| `eggs/WALRET/odx/text/WA.rdb` | text | RDB/WA | 6157 |
| `eggs/WALRET/odx/text/WA_SND.txt` | text | TXT/WA_SND | 8957 |
| `eggs/WALRET/odx/version/1.json` (same bytes as `eggs/DYNAROO/odx/version/1.json`) | version | 16/1 | 638 |
| `eggs/ZOTT/odd/bitmaps/SNAKE1.jxl` (same bytes as `common/retail/bitmaps/SNAKE1.jxl`) | bitmaps | BMP/SNAKE1 | 4558 |
| `eggs/ZOTT/odd/filmstrips/AN.json` | filmstrips | FLH/AN | 3125 |
| `eggs/ZOTT/odd/filmstrips/AN.jxl` | filmstrips | FLM/AN | 13959 |
| `eggs/ZOTT/odd/lnz/AN.lnz` (same bytes as `common/base/lnz/AN.lnz`) | lnz | LNZ/AN | 27939 |
| `eggs/ZOTT/odd/lnz/AN_SMALL.lnz` | lnz | LNZ/AN_SMALL | 10441 |
| `eggs/ZOTT/odd/lnz/ANT.lnz` (same bytes as `eggs/QUADRPUS/odd/lnz/ANT.lnz`) | lnz | LNZ/ANT | 19083 |
| `eggs/ZOTT/odd/lnz/BIGGRUB.lnz` (same bytes as `eggs/QUADRPUS/odd/lnz/BIGGRUB.lnz`) | lnz | LNZ/BIGGRUB | 17892 |
| `eggs/ZOTT/odd/lnz/BIGGRUB2.lnz` | lnz | LNZ/BIGGRUB2 | 6509 |
| `eggs/ZOTT/odd/lnz/RAT.lnz` (same bytes as `eggs/LIPS/odd/lnz/RAT.lnz`) | lnz | LNZ/RAT | 18808 |
| `eggs/ZOTT/odd/lnz/RAT2.lnz` | lnz | LNZ/RAT2 | 6397 |
| `eggs/ZOTT/odd/lnz/SHEEP.lnz` (same bytes as `eggs/MODVARK/odd/lnz/SHEEP.lnz`) | lnz | LNZ/SHEEP | 19208 |
| `eggs/ZOTT/odd/names/1.json` | names | 15/1 | 5437 |
| `eggs/ZOTT/odd/ne/headers.bin` | ne |  | 3072 |
| `eggs/ZOTT/odd/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/ZOTT/odd/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/ZOTT/odd/scripts/AN.json` | scripts | SCP/AN | 313238 |
| `eggs/ZOTT/odd/sounds/AN_ANGR1.wav` | sounds | WAV/AN_ANGR1 | 29481 |
| `eggs/ZOTT/odd/sounds/AN_ANGR2.wav` | sounds | WAV/AN_ANGR2 | 19814 |
| `eggs/ZOTT/odd/sounds/AN_ANGR3.wav` | sounds | WAV/AN_ANGR3 | 31682 |
| `eggs/ZOTT/odd/sounds/AN_BARF2.wav` | sounds | WAV/AN_BARF2 | 58442 |
| `eggs/ZOTT/odd/sounds/AN_BLND1.wav` | sounds | WAV/AN_BLND1 | 22418 |
| `eggs/ZOTT/odd/sounds/AN_BLND2.wav` | sounds | WAV/AN_BLND2 | 19578 |
| `eggs/ZOTT/odd/sounds/AN_BORE1.wav` | sounds | WAV/AN_BORE1 | 62298 |
| `eggs/ZOTT/odd/sounds/AN_BURP1.wav` | sounds | WAV/AN_BURP1 | 35714 |
| `eggs/ZOTT/odd/sounds/AN_CAL10.wav` | sounds | WAV/AN_CAL10 | 13775 |
| `eggs/ZOTT/odd/sounds/AN_CALL1.wav` | sounds | WAV/AN_CALL1 | 11274 |
| `eggs/ZOTT/odd/sounds/AN_CALL2.wav` | sounds | WAV/AN_CALL2 | 9662 |
| `eggs/ZOTT/odd/sounds/AN_CALL3.wav` | sounds | WAV/AN_CALL3 | 10218 |
| `eggs/ZOTT/odd/sounds/AN_CALL4.wav` | sounds | WAV/AN_CALL4 | 6709 |
| `eggs/ZOTT/odd/sounds/AN_CALL5.wav` | sounds | WAV/AN_CALL5 | 5924 |
| `eggs/ZOTT/odd/sounds/AN_CALL6.wav` | sounds | WAV/AN_CALL6 | 8006 |
| `eggs/ZOTT/odd/sounds/AN_CALL7.wav` | sounds | WAV/AN_CALL7 | 9141 |
| `eggs/ZOTT/odd/sounds/AN_CALL8.wav` | sounds | WAV/AN_CALL8 | 8746 |
| `eggs/ZOTT/odd/sounds/AN_CALL9.wav` | sounds | WAV/AN_CALL9 | 6909 |
| `eggs/ZOTT/odd/sounds/AN_CURI1.wav` | sounds | WAV/AN_CURI1 | 28449 |
| `eggs/ZOTT/odd/sounds/AN_DELI1.wav` | sounds | WAV/AN_DELI1 | 31388 |
| `eggs/ZOTT/odd/sounds/AN_DELI2.wav` | sounds | WAV/AN_DELI2 | 34635 |
| `eggs/ZOTT/odd/sounds/AN_DISG1.wav` | sounds | WAV/AN_DISG1 | 42009 |
| `eggs/ZOTT/odd/sounds/AN_DRNK2.wav` | sounds | WAV/AN_DRNK2 | 27050 |
| `eggs/ZOTT/odd/sounds/AN_DRNK4.wav` | sounds | WAV/AN_DRNK4 | 27867 |
| `eggs/ZOTT/odd/sounds/AN_EATG1.wav` | sounds | WAV/AN_EATG1 | 34193 |
| `eggs/ZOTT/odd/sounds/AN_EATG2.wav` | sounds | WAV/AN_EATG2 | 14178 |
| `eggs/ZOTT/odd/sounds/AN_EATG3.wav` | sounds | WAV/AN_EATG3 | 10101 |
| `eggs/ZOTT/odd/sounds/AN_EATG4.wav` | sounds | WAV/AN_EATG4 | 20282 |
| `eggs/ZOTT/odd/sounds/AN_EATS1.wav` | sounds | WAV/AN_EATS1 | 34722 |
| `eggs/ZOTT/odd/sounds/AN_EATS2.wav` | sounds | WAV/AN_EATS2 | 32632 |
| `eggs/ZOTT/odd/sounds/AN_EATS4.wav` | sounds | WAV/AN_EATS4 | 21489 |
| `eggs/ZOTT/odd/sounds/AN_EATS5.wav` | sounds | WAV/AN_EATS5 | 18903 |
| `eggs/ZOTT/odd/sounds/AN_EGGG2.wav` | sounds | WAV/AN_EGGG2 | 22663 |
| `eggs/ZOTT/odd/sounds/AN_EGGG3.wav` | sounds | WAV/AN_EGGG3 | 32861 |
| `eggs/ZOTT/odd/sounds/AN_EGIN2.wav` | sounds | WAV/AN_EGIN2 | 48586 |
| `eggs/ZOTT/odd/sounds/AN_EGOT2.wav` | sounds | WAV/AN_EGOT2 | 43175 |
| `eggs/ZOTT/odd/sounds/AN_FEAR1.wav` | sounds | WAV/AN_FEAR1 | 17989 |
| `eggs/ZOTT/odd/sounds/AN_FEAR2.wav` | sounds | WAV/AN_FEAR2 | 26991 |
| `eggs/ZOTT/odd/sounds/AN_FEAR3.wav` | sounds | WAV/AN_FEAR3 | 20123 |
| `eggs/ZOTT/odd/sounds/AN_FEAR4.wav` | sounds | WAV/AN_FEAR4 | 19081 |
| `eggs/ZOTT/odd/sounds/AN_FEAR5.wav` | sounds | WAV/AN_FEAR5 | 27294 |
| `eggs/ZOTT/odd/sounds/AN_GIGL1.wav` | sounds | WAV/AN_GIGL1 | 30342 |
| `eggs/ZOTT/odd/sounds/AN_GIGL2.wav` | sounds | WAV/AN_GIGL2 | 40666 |
| `eggs/ZOTT/odd/sounds/AN_GIGL3.wav` | sounds | WAV/AN_GIGL3 | 31871 |
| `eggs/ZOTT/odd/sounds/AN_GIGL4.wav` | sounds | WAV/AN_GIGL4 | 30558 |
| `eggs/ZOTT/odd/sounds/AN_GROS1.wav` | sounds | WAV/AN_GROS1 | 27296 |
| `eggs/ZOTT/odd/sounds/AN_GROS3.wav` | sounds | WAV/AN_GROS3 | 31290 |
| `eggs/ZOTT/odd/sounds/AN_HICC1.wav` | sounds | WAV/AN_HICC1 | 33132 |
| `eggs/ZOTT/odd/sounds/AN_HISS1.wav` | sounds | WAV/AN_HISS1 | 39606 |
| `eggs/ZOTT/odd/sounds/AN_HNGR1.wav` | sounds | WAV/AN_HNGR1 | 26803 |
| `eggs/ZOTT/odd/sounds/AN_HOWL1.wav` | sounds | WAV/AN_HOWL1 | 57526 |
| `eggs/ZOTT/odd/sounds/AN_HOWL2.wav` | sounds | WAV/AN_HOWL2 | 46581 |
| `eggs/ZOTT/odd/sounds/AN_HOWL3.wav` | sounds | WAV/AN_HOWL3 | 57631 |
| `eggs/ZOTT/odd/sounds/AN_HUHH1.wav` | sounds | WAV/AN_HUHH1 | 33442 |
| `eggs/ZOTT/odd/sounds/AN_IDLE1.wav` | sounds | WAV/AN_IDLE1 | 33172 |
| `eggs/ZOTT/odd/sounds/AN_IDLE2.wav` | sounds | WAV/AN_IDLE2 | 25992 |
| `eggs/ZOTT/odd/sounds/AN_IDLE3.wav` | sounds | WAV/AN_IDLE3 | 26732 |
| `eggs/ZOTT/odd/sounds/AN_IDLE4.wav` | sounds | WAV/AN_IDLE4 | 15745 |
| `eggs/ZOTT/odd/sounds/AN_IDLE5.wav` | sounds | WAV/AN_IDLE5 | 24768 |
| `eggs/ZOTT/odd/sounds/AN_IDLE6.wav` | sounds | WAV/AN_IDLE6 | 19690 |
| `eggs/ZOTT/odd/sounds/AN_IDLE7.wav` | sounds | WAV/AN_IDLE7 | 22208 |
| `eggs/ZOTT/odd/sounds/AN_IDLE8.wav` | sounds | WAV/AN_IDLE8 | 23911 |
| `eggs/ZOTT/odd/sounds/AN_IDLE9.wav` | sounds | WAV/AN_IDLE9 | 32117 |
| `eggs/ZOTT/odd/sounds/AN_JUMP1.wav` | sounds | WAV/AN_JUMP1 | 28287 |
| `eggs/ZOTT/odd/sounds/AN_LAFF1.wav` | sounds | WAV/AN_LAFF1 | 37339 |
| `eggs/ZOTT/odd/sounds/AN_LAFF2.wav` | sounds | WAV/AN_LAFF2 | 34743 |
| `eggs/ZOTT/odd/sounds/AN_LAFF3.wav` | sounds | WAV/AN_LAFF3 | 52470 |
| `eggs/ZOTT/odd/sounds/AN_LAFF4.wav` | sounds | WAV/AN_LAFF4 | 27268 |
| `eggs/ZOTT/odd/sounds/AN_ODDD1.wav` | sounds | WAV/AN_ODDD1 | 10888 |
| `eggs/ZOTT/odd/sounds/AN_ODDD2.wav` | sounds | WAV/AN_ODDD2 | 15815 |
| `eggs/ZOTT/odd/sounds/AN_ODDD3.wav` | sounds | WAV/AN_ODDD3 | 23681 |
| `eggs/ZOTT/odd/sounds/AN_PAIN1.wav` | sounds | WAV/AN_PAIN1 | 21874 |
| `eggs/ZOTT/odd/sounds/AN_PAIN2.wav` | sounds | WAV/AN_PAIN2 | 23552 |
| `eggs/ZOTT/odd/sounds/AN_PAIN3.wav` | sounds | WAV/AN_PAIN3 | 21452 |
| `eggs/ZOTT/odd/sounds/AN_PAIN4.wav` | sounds | WAV/AN_PAIN4 | 28694 |
| `eggs/ZOTT/odd/sounds/AN_PAIN5.wav` | sounds | WAV/AN_PAIN5 | 34657 |
| `eggs/ZOTT/odd/sounds/AN_PICK1.wav` | sounds | WAV/AN_PICK1 | 19217 |
| `eggs/ZOTT/odd/sounds/AN_PICK2.wav` | sounds | WAV/AN_PICK2 | 26468 |
| `eggs/ZOTT/odd/sounds/AN_PLAY1.wav` | sounds | WAV/AN_PLAY1 | 25173 |
| `eggs/ZOTT/odd/sounds/AN_PLAY3.wav` | sounds | WAV/AN_PLAY3 | 24332 |
| `eggs/ZOTT/odd/sounds/AN_PLAY7.wav` | sounds | WAV/AN_PLAY7 | 18413 |
| `eggs/ZOTT/odd/sounds/AN_PLES1.wav` | sounds | WAV/AN_PLES1 | 42311 |
| `eggs/ZOTT/odd/sounds/AN_PLES2.wav` | sounds | WAV/AN_PLES2 | 46450 |
| `eggs/ZOTT/odd/sounds/AN_PLES3.wav` | sounds | WAV/AN_PLES3 | 48726 |
| `eggs/ZOTT/odd/sounds/AN_PONC1.wav` | sounds | WAV/AN_PONC1 | 38907 |
| `eggs/ZOTT/odd/sounds/AN_PROU2.wav` | sounds | WAV/AN_PROU2 | 48586 |
| `eggs/ZOTT/odd/sounds/AN_ROAR1.wav` | sounds | WAV/AN_ROAR1 | 43042 |
| `eggs/ZOTT/odd/sounds/AN_SADD1.wav` | sounds | WAV/AN_SADD1 | 36904 |
| `eggs/ZOTT/odd/sounds/AN_SADD2.wav` | sounds | WAV/AN_SADD2 | 22027 |
| `eggs/ZOTT/odd/sounds/AN_SADD3.wav` | sounds | WAV/AN_SADD3 | 36326 |
| `eggs/ZOTT/odd/sounds/AN_SADD4.wav` | sounds | WAV/AN_SADD4 | 38984 |
| `eggs/ZOTT/odd/sounds/AN_SCRH2.wav` | sounds | WAV/AN_SCRH2 | 50525 |
| `eggs/ZOTT/odd/sounds/AN_SCRH3.wav` | sounds | WAV/AN_SCRH3 | 50112 |
| `eggs/ZOTT/odd/sounds/AN_SNEZ1.wav` | sounds | WAV/AN_SNEZ1 | 31233 |
| `eggs/ZOTT/odd/sounds/AN_SNOO2.wav` | sounds | WAV/AN_SNOO2 | 49895 |
| `eggs/ZOTT/odd/sounds/AN_SNOR2.wav` | sounds | WAV/AN_SNOR2 | 12861 |
| `eggs/ZOTT/odd/sounds/AN_SNOR4.wav` | sounds | WAV/AN_SNOR4 | 13435 |
| `eggs/ZOTT/odd/sounds/AN_SNOR6.wav` | sounds | WAV/AN_SNOR6 | 12131 |
| `eggs/ZOTT/odd/sounds/AN_SOBB1.wav` | sounds | WAV/AN_SOBB1 | 34664 |
| `eggs/ZOTT/odd/sounds/AN_SOBB2.wav` | sounds | WAV/AN_SOBB2 | 57385 |
| `eggs/ZOTT/odd/sounds/AN_STRG1.wav` | sounds | WAV/AN_STRG1 | 24234 |
| `eggs/ZOTT/odd/sounds/AN_STRG2.wav` | sounds | WAV/AN_STRG2 | 22389 |
| `eggs/ZOTT/odd/sounds/AN_STRL1.wav` | sounds | WAV/AN_STRL1 | 15839 |
| `eggs/ZOTT/odd/sounds/AN_SURP1.wav` | sounds | WAV/AN_SURP1 | 28005 |
| `eggs/ZOTT/odd/sounds/AN_SWAL2.wav` | sounds | WAV/AN_SWAL2 | 46532 |
| `eggs/ZOTT/odd/sounds/AN_SWAT1.wav` | sounds | WAV/AN_SWAT1 | 29912 |
| `eggs/ZOTT/odd/sounds/AN_SWAT2.wav` | sounds | WAV/AN_SWAT2 | 16175 |
| `eggs/ZOTT/odd/sounds/AN_SWAT3.wav` | sounds | WAV/AN_SWAT3 | 27650 |
| `eggs/ZOTT/odd/sounds/AN_TERR1.wav` | sounds | WAV/AN_TERR1 | 30297 |
| `eggs/ZOTT/odd/sounds/AN_TERR2.wav` | sounds | WAV/AN_TERR2 | 35680 |
| `eggs/ZOTT/odd/sounds/AN_WHIN1.wav` | sounds | WAV/AN_WHIN1 | 35408 |
| `eggs/ZOTT/odd/sounds/AN_WHIN2.wav` | sounds | WAV/AN_WHIN2 | 29672 |
| `eggs/ZOTT/odd/sounds/AN_WRES1.wav` | sounds | WAV/AN_WRES1 | 22210 |
| `eggs/ZOTT/odd/sounds/AN_WRES2.wav` | sounds | WAV/AN_WRES2 | 24335 |
| `eggs/ZOTT/odd/sounds/AN_WRES3.wav` | sounds | WAV/AN_WRES3 | 25923 |
| `eggs/ZOTT/odd/sounds/AN_XTRA1.wav` | sounds | WAV/AN_XTRA1 | 608 |
| `eggs/ZOTT/odd/sounds/AN_XTRA2.wav` | sounds | WAV/AN_XTRA2 | 1804 |
| `eggs/ZOTT/odd/sounds/AN_XTRA3.wav` | sounds | WAV/AN_XTRA3 | 3148 |
| `eggs/ZOTT/odd/sounds/AN_XTRA4.wav` | sounds | WAV/AN_XTRA4 | 3148 |
| `eggs/ZOTT/odd/sounds/AN_XTRA5.wav` | sounds | WAV/AN_XTRA5 | 3604 |
| `eggs/ZOTT/odd/sounds/AN_YAWN1.wav` | sounds | WAV/AN_YAWN1 | 49934 |
| `eggs/ZOTT/odd/sounds/RAT1.wav` (same bytes as `eggs/LIPS/odd/sounds/RAT1.wav`) | sounds | WAV/RAT1 | 10643 |
| `eggs/ZOTT/odd/sounds/SHEEP1.wav` (same bytes as `eggs/102/odd/sounds/SHEEP1.wav`) | sounds | WAV/SHEEP1 | 17194 |
| `eggs/ZOTT/odd/strings.json` | strings | 6/4, 6/63 | 41 |
| `eggs/ZOTT/odd/text/AN.def` | text | DEF/AN | 186 |
| `eggs/ZOTT/odd/text/AN.inf` (same bytes as `common/base/text/AN.inf`) | text | INF/AN | 618 |
| `eggs/ZOTT/odd/text/AN.sdb` | text | SDB/AN | 7159 |
| `eggs/ZOTT/odd/text/AN.stb` | text | STB/AN | 482 |
| `eggs/ZOTT/odd/text/AN.tag` (same bytes as `common/base/text/AN.tag`) | text | TAG/AN | 11 |
| `eggs/ZOTT/odd/text/AN_SND.txt` | text | TXT/AN_SND | 8957 |
| `eggs/ZOTT/odd/version/1.json` (same bytes as `eggs/DYNAROO/odd/version/1.json`) | version | 16/1 | 635 |
| `eggs/ZOTT/odx/names/1.json` | names | 15/1 | 53 |
| `eggs/ZOTT/odx/ne/headers.bin` | ne |  | 1024 |
| `eggs/ZOTT/odx/ne/segment-1.bin` (same bytes as `eggs/102/odd/ne/segment-1.bin`) | ne |  | 6144 |
| `eggs/ZOTT/odx/ne/segment-2.bin` (same bytes as `eggs/102/odd/ne/segment-2.bin`) | ne |  | 3584 |
| `eggs/ZOTT/odx/strings.json` | strings | 6/4 | 17 |
| `eggs/ZOTT/odx/text/AN.rdb` (same bytes as `eggs/ZOTT/odd/text/AN.sdb`) | text | RDB/AN | 7159 |
| `eggs/ZOTT/odx/version/1.json` (same bytes as `eggs/DYNAROO/odx/version/1.json`) | version | 16/1 | 638 |
