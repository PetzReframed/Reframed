# Manually edited odd eyes lose their pair during inheritance

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The original inheritance reads only the first iris colour of a parent and writes it to both eyes of the offspring, so a manually edited pair of odd eyes is not inherited as a pair. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original standard cat/dog inheritance path reads only the first iris outline
color (`476627..47662d`, LnZ `+8a8` and `+e7d4`) and writes the resulting single
color to both offspring iris indices (`488d20`, `+8a8` and `+8ac`). A manually
edited second eye therefore has no separate inherited trait. Saved appearance
and the parental genome are independent; changing visible eyes does not rebuild
the genome. The [source and format evidence](#manually-edited-odd-eyes-do-not-become-a-separate-inherited-trait)
distinguishes this limitation from painted or textured eyes.

Reframed keeps the selected parent's asymmetric iris-outline pair together in
ordinary offspring adult and juvenile LnZ. `native-lnz-appearance-selection.js`
records the parent selected by the existing eye-trait choice, including its
blue/nonblue dominance rule. `native-eye-pair-inheritance.js` transfers that
parent's pair after ordinary appearance mixing, using each appearance's own
iris indices and clearing stale saved text. Each symmetric phase retains the
original result, including mutation. Asymmetric phases keep their complete
pair instead of the scalar mutation result. This pair transfer adds no random
draw. When both phases instead remain symmetric, the separate
[heterochromia mutation](../../breeding-and-litters.md#the-litters-lnz-genes)
can change one eye. It adds one chance draw and, on success, side and colour
draws. No gene, saved metadata or file-format extension is added. Custom breed
appearance overrides remain authoritative.

`tests/petz/native-eye-pair-inheritance.test.mjs` covers both species, parent choices,
dominance, different iris indices, unchanged parents, symmetric mutation,
exception cleanup and native save/parser round trips into another generation.
The original-source regression pins the single-iris read and same-color stores.
The paired-color regressions fail without the correction.

`tests/petz/check_browser_native_selected_litter.py` passes in actual Edge main-thread
and worker runtimes. Fresh imported male and female cat copies receive explicit manual
parent-eye edits while paused, with unchanged genome and unrelated bytes, then
public Save pets and reload. Public Make pregnant with four offspring creates
four real unborn owners; each saved adult/juvenile pair matches one complete
parent pair. Fresh native deserialization and further reloads preserve those
pairs. All four Close checks per runtime release tracked owners, and source
hashes remain unchanged. 

This verifies compatible saved appearance and selected conception, not birth,
natural emergence of odd eyes, or inheritance of iris fill, paint or textures.
Original `.pet`, `.dog` and `.cat` layouts remain unchanged. The original game
can retain the saved appearance but still breeds using its own single-color
logic; this correction applies when offspring are generated in Reframed.

## Manually edited odd eyes do not become a separate inherited trait

*Verified original limitation; corrected appearance inheritance in Reframed.* The original standard
cat/dog inheritance path has one iris-outline color trait (appearance chromosome
index 12), not separate left-eye and right-eye genes. `476627..47662d` reads the
outline color at the first iris index (`LnZ +8a8`, color array `+e7d4`).
`XSex +84`, bound to `488d20`, then writes its single color argument to both
iris indices (`+8a8` and `+8ac`). Reframed retains the original scalar stores
before applying its appearance correction.
An asymmetric parent's right-eye outline is therefore absent from this genetic
mapping and the normal offspring eye-color publication makes both outlines equal.

A second distinction matters for manual edits: `.pet` appearance and genome are
separate saved data. Mating (`native-pet-mating.js`) reads the stored parental
genomes at `PetzInfo +5bb88`; it does not rebuild cat/dog genes from the currently
edited adult or juvenile LnZ. Initial body-gene creation maps the one iris color
into both homologs. Those homologs are alternative inherited alleles, not slots
that can be repurposed as left and right eyes.

The visible channels must also be distinguished:

- Iris **outline** is the color controlled by this original genetic trait.
- Iris **fill** is a separate per-ball color. The renderer reads `+d7d4` and
  `+e7d4` separately; materialized saving writes the effective `+dfd4` fill and
  the `+e7d4` outline in the existing `[Ballz Info]` columns.
- Paint, textures and added geometry can alter visible eyes independently.
  The outline-color finding does not establish inheritance of those edits.

The existing file format already preserves separate per-eye fill and outline
values in adult and juvenile LnZ text. Three component tests in
[`native-eye-color-inheritance.test.mjs`](../../../../../tests/petz/native-eye-color-inheritance.test.mjs)
compose the real phenotype mapping, selection and two-eye setter for both LnZ
species values, and round-trip distinct fill/outline values through the native
materialized writer, framed input reader and Ballz Info parser. One original-EXE
instruction test in
[`test_native_eye_color_inheritance.py`](../../../../../tests/petz/test_native_eye_color_inheritance.py)
pins the single-iris read and both same-argument stores. All four pass;
these are component/source checks, not a browser breeding acceptance.
Reframed preserves the selected parent's asymmetric iris-outline pair together
in ordinary adult/juvenile offspring appearance, using the existing native
parent choice and original random draws. Symmetric phases retain the original
mutation behavior. Both browser runtimes pass selected four-offspring conception,
fresh native readback and save/reload with exact complete parental pairs.
There is no independent right-eye gene, file extension or automatic fill,
paint/texture inheritance. The original executable still has its single-color
breeding behavior.
