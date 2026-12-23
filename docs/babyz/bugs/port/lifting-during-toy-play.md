# Lifting a baby during play could skip the correct pose

Picking up a baby in the middle of playing with a toy, putting it down or building a tower could start the ordinary sitting lift. The baby's limbs could jump to a different position.

The [animation preparer](../../../../tools/babyz/entry_animation.py) chooses the lift from the pose shared by these activities. Script states 9, 11, 12 and 14 use action 54. States 7, 31 and 59 use action 18. When a baby changes position, the [frame writer](../../../../tools/babyz/pose_preview.py) switches from the starting lift to the destination lift halfway through the movement. This follows the same rule as a [second pickup during a lift](interrupted-lift.md).

The [generated tests](../../../../tests/babyz/test_goal_planner.py) check the choices without game files. The [rebuilt room checks](../../../../tests/babyz/test_installed_crawl.py) cover holding and dropping a toy and building with blocks. The [original comparison](../../../../tests/babyz/check_original_pickups.py) checks both ends of every stock house group and interrupts movements with different lifts after each frame. The [crib checks](../../../../tests/babyz/test_installed_crib.py) include lying down and waking on the back and tummy.
