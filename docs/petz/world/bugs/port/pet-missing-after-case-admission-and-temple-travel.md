# Pet missing after Case admission and Temple travel

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A browser check of the obstacle course stopped with no pet: its Case admission had taken a pet still waiting behind the closed Case Door as admitted, and travel to the Asian Temple put that pet back into the Case. This page gives the cause, the fix and the checks, with what they have not covered yet.

A check of the obstacle course stopped before the course began: its Case admission had found one writable male cat
in a Case slot, but after travel to the Asian Temple no actor had that pet's ID and both Case slots read "Pick a
Pet". No script error was reported and Close left no native owner.

The state is reproduced on demand. On some starts the game
brings a saved pet to the Case Door on its own; that pet holds a slot while it
waits behind the closed Door and is greyed in Pick A Pet. The checks' shared
admission helper took such a pet as admitted. Travel while it waits puts it
back into the Case, and left alone it gives up and goes back by itself. In both
cases no actor is left, both slots read "Pick a Pet" and the pet is still in
the roster with its file: no pet is lost, and Pick A Pet offers it again. A pet
that gives up is saved again on its way back into the Case (its destructor's
`57f770`, [traced](../../../testing/adoption-and-pet-files.md#reload-comparison-of-the-main-page-persistence-check)),
so its file then holds its state at that update; whether travel saves it the
same way was not checked. The mechanism and the observations are in
[Scene travel](../../scene-travel.md#scene-travel-go-to-1); the checks' admission helper now waits for the pet
to come out, or admits it through the menu once it has gone back
([Held Hoop attempts](../../../testing/mini-games-and-hosts.md#the-obstacle-course)). That the stopped check failed
in this way is inferred from its record: it failed at update 102, before the admission path was logged.

A pet admitted through the Case's own menu is at the Door for its first updates
as well (state 14, hosted by the Case, at update 84 in a probe),
and a check that travels at once can lose it the same way: the mini-game checks
did on the main thread (no pet after the Go To, updates 99 to 102) until they
followed the pet out of the Door first (`admit_native_case_pet_out`).

The opt-in check `python -m tests.petz.check_browser_native_goto --case-door-travel --runtime main` (or `worker`)
selects the Asian Temple while the Case Door is closed, observes the saved bytes of the pet that goes back, and
compares the digest after a page reload. Fixture tests cover what a pass requires. The check has not yet been run
against the built game.

On departure, `4af3c0` visits pets in enabled child Hosts and dispatches pet reset before the Area snapshots its pet list. A component test checks that order for the same actor and covers the marked-pet and disabled-Host exclusions. A reference in a Case slot alone does not establish that the actor belongs to the active Host.

A component test follows an inactive pet already in the saved room reference list through MovePetz (`4af810`), retirement and destruction. For the writable pet it observes synchronization followed by the live-save call (`57f770`) with that pet’s own registry descriptor. The read-only flag suppresses both steps. The PetzInfo suppression flag permits synchronization and suppresses the write. The test substitutes the final persistence operation; a durable reload after travel and a comparison with the original program remain pending.

Still open: the original program has not been observed travelling with a pet
waiting at the Door, so that it also returns the pet to the Case rests on the
port's ported scene-change routines, not on a comparison.
