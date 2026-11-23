"""Oddballz' files as named files (resources/oddballz/) and the tools that turn them back into the exact original bytes.

python -m tools.oddballz.assets extract --disk-dir PATH --esp-dir PATH
                                                   the installer disk and the downloadable eggs -> resources/oddballz/
python -m tools.oddballz.assets build [--out DIR]          resources/oddballz/ -> the original files (build/resources/oddballz/)
python -m tools.oddballz.assets verify [--disk-dir PATH] [--esp-dir PATH]
                                                   rebuild in memory and check every size and SHA-256 (and, with the
                                                   disk and the downloadable eggs, every byte against them)

The disk folder defaults to ODDBALLZ_DISK_DIR, the folder of downloadable eggs (.esp files) to ODDBALLZ_ESP_DIR. Both
are only read. Layout and formats: Petz5Reframed-Docs/oddballz/README.md.
The same idea as tools.petz.assets for Petz 5, whose picture storage and byte-for-byte kinds are used as they are.
"""
