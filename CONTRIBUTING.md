# Contributing to Reframed

## Report a bug

[Search existing issues](https://github.com/PetzReframed/Reframed/issues) first. If the same problem is already there, add any new steps or details that help reproduce it.

[Open a bug report](https://github.com/PetzReframed/Reframed/issues/new?template=bug_report.yml) for a new problem. Include the game, platform and what you did just before it happened. For Petz, the room, Petz 4 or Petz 5 room set, and any custom files in use can make the difference.

Petz and Oddballz also have **Help → Report a Bug** when reporting is enabled. You can review the report and choose what to include before sending it. This sends a report to the game server. It does not open a GitHub issue.

GitHub issues are public. Keep saves, backups, raw logs and private messages out of them. For a security concern, [report it privately](SECURITY.md).

## Suggest a change

Check the [roadmap](https://github.com/orgs/PetzReframed/projects/1) and [suggest a feature](https://github.com/PetzReframed/Reframed/issues/new?template=feature_request.yml). Describe what you want to do in the game and where the current behavior gets in the way.

## Send a pull request

1. Read the [project guidelines](AGENTS.md) and [run a local copy](README.md#run-a-local-copy). Start a branch from `main`. The [architecture guide](docs/project/architecture.md) explains which parts the games share.
2. For a bug, write a small test that reproduces it. Use generated pets for tests. Keep players’ files, local installation paths and private reports out of the repository.
3. Make the change and run the relevant [focused tests](docs/testing/README.md). Leave full builds and browser gameplay checks to CI or an approved test machine.
4. Update the relevant [documentation](docs/README.md). For a player-visible Petz change, open the pull request (draft or ready) to get its number, add `web/content/changelog/YYYY-MM-DD-pr-<number>.json` and run `python -m tools.shared.check_changelog`.
5. Open the pull request against `main`. Link the issue, explain how to try the change and say what you tested. For a visual change, include a screenshot of the result in the game and check the affected display sizes and lighting states.
