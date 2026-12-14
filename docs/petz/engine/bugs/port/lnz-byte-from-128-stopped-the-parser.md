# A byte from 128 in a pet's LnZ text stopped the port's parser

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

The port's LnZ parser stopped with an error at a byte from 128 in a pet's appearance text, which the original reads like any other character. This page gives the cause, the fix and the checks that verify it.

Each pet carries its appearance as two LnZ texts, the adult's and the juvenile's. The loader copies each from the
file up to its NUL and the LnZ parser (`433450`) reads it as bytes; nothing decodes it as text. A text edited by hand
can hold bytes the game does not write: accented letters in a comment or a name, a control character.

The original reads such a byte like any other character. Its parser asks MSVCRT's `isspace` and `isdigit` about a
byte, passed as a signed `char`, at the start of a line, before a comment and in a `#` line; the row readers after it
tell spaces and digits from everything else in the same way. Inside a comment no byte is looked at, and a section
whose name the game does not know is never asked for.

The port's parser stopped with an error at a byte from 128, because a negative argument to those two functions is
outside what the C standard defines. This was a defect of the port, not original behaviour. The 32-bit `msvcrt.dll`
of a current Windows installation, read as bytes, indexes its table with the low byte of the argument (only -1, end
of file, apart), and in its default table no byte from 128 has a class. `web/petz/native-lnz-parser.js` now answers
the same: such a byte is neither a space nor a digit and stays in its row. A `#` line whose letter is such a byte
still stops the load, as any character outside `a` to `z` does there (the original reads outside its 26-entry table).

What such a byte does, by where it is: nothing in a comment; an unknown section in a section name; the end of the
number in a numeric row, as a letter would be; part of the name in a texture row. A vertical tab or a form feed is a
space to every reader, like a tab; other control characters are ordinary characters. The text is kept byte for byte:
the parser works on a copy, and the pet's file is written from the kept text.

File > File Manager accepts a pet whose LnZ texts hold any bytes, for both layouts (the Petz 3 and Petz 4 reader never
checked them); each text must still end within 65536 bytes and be followed by its end marker. The copy of a pet that
is given to other players is stored with only the characters the game writes
([Rehoming a pet](../../../interface/rehoming-and-sharing.md#rehoming-a-pet)).

Covered by `tests/petz/native-lnz-parser.test.mjs` (bytes 128, 233 and 255 at the start of a line, before a comment,
inside comments, in a section name and after a number) and `tests/petz/browser-local-pet-files.test.mjs`
(both layouts read with such texts and unchanged; the reader as called for another player's pet refuses each kind of
byte). Verification limits: one current runtime file was read, not the runtime of the game's own time, which may
class a negative argument differently; the lookup of a texture whose name holds such a byte was not followed to its
end and is expected to end as for any name no file has; no such pet was loaded in a browser.
