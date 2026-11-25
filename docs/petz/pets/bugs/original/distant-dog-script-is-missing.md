# The distant dog script is missing

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The original's goal for distant barking in the Back Yard loads a downloaded dog script that no installed file contains, so the goal ends without a plan and dogs never react to the distant dogs. This page gives the evidence in the original program; what the port does about it is not recorded yet.

*Verified for the shipped files.* In the Back Yard, distant barking pushes
event 13 to every pet, and a dog with high Confidence takes
`GoalDistantDogBarking`. Its Execute asks the scene to load the downloaded
script `\ptzfiles\dog\_dog_backyard\_dog_backyard.scp`, which is in no
installed or installer file (see
[behavior-traits](../../behavior-traits.md#missing-source-data-verified-scope-and-limits)).
The load fails, so the goal ends without a plan: dogs never react to the
distant dogs.
