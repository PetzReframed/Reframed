"""The game's assets as named files (resources/petz/) and the tools that turn them back into the exact bytes the runtime reads.

python -m tools.petz.assets extract --game-dir PATH   original installation (+ project additions) -> resources/petz/
python -m tools.petz.assets build [--out DIR]         resources/petz/ -> build/resources/petz/ (or DIR): modules, packets, bundle (generated)
python -m tools.petz.assets verify [--game-dir PATH]  every built byte against its build record (and the installation)
python -m tools.petz.assets previews                  write the derived previews (*.preview.png, not tracked) again
python -m tools.petz.assets accept FILE...             take edited tree files into the records (checked; see Editing an asset;
                                                 a BMP saved in a picture's place becomes its .jxl, a WAV saved in a
                                                 FLAC sound's place its .flac)
python -m tools.petz.assets pins [PATH...]            which code checks the original bytes of tree files
python -m tools.petz.assets fonts --packets DIR       take newly converted font packets (server.petz.native_font_resources) into fonts/
python -m tools.petz.assets pictures                  store bitmaps the tree still holds as .bmp files as JPEG XL (.jxl + recipe)
python -m tools.petz.assets sounds [--dry-run]        store PCM sounds the tree still holds as .wav files as FLAC (.flac + recipe)
python -m server.petz.additional_assets --plan PLAN     add reviewed legacy downloads to resources/petz/ (tools/petz/assets/add.py) and build

Layout and formats: Petz5Reframed-Docs/formats/asset-layout.md.
"""
