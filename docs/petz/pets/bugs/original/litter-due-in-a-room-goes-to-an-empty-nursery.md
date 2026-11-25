# A litter that becomes due in the room goes to an empty Nursery

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

When a pregnancy becomes due while the mother is out in a room, the original goes to an empty Nursery and puts the mother away, still pregnant. This page gives the evidence in the original program, the port's correction and the checks that verify it.

When a pregnancy becomes due while the mother is already out in a room, the
original game goes to the Nursery with no pets in it and puts the mother away,
still pregnant. Other pets being out makes no difference. A mother taken out of
the Case gives birth normally, which is the usual way a litter falls due
(between sessions). It shows with the Cheat Options' Finish current
pregnancy. The port fixes it.

- **The due check returns first:** the lifecycle step `4d1270` runs at the start
  of every `PetSprite::RunUpdate` (`4d2d90`). When `IsOffspringDue` (`57eb30`)
  is true and the Nursery is not the current area, it clears shell `+19`, asks
  for the Nursery (`4ceb10` sets Oberon's pending area `+20`), sets `+4bd0 = 1`
  and returns (`4d12e6..4d1333`). The delivery (`4d1390`) waits for the mother's
  next call (`4d1297`).
- **The scene change comes before that call:** `PetModule::DoDrawFrame`
  (`4f3550`) runs `Oberon::RunTransitions` (`4cd940`, call at `4f35a5`) before
  any update of the next frame. The room's exit (Area save `4af5f0`) collects
  the pets, and the Nursery's restore (`Nursery.env` `100023c0`) keeps only a
  pet with a child (`+5bc10`) or a dependent (`+5bbb2`). Every other pet gets
  `+6c(1)` and is put away (`10002405..10002419`). The mother has `+4bd0 = 1`
  but no children yet.
- **Why a mother taken out of the Case is not hit:** a pet taken out of the
  Case walks in through the room's door. Her first update moves her into the
  `Sprite_Door` host (`5bace4`). `Host::RunUpdate` (`4c0c20`) reloads its child
  array on every step, so it updates her a second time in the same frame. That
  call delivers the litter before the scene change.

[The Nursery restore](../../../../../web/petz/native-nursery-pet-transfer.js)
now also keeps a pet whose `+4bd0` is 1, so the mother moves into the Nursery
and gets `+91c` like any kept pet. Her first Nursery update then delivers the
litter through the unchanged `4d1390`. The newborns walk into the Nursery
through its door, as admitted pets do. The father is put away as before. A
mother taken out of the Case is unchanged, because she already has her children
when the restore runs. Saved files are unchanged: `+4bd0` is runtime-only. A
mother who was put away by the bug in an earlier session still holds the due
litter and gives birth the next time she is taken out in a room.

`tests/petz/native-pet-room-due-birth-original.test.mjs` runs the pinned test cats
(a female cat mother and a male cat father) with the generated pregnancy. In
the first case both stay out in the Family Room for 40 updates before the
litter falls due. The mother enters the Nursery and delivers 3 kittens on her
first Nursery update, and they come out into the Nursery. With the original
condition, the mother is put away and the Nursery is empty. The second case is
a due mother just taken out of the Case: she still delivers in the room before
the Nursery entry. `tests/petz/native-nursery-pet-transfer.test.mjs` pins the
restore's choice for phases 1, 0 and −1. The Cheat Options browser check
(`tests/petz/check_browser_cheat_options.py --part pair`) makes the litter due with
Finish current pregnancy while both cats are out, resumes play, and waits for
the birth in the Nursery in both runtimes.
