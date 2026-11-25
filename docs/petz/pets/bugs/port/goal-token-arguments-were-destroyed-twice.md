# A fault inside GoalToken destroyed its argument references twice

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

After a native fault inside GoalToken (`51a460`), the catnipped and discipline callers destroyed its argument references, which GoalToken already owned, a second time. A static sweep and the scene soak found it; this page gives the ownership rule the port now follows.

- GoalToken `51a460` (RET 0x34) owns its argument references once entered, so
  the catnipped and discipline callers no longer destroy them again on a
  native fault inside it.
