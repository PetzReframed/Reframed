"""Public deployment controls; never serialize the process environment."""
import os
import re
from pathlib import Path

ENV_PATH = Path(__file__).resolve().parent.parent / '.env'
KEYS = ('PETZ_UI_HIDDEN', 'PETZ_UI_DISABLED', 'PETZ_SKIP_PREGAME', 'PETZ_FRAME_INTERPOLATION', 'PETZ_FPS', 'PETZ_PIGS_BUNNIES', 'PETZ_PREVENT_OFFLINE_NEGLECT', 'PETZ_PREVENT_PUT_AWAY_NEGLECT', 'PETZ_MAX_PETS')
FRAME_INTERPOLATION = ('pose', 'translation', 'off')
# Earlier UI control names still accepted in .env files.
RENAMED_CONTROLS = {'menu.options.general_options.photo_format': 'photo.format', 'menu.options.cheat_options.restore_runaway': 'menu.options.cheat_options.restore_pet'}

def load_environment_values(keys, path=ENV_PATH, environ=None):
    values = {}
    if Path(path).is_file():
        for number, line in enumerate(Path(path).read_text(encoding='utf-8-sig').splitlines(), 1):
            line = line.strip()
            if not line or line.startswith('#'):
                continue
            key, sep, value = line.removeprefix('export ').partition('=')
            key = key.strip()
            if key not in keys:
                continue
            if not sep:
                raise ValueError(f'.env line {number}: expected KEY=VALUE')
            value = value.strip()
            if value.startswith(('"', "'")):
                quote = value[0]
                end = value.find(quote, 1)
                if end < 0 or (value[end+1:].strip() and not value[end+1:].strip().startswith('#')):
                    raise ValueError(f'.env line {number}: invalid quoted value')
                value = value[1:end]
            else:
                value = re.split(r'\s+#', value, maxsplit=1)[0].strip()
            values[key] = value
    env = os.environ if environ is None else environ
    values.update({key: env[key] for key in keys if key in env})
    return values


def load_runtime_config(path=ENV_PATH, environ=None):
    values = load_environment_values(KEYS, path, environ)
    def controls(key):
        rows = [RENAMED_CONTROLS.get(x.strip(), x.strip()) for x in values.get(key, '').split(',') if x.strip()]
        for row in rows:
            if not re.fullmatch(r'(?:menu(?:\.[a-z0-9_]+)*|goto(?:\.[a-z0-9_]+)*|intro(?:\.(?:how_to_order|next))?|case(?:\.search)?|photo(?:\.(?:format|options))?|adoption(?:\.(?:rehome(?:\.share)?|looking_for_home))?|command\.[0-9]+|toolbar(?:\.(?:start|save_pets|import_pet|close_game|back_up|restore|loading_indicator))?|window(?:\.(?:minimize|maximize|close|restore_minimized))?)', row):
                raise ValueError(f'{key}: invalid UI control {row!r}')
        return list(dict.fromkeys(rows))
    def boolean(key, default):
        value = values.get(key, default).lower()
        if value not in ('true', 'false'):
            raise ValueError(f'{key} must be true or false')
        return value == 'true'
    interpolation = values.get('PETZ_FRAME_INTERPOLATION', 'pose').lower()
    if interpolation not in FRAME_INTERPOLATION:
        raise ValueError('PETZ_FRAME_INTERPOLATION must be pose, translation or off')
    fps = values.get('PETZ_FPS', '20').strip()
    if fps not in ('20', '40', '60'):
        raise ValueError('PETZ_FPS must be 20, 40 or 60')
    max_pets = values.get('PETZ_MAX_PETS', '2').strip()
    if not re.fullmatch(r'(?:[2-9]|10)', max_pets):
        raise ValueError('PETZ_MAX_PETS must be an integer from 2 to 10')
    return {'hidden': controls('PETZ_UI_HIDDEN'), 'disabled': controls('PETZ_UI_DISABLED'),
            'skipPregame': boolean('PETZ_SKIP_PREGAME', 'false'), 'frameInterpolation': interpolation, 'fps': int(fps),
            # Adoptable pigs and bunnies (owner-approved deviation), on by default.
            'pigsBunnies': boolean('PETZ_PIGS_BUNNIES', 'true'),
            'preventOfflineNeglect': boolean('PETZ_PREVENT_OFFLINE_NEGLECT', 'false'),
            'preventPutAwayNeglect': boolean('PETZ_PREVENT_PUT_AWAY_NEGLECT', 'false'), 'maxPets': int(max_pets)}
