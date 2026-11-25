# Xmas Tree decorations lose recent changes during Cabinet retirement

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Xmas Tree writes its decoration list only when the whole game closes, so a Tree that a Kitchen cabinet retires during play loses its recent decoration changes. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original Tree destructor writes its decoration list only during whole-game
Close. A persistent Cabinet can save its direct Tree row and then retire the
Tree while the shutdown flag is clear. Recent decoration changes consequently
do not reach the original ordinal state: a selected reached two-to-three-row
case reloads the older two-row list. The original destructor at `100013d3` tests Shell byte `+2d`;
`100013d6` skips the writer when it is clear. The count test at
`100013dc` / `100013e0` also skips empty lists. On ordinary retirement,
`1000149a`–`100014ac` instead retires children through `+6c(1)`. The complete
original body is pinned by `tests/petz/test_native_xmas_tree.py`; the Tree and
decoration source checks pass 20 cases.

Reframed saves decoration state with the parent's exact serialized Tree row
before deferred retirement. Loading that row restores its corresponding state,
including an empty list, while fresh catalog Trees start empty. Legacy ordinal
records are preserved for migration; sidecars do not change original saved
actor rows or pet formats. The Tree destructor no longer rewrites unrelated
ordinal slots at Close. Original child recreation and retirement remain native.

The implementation spans `native-host-object-saving.js`,
`native-host-saved-objects.js`, `native-xmas-tree.js` and the
`native-tree-host-payload.js` / `native-tree-host-options.js` helpers.
Both public runtimes preserve a Kitchen Tree with three decorations while a
fresh Family Room Tree changes from explicit zero to one, then restore both
through actual refresh and Kitchen reentry. Public extraction rebuilds the
Kitchen Tree's three children. Both runtimes release all
tracked owners at Close with no runtime errors. This proves
the bounded cabinet/offroom workflow, not arbitrary container or legacy-save
identity recovery.
See [Tree persistence checks](../../../testing/earlier-game-toys.md#tree-storage-across-cabinet-retirement)
for component coverage and the separate port checkpoint-erasure regression.
