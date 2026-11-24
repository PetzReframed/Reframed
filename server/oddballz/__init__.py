"""Readers for the original Oddballz (PF.Magic, 1996) files: the installer disk's archives, the 16-bit modules and
their resources, and the game's own data formats. What `petz/` is to Petz 5.

Everything here takes bytes and returns values; nothing is executed and nothing is written. The input is a copy of
the installer disk and is treated as untrusted: sizes are bounded and every offset is checked against the bytes it
points into.
The named asset tree made from the disk is `resources/oddballz/` (tools/oddballz/assets); the description is the docs'
`oddballz/README.md`.
"""
