"""Inventory of converted room art shipped with the Petz 4 room set."""
import json
import re


def restored_room_inventory(directory):
    index = directory / "rooms.json"
    if index.is_symlink() or index.stat().st_size > 64 * 1024:
        raise ValueError("Invalid restored room index")
    rooms = json.loads(index.read_bytes())
    if not isinstance(rooms, list) or not 1 <= len(rooms) <= 64:
        raise ValueError("Invalid restored room list")
    files = {"rooms.json"}
    seen = set()
    for room in rooms:
        if not isinstance(room, dict):
            raise ValueError("Invalid restored room record")
        name, backdrop, films = room.get("room"), room.get("backdrop"), room.get("films")
        if (not isinstance(name, str) or not re.fullmatch(r"[A-Za-z][A-Za-z0-9 ]{0,63}", name)
                or name in seen or not isinstance(films, list) or len(films) > 128
                or any(not isinstance(stem, str) or not re.fullmatch(r"[A-Z0-9_]{1,80}", stem)
                       for stem in [backdrop, *films]) or len(films) != len(set(films))):
            raise ValueError("Invalid restored room resource name")
        if "surface" in room:
            if room["surface"] != backdrop:
                raise ValueError("Invalid restored room surface")
            files.add(f"{name}/{backdrop}.srf")
        seen.add(name)
        files.update(f"{name}/{backdrop}.{ext}" for ext in ("jxl", "json"))
        files.update(f"{name}/{stem}.{ext}" for stem in films for ext in ("spr", "flh"))
        extras = room.get("files", [])
        if not isinstance(extras, list) or len(extras) > 512:
            raise ValueError("Invalid restored room file list")
        for filename in extras:
            if (not isinstance(filename, str)
                    or not re.fullmatch(r"[A-Za-z0-9_-]{1,100}\.(?:jxl|json|txt|str|rcdata|pzsf|wav)", filename)
                    or f"{name}/{filename}" in files):
                raise ValueError("Invalid restored room file")
            files.add(f"{name}/{filename}")
    return files
