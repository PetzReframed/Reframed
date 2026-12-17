"""A private original pet and its companion files for each online player."""

import base64
import binascii
from dataclasses import dataclass
from pathlib import Path

from server.petz.name_filter import load_name_filter
from server.petz.pet_file import PetFileError, read_pet
from server.petz.rehoming import (MAX_FILE_BYTES, MAX_FILES, MAX_MANIFEST_BYTES, RehomingConfig,
                                  RehomingRejected, _check_file_names, _decode_files, load_breeds)

MAX_PET_BYTES = 1024 * 1024
MAX_REQUEST_BYTES = RehomingConfig(max_pet_bytes=MAX_PET_BYTES).max_request_bytes
_BREEDS = frozenset(name.lower() for name in load_breeds(Path(__file__).resolve().parents[2] / 'web'))
_NAMES = load_name_filter()


class UploadError(ValueError):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def check_upload_body(raw):
    """Bound the JSON before decoding. Only the base64 strings may be large."""
    if len(raw) > MAX_REQUEST_BYTES or sum(raw.count(c) for c in b'{[,') > MAX_MANIFEST_BYTES:
        raise UploadError(413, 'The pet upload is too large.')


def _bundle(pet, files):
    def encode(data):
        return base64.b64encode(data).decode('ascii')
    return {'pet': encode(pet), 'files': [
        {'folder': folder, 'name': name, 'data': encode(data)} for folder, name, data in files
    ]}


@dataclass(frozen=True)
class PetUpload:
    name: str
    breed: str
    species: str
    pet: bytes
    files: tuple[tuple[str, str, bytes], ...]

    def bundle(self):
        """Private renderer input for checking the upload before replacing the previous pet."""
        return _bundle(self.pet, self.files)


def validate_upload(payload):
    if (not isinstance(payload, dict) or set(payload) - {'pet', 'files'}
            or not isinstance(payload.get('pet'), str)):
        raise UploadError(400, 'Choose one .pet file and its optional companion files.')
    if len(payload['pet']) > 4 * ((MAX_PET_BYTES + 2) // 3):
        raise UploadError(413, 'The .pet file exceeds 1 MiB.')
    try:
        data = base64.b64decode(payload['pet'], validate=True)
    except (ValueError, binascii.Error) as error:
        raise UploadError(400, 'Invalid pet encoding.') from error
    if len(data) > MAX_PET_BYTES:
        raise UploadError(413, 'The .pet file exceeds 1 MiB.')
    try:
        pet = read_pet(data)
    except PetFileError as error:
        raise UploadError(422, 'Choose a valid Petz 5 .pet file.') from error
    if _NAMES.blocked(pet['name']) or _NAMES.blocked(pet['breed'], file_stem=True):
        raise UploadError(422, 'This pet or breed name cannot be shown online.')
    try:
        files = _decode_files(payload.get('files', []), MAX_FILE_BYTES)
        rows = [row for row, _ in files]
        _check_file_names(rows, data, _BREEDS)
    except RehomingRejected as error:
        raise UploadError(error.status, 'Check the companion files and include the matching custom breed.') from error
    return PetUpload(pet['name'], pet['breed'], pet['species'], data,
                     tuple((row['folder'], row['name'], raw) for row, raw in files))


def init(db):
    """Use the player database and its foreign keys so expiry also removes every companion."""
    db.execute('''CREATE TABLE IF NOT EXISTS pets (
        player_id TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
        name TEXT NOT NULL, breed TEXT NOT NULL, species TEXT NOT NULL, original BLOB NOT NULL
    )''')
    db.execute('''CREATE TABLE IF NOT EXISTS pet_files (
        player_id TEXT NOT NULL REFERENCES pets(player_id) ON DELETE CASCADE,
        position INTEGER NOT NULL, folder TEXT NOT NULL, name TEXT NOT NULL, content BLOB NOT NULL,
        PRIMARY KEY (player_id, position)
    )''')


def describe(db, player_id):
    row = db.execute('SELECT name, breed, species FROM pets WHERE player_id = ?', (player_id,)).fetchone()
    return None if row is None else {'name': row[0], 'breed': row[1], 'species': row[2]}


def delete(db, player_id):
    db.execute('DELETE FROM pets WHERE player_id = ?', (player_id,))


def replace(db, player_id, upload):
    """Replace a validated bundle inside the caller's player transaction."""
    delete(db, player_id)
    db.execute('INSERT INTO pets (player_id, name, breed, species, original) VALUES (?, ?, ?, ?, ?)',
               (player_id, upload.name, upload.breed, upload.species, upload.pet))
    db.executemany('INSERT INTO pet_files (player_id, position, folder, name, content) VALUES (?, ?, ?, ?, ?)',
                   ((player_id, index, *file) for index, file in enumerate(upload.files)))
    return describe(db, player_id)


def load(db, player_id):
    """Return a fresh bundle for the private game runner inside the same read transaction."""
    row = db.execute('SELECT original FROM pets WHERE player_id = ?', (player_id,)).fetchone()
    if row is None:
        return None
    files = db.execute('SELECT folder, name, content FROM pet_files WHERE player_id = ? ORDER BY position',
                       (player_id,))
    return _bundle(row[0], files)
