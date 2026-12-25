# Two first returns could lose a naming prompt

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

In a playpen with several creatures out, two eggs can return before the page reads the next shell command. Each return consumes the egg's first-visit flag. The shell holds only one naming command, so the second return could replace the first tray and slot. That egg then missed its chance to be named on return.

The page keeps pending tray and slot identities across the update and presents the naming prompts in return order. The component regression sends three eligible returns through the shared shell and dismisses the dialogs in order. It checks a demo hatch posted before and between returns, so its notice also reaches the page. The single-creature control checks the original shell behavior. The tests direct the timing of these events. The frequency of simultaneous returns in ordinary play is unknown.
