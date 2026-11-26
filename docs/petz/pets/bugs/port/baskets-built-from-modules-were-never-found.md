# Baskets built from their modules were never found

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

A Wicker Basket or Nest Bed built from its module answered the basket query false in the port, so StateDropped and the basket goal filter never found it. This page gives the failure, its cause and the fix.

- A Wicker Basket or Nest Bed built from its module answered the basket query
  (`+240`) false, so StateDropped and the basket goal filter never found it.
  Both module roots import EXE `4cfdb0` (true) at `+240` and `4b2670` (false)
  at `+1e4`, as the EXE `Sprite_Bask` root does; the target-class query
  recognizes them.
