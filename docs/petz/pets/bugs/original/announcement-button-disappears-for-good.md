# The announcement button disappears for good

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

After a mating, the original Hart sets a counter that nothing ever decrements and draws its announcement button only while that counter is 0, so the button stays hidden for the rest of the session. This page gives the evidence in the original program; what the port does about it is not recorded yet.

*Verified.* After a mating, the Hart announcement sets its counter `+3c7c` to 100.
The Hart draws its button frame only while that counter is 0, and nothing ever
decrements it. Once an announcement has shown, the button stays hidden for the
rest of the session.
