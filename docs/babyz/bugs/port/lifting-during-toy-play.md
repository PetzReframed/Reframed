# Lifting a baby during play could skip the correct pose

Picking up a baby in the middle of playing with a toy, putting it down or building a tower could start the ordinary sitting lift. The baby's limbs could jump to a different position.

The [animation preparer](../../../../tools/babyz/entry_animation.py) chooses the lift from the pose shared by these activities. Script states 9, 11, 12 and 14 use action 54. States 7, 31 and 59 use action 18. A second pickup during a lift still [depends on how far it got](interrupted-lift.md).

The [generated tests](../../../../tests/babyz/test_goal_planner.py) check the choices without game files. The [rebuilt room checks](../../../../tests/babyz/test_installed_crawl.py) cover holding and dropping a toy and building with blocks. The [original comparison](../../../../tests/babyz/check_original_pickups.py) checks the full house where both ends of a movement require the same lift. It leaves transitions between different lifts out of that comparison.
