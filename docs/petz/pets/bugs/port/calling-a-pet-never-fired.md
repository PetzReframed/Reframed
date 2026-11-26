# Calling a pet never fired

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

A double-click call never reached the pet, because the port's Shell projection lacked the double-click byte and treated the click countdown as a pointer. This page gives the failure and its cause.

- The Shell projection lacked the `+2ee` double-click byte and treated the
  `+514` click countdown as a pointer, so the call never fired.
