"""Public deployment controls; never serialize the process environment."""
import os
import re
from pathlib import Path
from urllib.parse import urlsplit

# PETZ_ENV_FILE names the settings file to read in place of the .env beside the code; empty reads no file (the
# project's tests set it, so that a developer's private .env never reaches them).
ENV_PATH = Path(os.environ['PETZ_ENV_FILE']) if 'PETZ_ENV_FILE' in os.environ else Path(__file__).resolve().parents[2] / '.env'
ASSET_DELIVERY = ('all', 'shadow', 'rooms')
KEYS = ('PETZ_UI_HIDDEN', 'PETZ_UI_DISABLED', 'PETZ_SKIP_PREGAME', 'PETZ_FRAME_INTERPOLATION', 'PETZ_FPS', 'PETZ_PIGS_BUNNIES', 'PETZ_HORSES', 'PETZ_PREVENT_OFFLINE_NEGLECT', 'PETZ_PREVENT_PUT_AWAY_NEGLECT', 'PETZ_CATS_EAT_FISH', 'PETZ_GROW_WHILE_AWAY', 'PETZ_NAME_TAGS', 'PETZ_TEST_CRASH', 'PETZ_MAX_PETS', 'PETZ_MAX_PETS_CAP', 'PETZ_MAX_HOSTS', 'PETZ_HOSTS_WITH_MANY_PETS', 'PETZ_INTRO_ALWAYS', 'PETZ_LOCAL_FILES_MAX_MB', 'PETZ_LOCAL_FILES_MAX_FILES', 'PETZ_ASSET_DELIVERY', 'PETZ_ASSET_BACKGROUND', 'PETZ_HIDE_HAPPY_PET_CERTIFICATE')
FRAME_INTERPOLATION = ('pose', 'translation', 'off')
MAX_PETS_LIMIT = 100
DEFAULT_MAX_PETS = 50
# Most hosts at once (port addition): 1 is the original; at most one dog-slot and one cat-slot host per room.
MAX_HOSTS_LIMIT = 2
# Local Files (port addition): the most a player's own files (File > Local Files...) may take together, in MB (MiB),
# and the most files. They are loaded at every start and kept in the browser beside the game's own data, so phones run
# out of memory or storage first.
LOCAL_FILES_MAX_MB_RANGE = (16, 4096)
LOCAL_FILES_MAX_MB_DEFAULT = 1024
LOCAL_FILES_MAX_FILES_RANGE = (16, 10000)
LOCAL_FILES_MAX_FILES_DEFAULT = 1000
# Earlier UI control names still accepted in .env files.
RENAMED_CONTROLS = {'menu.options.general_options.photo_format': 'photo.format', 'menu.options.cheat_options.restore_runaway': 'menu.options.cheat_options.restore_pet',
                    'menu.options.cheat_options.max_pets': 'menu.options.general_options.max_pets',
                    # Most hosts at once and Hosts visit even with many pets out moved from Cheat Options to Hosts Options.
                    'menu.options.cheat_options.max_hosts': 'menu.options.hosts_options.most_hosts', 'menu.options.cheat_options.hosts_many_pets': 'menu.options.hosts_options.many_pets',
                    # The port's pet rules moved from General Options to Behavior Options' Reframed sections.
                    'menu.options.general_options.cats_eat_mice': 'menu.options.behavior_options.cats_eat_mice',
                    'menu.options.general_options.neglect_put_away': 'menu.options.behavior_options.neglect_put_away',
                    'menu.options.general_options.neglect_offline': 'menu.options.behavior_options.neglect_offline',
                    'menu.options.general_options.grow_while_away': 'menu.options.behavior_options.grow_while_away'}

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


def exact_origins(text, key):
    """The game page origins a setting lists, comma-separated (PETZ_REHOMING_ALLOWED_ORIGINS,
    PETZ_CRASH_REPORTS_ALLOWED_ORIGINS): each an exact HTTP(S) origin with an optional port, written as a browser sends
    it in Origin (lower-case host, no default port); a repeat is kept once. key names the setting in a refusal."""
    origins = []
    for item in text.split(','):
        item = item.strip()
        if not item:
            continue
        if not re.fullmatch(r'https?://(?:[A-Za-z0-9.-]+|\[[0-9A-Fa-f:.]+\])(?::[0-9]{1,5})?', item):
            raise ValueError(f'{key} requires exact HTTP(S) origins')
        parsed = urlsplit(item)
        port = parsed.port
        if port == 0:
            raise ValueError(f'Invalid port in {key}')
        host = parsed.hostname
        if ':' in host:
            host = '[' + host + ']'
        default_port = 443 if parsed.scheme == 'https' else 80
        origins.append(f'{parsed.scheme}://{host}' + (f':{port}' if port and port != default_port else ''))
    return tuple(dict.fromkeys(origins))


