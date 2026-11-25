# Every breed used the base eye-target body

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The port's state-virtual router applied the base EyesNormal body to every pet, although 29 breed modules override it, so their eye targets and the random draws of the random breeds were wrong. This page gives the failure, its cause and the fix.

- The shared state-virtual router (`native-pet-state-virtuals.js`) applied the
  base EyesNormal body (`4b74d0`) to Pet `+3b8` for every pet. Only Pet, Cat,
  Dog and three breeds (Siamese, Chihuahua, Scottie) use `4b74d0`; the other 29
  breed modules override `+3b8`. The router hands breed tables to the
  [verified breed implementations](../../../../../web/petz/native-breed-friendly-expression.js),
  as the on-ledge state and vocalization selection already did. This fixes the
  eye targets, and the four `rand` draws of the random breeds (Calico, Mutt),
  for the goal dispatch, the basket and state-67 states, the lonely,
  fierce-infant and open-fullscreen-area plans, and petting.
