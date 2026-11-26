# A fighting pet disappeared

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Peers](../../peers.md)

During a fight or a wrestling bout, one pet could disappear from the room. The initiating pet moved its partner
into its own Host, where the partner draws through the initiator's Ballz retained sprite row. The port had skipped
the arguments that fill that row and align the two pets at their attachment balls. The free-standing name tag could
still show the partner's last position.

In the original, the ball lookup at virtual slot `+e8` (`57d6d0`) consumes one argument. The zero pushed below
each ball index belongs to the seven-argument AttachSprite at `+394` (`4b6c90`). The port sent the zeros to the
ball lookup, so AttachSprite received the wrong argument positions and incomplete movement and drawing settings.
The corrected calls pass both ball indices, the two reserved zeros and the original attachment settings. This
applies to wrestling State 73 (`58205d`), the switch and nip transitions (`582935`, `52f479`), and cat-fight
State 82 and the State 83 reversal (`4f985e`, `4fa257`). State 83's loose object pickup (`4fa155`) restores
its missing zero in the same way.

The state regressions check both virtual calls at the attachment sites. The
[wrestling scenario](../../../../../tests/petz/native-plan-peer-combat-original.test.mjs) and
[cat-fight scenario](../../../../../tests/petz/native-plan-cat-fight-original.test.mjs) check the actual Host
membership, reciprocal alignment references and retained draw row.