def load_runtime_config(path=ENV_PATH, environ=None):
    values = load_environment_values(KEYS, path, environ)
    def controls(key):
        rows = [RENAMED_CONTROLS.get(x.strip(), x.strip()) for x in values.get(key, 'menu.help.how_to_order,intro.how_to_order' if key == 'PETZ_UI_HIDDEN' else '').split(',') if x.strip()]
        for row in rows:
            if not re.fullmatch(r'(?:menu(?:\.[a-z0-9_]+)*|goto(?:\.[a-z0-9_]+)*|intro(?:\.(?:how_to_order|next|previous))?|case(?:\.search)?|closet(?:\.(?:search|category))?|photo(?:\.(?:format|options))?|adoption(?:\.(?:rehome(?:\.share)?|looking_for_home))?|command\.[0-9]+|toolbar(?:\.(?:start|save_pets|import_pet|close_game|back_up|restore|loading_indicator))?|notice(?:\.saved_data)?|window(?:\.(?:minimize|maximize|close|restore_minimized))?)', row):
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
    # PETZ_MAX_PETS is the default pets out, PETZ_MAX_PETS_CAP the most a player may choose in Cheat Options.
    def pets(key, default, most):
        value = values.get(key, default).strip()
        if not re.fullmatch(r'[1-9][0-9]{0,3}', value) or not 2 <= int(value) <= most:
            raise ValueError(f'{key} must be an integer from 2 to {most}' + (' (PETZ_MAX_PETS_CAP)' if key == 'PETZ_MAX_PETS' else ''))
        return int(value)
    cap = pets('PETZ_MAX_PETS_CAP', str(MAX_PETS_LIMIT), MAX_PETS_LIMIT)
    max_pets = pets('PETZ_MAX_PETS', str(min(DEFAULT_MAX_PETS, cap)), cap)
    def local_files(key, default, bounds, unit=''):
        value = values.get(key, str(default)).strip()
        if not re.fullmatch(r'[1-9][0-9]{0,4}', value) or not bounds[0] <= int(value) <= bounds[1]:
            raise ValueError(f'{key} must be an integer from {bounds[0]} to {bounds[1]}{unit}')
        return int(value)
    local_files_mb = local_files('PETZ_LOCAL_FILES_MAX_MB', LOCAL_FILES_MAX_MB_DEFAULT, LOCAL_FILES_MAX_MB_RANGE, ' (megabytes)')
    local_files_count = local_files('PETZ_LOCAL_FILES_MAX_FILES', LOCAL_FILES_MAX_FILES_DEFAULT, LOCAL_FILES_MAX_FILES_RANGE)
    # Load on demand (web/petz/native-asset-store.js): all = every game file before the start (the default).
    delivery = values.get('PETZ_ASSET_DELIVERY', 'all').strip().lower()
    if delivery not in ASSET_DELIVERY:
        raise ValueError('PETZ_ASSET_DELIVERY must be ' + ' or '.join(ASSET_DELIVERY))
    max_hosts = values.get('PETZ_MAX_HOSTS', '1').strip()
    if not re.fullmatch(r'[1-9]', max_hosts) or int(max_hosts) > MAX_HOSTS_LIMIT:
        raise ValueError(f'PETZ_MAX_HOSTS must be an integer from 1 to {MAX_HOSTS_LIMIT}')
    return {'hidden': controls('PETZ_UI_HIDDEN'), 'disabled': controls('PETZ_UI_DISABLED'),
            'skipPregame': boolean('PETZ_SKIP_PREGAME', 'false'),
            # Testing aid (port addition): the start-up Intro pages at every start, not only the first.
            'introAlways': boolean('PETZ_INTRO_ALWAYS', 'false'), 'frameInterpolation': interpolation, 'fps': int(fps),
            # Adoptable pigs and bunnies (deliberate deviation), on by default.
            'pigsBunnies': boolean('PETZ_PIGS_BUNNIES', 'true'),
            # Port species Horsez (.horse), on by default.
            'horses': boolean('PETZ_HORSES', 'true'),
            'preventOfflineNeglect': boolean('PETZ_PREVENT_OFFLINE_NEGLECT', 'true'),
            'preventPutAwayNeglect': boolean('PETZ_PREVENT_PUT_AWAY_NEGLECT', 'true'), 'maxPets': max_pets, 'maxPetsCap': cap,
            'catsEatFish': boolean('PETZ_CATS_EAT_FISH', 'false'),
            # Petz grow up while game is closed (port addition, deliberate deviation), off by default.
            'growWhileAway': boolean('PETZ_GROW_WHILE_AWAY', 'false'),
            # Draw name tags on petz (port addition, presentation only), off by default.
            'nameTags': boolean('PETZ_NAME_TAGS', 'false'),
            # General Options > Gameplay: Don't show the Happy Pet Certificate (port addition), on by default.
            'hideHappyPetCertificate': boolean('PETZ_HIDE_HAPPY_PET_CERTIFICATE', 'true'),
            # Debug Options' Test crash report button (a testing aid): shown only when asked for.
            'testCrash': boolean('PETZ_TEST_CRASH', 'false'),
            # Local Files (port addition): the most the player's own files may take together, in MiB, and the most files.
            'localFilesMaxMb': local_files_mb, 'localFilesMaxFiles': local_files_count,
            # Most hosts at once and whether hosts still visit with more than two pets out (port additions).
            'maxHosts': int(max_hosts), 'hostsWithManyPets': boolean('PETZ_HOSTS_WITH_MANY_PETS', 'false'),
            'assetDelivery': delivery, 'assetBackground': boolean('PETZ_ASSET_BACKGROUND', 'true')}
