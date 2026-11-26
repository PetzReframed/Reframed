# Butterflies teach pets about themselves

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A new butterfly in the original makes each pet learn about the pet itself instead of the butterfly, so butterflies never become familiar. This page gives the evidence in the original program; what the port does about it is not recorded yet.

*Verified for the bytes.* A new butterfly (`Flowers.toy` `10001530`) loops
over every pet to make each one learn about it and reinforce the
association, but the loop reuses the pet as the token's target. Each pet
therefore learns about itself, and the reinforcement then drops that target
because it is the pet's own (`530560`): butterflies never become familiar.
