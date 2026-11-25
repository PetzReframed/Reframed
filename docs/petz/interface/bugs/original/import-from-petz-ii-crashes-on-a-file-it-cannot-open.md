# Import From > Petz II crashes when a file cannot be opened

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

The original Petz II importer of File > Import From reads through a null file when the chosen file or the new Adopted Petz file cannot be opened, and the game faults. This page gives the evidence in the original program, the port's correction and the checks that verify it.

In ImportAnyPetz's Petz II importer (`4c46e0`) a failed `fopen` of the chosen
file (`4c48fd`) or of the new Adopted Petz file (`4c49b2`) reads the `_flag`
word of a NULL `FILE` (address 0xC), so the game faults. The port sets
ERROR_ACCESS_DENIED and takes the routine's own error path: error 0x12 "Error
Copying Petz" with the system text. (In the browser the chosen file is always
readable; the write fails only when browser storage does.) Found from the code
only; not observed in the original.
