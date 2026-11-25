# Research notes from anatomy and behavior workbooks

[Documentation](../README.md) | [Research](README.md)

These authored notes retain the useful research conclusions from two community
workbooks reviewed from local exports. They do not reproduce
the workbooks, and the project does not depend on their XLSX files, generated
cell tables or embedded images. Workbook authorship and game-version claims
beyond individual tab labels were not established.

## Anatomy and appearance workbook

The [anatomy source](https://docs.google.com/spreadsheets/d/11d4Pkf545G-Y14CBjTlN9twjrN58ojz-TzIgS1LDRpw/edit)
contained six tabs: two cat added-ball examples, cat and dog base-ball anatomy,
a dog added-ball example, and paintball examples. The important distinction is
between a stable base-ball slot, a breed-specific added-ball list, and an
engine key-ball selector. These are not interchangeable identifiers.

Both species' examples retain 67 base slots, including utility entries. A
visible-body diagram cannot justify dropping omitted slots or renumbering the
remaining balls. Left/right labels describe the animal's sides. Native master
resources, breed LNZ and the current animation determine usable geometry;
spreadsheet colors, fuzz, sizes and texture choices describe examples.

The two cat added-ball tabs are especially useful as a counterexample to fixed
added-ball IDs: their nose and ear entries appear in different orders. In the
PB example, ear additions 80..91 attach to base balls 8..11, consistent with
the recovered Tabby topology. The mixed example places ear entries earlier.
Resolve each breed's Add Ball list and parent relationships before using an
anatomical label. The dog example calls added ball 77 a tongue attached to 63;
the installed Great Dane instead uses 77 for an ear attached to 6, and 88 for
the tongue attached to 63. See [native anatomical cross-checks](visual-notes.md).

Cell comments distinguish pupil color from iris color on the eye-related rows:
the generic fill/outline headings alone are insufficient to interpret those
rows. Dog nose comments associate outline -1 with alternate nose colors and
-3 with black noses with shine. These are leads for the native specialized drawing paths, not
universal color or outline rules. In particular, a named anatomical jaw/chin
does not replace CATMASTER's native -1 key-ball sentinel.

Paintball examples describe marks attached to existing balls, with placement
vectors, size, color, outline, fuzz, texture and anchor fields. Preserve the
separation between a surface mark and an added geometry ball. The examples do
not establish projection, orientation, clipping or shade semantics; use the
recovered parser and [rendering evidence](../petz/engine/rendering.md) for those operations.

## Behavior, properties and state-machine workbook

The [behavior source](https://docs.google.com/spreadsheets/d/1iAxztX3E9gn8TRoZ3bwG6EBdSIAuu84F8wT8GxZcle4/edit)
contained plan notes, toy adjective values, trait names, emotion notes and
separate Petz 2/3/4/5 state-machine tabs. Its strongest use is finding native
names and candidate consumers, followed by checking the owning binary revision.

### Verified trait names and read semantics

All 22 trait labels were independently found in the supplied executable. Their
order matches the pointer table at virtual address `0x63a7b8`, file offset
`0x23a7b8`. The complete ordered list and source addresses are retained in
[behavior traits](../petz/pets/behavior-traits.md#name-table-order), together with the native
DataValue storage, temporary-modifier updates and GetTraitValue2 read path.
These runtime traits are distinct from the nine saved brain channels.

The community notes suggest links between confidence and shivering, acrobaticness
and gait, finickiness and walking style, and kindness/messiness extremes and
sickness-like behavior. They also propose species differences in Dogginess and
fixed or randomized values for reproductive traits. Keep these as questions
for tracing writers and consumers, not thresholds, inheritance rules or save
editing advice. Matching a name and index does not validate a causal claim.

### Toy properties

The toy table covers identity/category, color/flavor, physical properties,
food or medicine effects, interaction affordances and sound/movement qualities.
For reconstruction, the useful model is a set of typed properties read by
consumers, not a single toy preference score. Constructor defaults, randomized
values and later state changes must be distinguished.

A concrete native check already exists for Auto-Rolling Ball: initialization
writes adjective/value pairs **2/1**, **6/3** and **7/9**, matching the table's
Toyz, Color and Flavor entries. This verifies those writes only. Subsequent
random initialization means they are not a complete object recipe. See the
[native sprite research](../petz/world/sprites.md) for constructor ownership, imported setter
resolution and the separate `Sprite_Ball_A1` class versus `Ball_A1` resource key.

Several table entries are unresolved or ambiguous. Two columns both name
`Sprite_Stol_S1`; they must not be merged into one property set. Short `sub_...`
labels lack an owning module, so their numeric suffixes cannot identify a
function globally. A space in the recorded Christmas-tree class name is not
evidence for a new native alias. Preserve native module, class and resource
identity when investigating these leads.

### States, goals, plans and emotions

The version tabs place separate lists side by side; a shared row does not mean
a goal invokes the plan on that row. The Petz 3 tab contains state names where
other versions' state columns are mostly empty. An empty column therefore does
not establish an absent engine feature. Petz 2 numbering is annotated as possibly
starting at one; later lists start at zero. Names and order also change between
versions. Never fill Petz 5 gaps from another version without native evidence.

Monitor annotations distinguish an active plan's identity and step from a goal
list's ordinal, priority, goal identity, interest and interactor. Retain those
conceptual distinctions when reading diagnostics; the worksheet examples do
not establish a runtime structure layout or selection algorithm. Likewise,
plan CASES counts and an author's missing-code note do not prove handler
coverage or that a plan can safely be omitted.

The emotion notes repeat Happy at different numbered entries and leave most
proposed timer/cause/source columns empty. They are insufficient to define a
complete enum, timer model or emotion state machine. Use native registration,
constructors and consumers to distinguish labels from stored state.

## Applying these leads

For a new claim, record the source module/version, native address or resource,
actual caller and a focused test. Keep anatomy numbering, property defaults,
trait read semantics and behavior selection as separate findings. The retained
native evidence in [behavior traits](../petz/pets/behavior-traits.md),
[sprite research](../petz/world/sprites.md), [rendering](../petz/engine/rendering.md) and
[script runtime](../petz/engine/script-runtime.md) takes precedence over community examples.
