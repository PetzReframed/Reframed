# A late press changes your Mr Knight choice

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Mr Knight takes every button press as the player's choice and judges the round only after the knight's reveal, so the player can change the choice after seeing his hand. This page gives the evidence in the original program; what the port does about it is not recorded yet.

*Verified for the bytes and in Node.* Every button press writes the choice
(`58f0b0`), and the round is judged only once the knight's reveal animation
has played (`58f4a0`). Pressing another button while he shows his hand
replaces your choice, so a player can answer his hand.
