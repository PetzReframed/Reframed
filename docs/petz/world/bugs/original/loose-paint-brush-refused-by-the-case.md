# A loose Paint Brush is refused by the Toy Case

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Case refuses a loose Paint Brush, because the load flags of its module lack the bit that the Case's last admission test requires, although the Brush is caseable. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original Brush constructor sets its caseable byte (`+365d`, `49d45a`),
and `GetCaseable` (`4205b0`) returns that byte. Its paired Paint Can module
resource nevertheless gives selector 1 LoadInfo flags 1. The Case Host's
final admission test (`4e2569..4e2575`) requires bit 2 and rejects the Brush,
even though the earlier caseability test accepts it.

The correction lets a canonical loose Paint Brush directly owned by the
current Area enter the Case through ordinary removal. Brushes inside a Can,
Basket or pet Host keep their ownership. The original descriptor flags stay
unchanged and no separate Brush catalog row is added. An existing Can stays
empty after its Brush is removed; a fresh Can supplies its ordinary Brush.

The component and original-source checks are described under
[loose Paint Brush Case return](../../../testing/toys.md#loose-paint-brush-case-return).
