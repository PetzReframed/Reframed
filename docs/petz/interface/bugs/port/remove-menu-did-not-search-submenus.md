# RemoveMenu by command did not search submenus

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

The port's application UI resources removed a menu row by command only from the top level, where Windows also searches the submenus, so the Editor's popup kept rows the original removes. This page gives the failure and its cause.

Port bug, fixed: the application UI
resources' RemoveMenu by command did not search submenus.
