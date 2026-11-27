"""Materialize the generated Nursery HTML and its resources for a static HTTP mount."""

from base64 import b64decode
from hashlib import sha256
from pathlib import Path
import re
from tempfile import TemporaryDirectory


def write_hosted_nursery(page: str, output: Path) -> None:
    """Accept the Nursery renderer's markup and publish it to a fresh directory."""
    if output.exists():
        raise FileExistsError(f"Nursery output already exists: {output}")
    with TemporaryDirectory(dir=output.parent) as temp:
        stage = Path(temp) / "site"
        assets = stage / "assets"
        assets.mkdir(parents=True)

        def asset(content, extension):
            filename = f"{sha256(content).hexdigest()}.{extension}"
            target = assets / filename
            if not target.exists():
                target.write_bytes(content)
            return f"./assets/{filename}"

        def script(match):
            module, body = match.groups()
            url = asset(body.encode(), "mjs" if module else "js")
            return f'<script{module or ""} src="{url}"></script>'

        page = re.sub(r'<script( type="module")?>(.*?)</script>', script, page, flags=re.S)
        # The renderer emits quoted image src values and JSON strings for its audio bank.
        def media(match):
            mime, encoded = match.groups()
            url = asset(b64decode(encoded, validate=True), "png" if mime == "image/png" else "wav")
            return f'"{url}"'

        page = re.sub(r'"data:(image/png|audio/wav);base64,([A-Za-z0-9+/=]+)"', media, page)
        placements = {}

        def placement(match):
            rule = match[1]
            index = placements.setdefault(rule, len(placements))
            return f' data-nursery-style="{index}"'

        page = re.sub(r' style="([^"]+)"', placement, page)

        def stylesheet(match):
            rules = [match[1], *(f'[data-nursery-style="{index}"] {{ {rule} }}'
                                 for rule, index in placements.items())]
            url = asset("\n".join(rules).encode(), "css")
            return f'<link rel="stylesheet" href="{url}">'

        page = re.sub(r"<style>(.*?)</style>", stylesheet, page, flags=re.S)
        (stage / "index.html").write_text(page, encoding="utf-8")
        stage.rename(output)
