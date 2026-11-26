# Pick A Pet pauses the breed folders

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The original Pick A Pet pauses the Dogz and Catz folder watchers and resumes them when a breed is chosen; no resume was found on the path that closes the menu without a choice. This page gives the evidence in the original program; what the port does about it is not recorded yet.

*Verified for the pause; the cancel case is inferred.* Pick A Pet (`4dddc0`)
pauses the Dogz and Catz folder watchers. Choosing a breed (`4ddfe0`) resumes
them. No resume was found on the path that closes the menu without a choice.
