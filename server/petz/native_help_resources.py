"""Petz 5's help: Petz5.hlp (WinHelp 4) and its contents file Petz5.cnt, from the installation, converted by the
WinHelp reader both games share (server/shared/help_resources.py) into the packet the server sends at
/api/native-help."""

from server.shared.help_resources import convert_help as convert_winhelp

HELP_FILE = "Petz5.hlp"
HELP_CONTENTS_FILE = "Petz5.cnt"
# The converted help, beside (not inside) the source tree of the asset directory.
HELP_PACKET = "help/petz5-help.json"


def convert_help(hlp: bytes, cnt: bytes) -> dict:
    return convert_winhelp(hlp, cnt, hlp_name=HELP_FILE, cnt_name=HELP_CONTENTS_FILE)
