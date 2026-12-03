# Pets could appear between parts of the Wild West pump

In the Petz 4 room, a walking pet could show through the pump shaft while the lower shaft and trough covered part of the same pet. The room draws the body, handle, trough and water separately. The handle kept its own depth offset, and the trough and water sorted at their individual heights.

All four sprites now sort at the base of the pump. Each animated part updates its depth when its frame bounds change. The building ledges in this room use ordinary depth ordering. The rule that puts a pet standing on the Petz 5 pump in front applies only in that room set.
