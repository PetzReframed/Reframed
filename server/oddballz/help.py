"""Oddballz's help: ODDZHELP.HLP of the original disk (WinHelp 3.1, with no contents file), converted by the WinHelp
reader both games share (server/shared/help_resources.py) into the data of the Help viewer both games share. The asset
tool keeps the help's pictures as JPEG XL in the tree beside it (tools/oddballz/assets/extract.py) and puts the
converted help, its pictures as JPEG XL packages, in the bundle (tools/oddballz/assets/bundle.py), which the page reads
when the help opens (web/oddballz/bundle.js loadOddballzHelp)."""

from server.shared.help_resources import convert_help

HELP_FILE = "ODDZHELP.HLP"
HELP_TREE = "help/ODDZHELP.HLP"
HELP_PICTURES = "help/pictures"
HELP_ITEM = "help/oddballz-help.json"
# The retail disk's file, the one the page accepts (its WinHelp container declares 225,074 of its bytes).
HELP_SIZE = 225146
HELP_SHA256 = "39a2aa23b7b84832613c93751664c23560dc79bfc9a13a3efb1d3470565694e8"
# The help has no .cnt: the Contents tab's book of the original help is made from its own table of contents, the topic
# "Contents" (sections I to IV with their jumps).
CONTENTS_TOPIC = "Contents"


def convert_oddballz_help(hlp: bytes) -> dict:
    return convert_help(hlp, None, hlp_name=HELP_FILE, contents_topic=CONTENTS_TOPIC)
