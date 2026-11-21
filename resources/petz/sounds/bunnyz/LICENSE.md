# Bunny sounds (port assets)

Port addition, owner decision 2026-11-07: Petz 5's Bunny.cat (and Petz 4's) ships no
recording of its own, so these real rabbit recordings give the Bunny its own voice under
the pigs and bunnies option (PETZ_PIGS_BUNNIES). They are not Petz files and not part of
the imported installation. `petz/native_bunny_sounds.py` and `web/native-pig-bunny-sounds.js`
pin every file by size and SHA-256.

All six sources are dedicated to the public domain under
[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). No attribution
is required; it is recorded here for provenance. All were downloaded on 2026-11-07.

| Source | Title | Author | Licence | Downloaded file (SHA-256) |
| --- | --- | --- | --- | --- |
| https://commons.wikimedia.org/wiki/File:Rabbit_oinks_and_squeaks.wav (from https://freesound.org/people/kessir/sounds/372075/) | Rabbit oinks and squeaks | kessir | CC0 1.0 | original 44.1 kHz float WAV, `6d18f210dd144c7e5e12b82b191ec8fb5d9d712c439ef12e84187c3a037920c7` |
| https://freesound.org/people/lucyve/sounds/205574/ | bunny left ear (tooth purring while an ear is stroked) | lucyve | CC0 1.0 | Freesound HQ MP3 preview, `fb634d656733f5438e51fd965b567872bafafe5af3639014c0e7115bbe8e3476` |
| https://freesound.org/people/lucyve/sounds/205576/ | bunny sneeze | lucyve | CC0 1.0 | Freesound HQ MP3 preview, `05520a65675c93828ff7ab921e9ed39843b958bc113c9f957c86a3b1d05eca99` |
| https://freesound.org/people/kessir/sounds/386007/ | Rabbit Thump on Soil | kessir | CC0 1.0 | Freesound HQ MP3 preview, `a858c0375eac0807f773366e5d4c8dc260bdb38b2427999b63b03a8b81a4bd40` |
| https://freesound.org/people/BeeProductive/sounds/376187/ | Rabbit drinking.wav | BeeProductive | CC0 1.0 | Freesound HQ MP3 preview, `fe0ae74ff362705fbf980eff446bcc839f0fdaf3919ae99bf4f3e67f2b75cf85` |
| https://freesound.org/people/BeeProductive/sounds/380890/ | rabbit eating.wav | BeeProductive | CC0 1.0 | Freesound HQ MP3 preview, `e3376d4e22b07cc21a8b17a88ee2142c12ff925049af86fa3b86dc1d2fa05c7a` |

Freesound serves original files only to signed-in users, so its public HQ MP3 previews
were used (lossy; adequate at 22,050 Hz). The licence was read from each sound's page.

## Conversion

Decoded with Microsoft Edge's `decodeAudioData` into a 22,050 Hz context, channels averaged
to mono. Each clip: the window below cut out, DC removed, 5 ms fade in, 20 ms fade out, peak
normalised to 0.855 of full scale (the peak level of the Petz 5 cat and pig recordings),
written as 16-bit PCM mono 22,050 Hz WAV.

| File | Source | Window (s) | Use |
| --- | --- | --- | --- |
| BN_OINK01..04 | Rabbit oinks and squeaks | 20.15-20.90, 20.95-21.35, 22.00-22.45, 22.50-23.00 | contented honking (coo rows) |
| BN_SQUEAK01..04 | Rabbit oinks and squeaks | 6.45-6.90, 11.80-12.12, 27.20-27.75, 34.35-34.78 | whimper, surprise, newborn cries |
| BN_GRUNT01..02 | Rabbit oinks and squeaks | 9.00-9.52, 34.15-34.33 | grunt, growl, sigh, yawn |
| BN_PURR01..04 | bunny left ear | 3.10-3.70, 9.05-9.65, 10.10-10.65, 17.15-17.65 | purr |
| BN_SNEEZE01 | bunny sneeze | 0.52-0.92 | sneeze |
| BN_THUMP01..02 | Rabbit Thump on Soil | 0.58-1.00, 3.82-4.25 | hiss (alarm thump) |
| BN_DRINK01..04 | Rabbit drinking.wav | 1.95-2.45, 5.35-5.60, 7.55-7.80, 17.25-17.45 | lapping water, suckling |
| BN_CHEW01..04 | rabbit eating.wav | 43.15-43.60, 45.10-45.60, 51.50-51.95, 64.50-65.15 | crunching and chewing |
