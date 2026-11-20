"""The game's assets as named files (resources/petz/) and the tools that turn them back into the exact bytes the runtime reads.

python -m tools.assets extract --game-dir PATH   original installation (+ project additions) -> resources/petz/
python -m tools.assets build [--out DIR]         resources/petz/ -> build/resources/petz/ (or DIR): modules, packets, bundle (generated)
python -m tools.assets verify [--game-dir PATH]  every built byte against its build record (and the installation)
python -m tools.assets previews                  write the derived previews (*.preview.png, not tracked) again
python -m tools.assets accept FILE...             take edited tree files into the records (checked; see Editing an asset;
                                                 a BMP saved in a picture's place becomes its .jxl)
python -m tools.assets pins [PATH...]            which code checks the original bytes of tree files
python -m tools.assets fonts --packets DIR       take newly converted font packets (petz.native_font_resources) into fonts/
python -m tools.assets pictures                  store bitmaps the tree still holds as .bmp files as JPEG XL (.jxl + recipe)
python -m petz.additional_assets --plan PLAN     add reviewed legacy downloads to resources/petz/ (tools/assets/add.py) and build

Layout and formats: Petz5Reframed-Docs/asset-layout.md.
"""
