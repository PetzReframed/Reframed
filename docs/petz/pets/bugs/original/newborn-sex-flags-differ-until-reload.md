# A newborn's two sex flags can differ until reload

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The original child factory draws a newborn's sex twice and writes the second draw only to its PetzInfo, so the sex in its ancestry can disagree with its live sex until the child is restored. This page gives the evidence in the original program and what the port does with it.

*Verified.* The child factory first writes the same random sex to PetzInfo and
Ancestry (`57ed13`, `57ed20`). Later in that factory, Pet `+44c(50)` draws again
and overwrites only PetzInfo (`57efe7..57efeb`, `57e980..57e986`). A newborn's
Ancestry flag can therefore disagree with its live sex. On child restoration,
`4d17cf..4d17d5` copies PetzInfo's sex into Ancestry.

The saved bytes retain the original values; loading them can legitimately
change the live ancestry flag. `tests/petz/test_native_pet_child_factory.py` pins
both draws and the restoration write. The browser family check verifies this
synchronization separately from sibling GUID repair and compares all other
ancestry bytes exactly. This behavior is preserved.
