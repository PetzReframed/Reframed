#!/usr/bin/env bash
# Publish the built wiki pages to the wiki of this repository (docs/setup/wiki.md).
#
#   publish.sh <folder of built pages> <docs commit>
#
# The token reaches Git only as a per-command HTTP header: never in a URL, in .git/config or in any output.
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "usage: publish.sh <folder of built pages> <docs commit>" >&2
  exit 2
fi
pages=$1
short=${2:0:7}
repository=${GITHUB_REPOSITORY:?Missing repository}
: "${GITHUB_TOKEN:?Missing workflow token}"

if [[ ! -f "$pages/Home.md" ]]; then
  echo "::error::$pages holds no built wiki (Home.md is missing); nothing was published."
  exit 1
fi

credentials=$(printf 'x-access-token:%s' "$GITHUB_TOKEN" | base64 | tr -d '\n')
if [[ "${GITHUB_ACTIONS:-}" == true ]]; then
  echo "::add-mask::$credentials"
fi
header="http.https://github.com/.extraheader=AUTHORIZATION: basic $credentials"
export GIT_TERMINAL_PROMPT=0

wiki=$(mktemp -d)
trap 'rm -rf "$wiki"' EXIT
if ! git -c "$header" clone --quiet --depth 1 "https://github.com/$repository.wiki.git" "$wiki"; then
  echo "::error::Could not clone the wiki of $repository. The wiki needs its first page, and the workflow token must be able to push to $repository."
  exit 1
fi
branch=$(git -C "$wiki" symbolic-ref --short HEAD)

find "$wiki" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -R "$pages/." "$wiki/"
git -C "$wiki" add --all
if git -C "$wiki" diff --cached --quiet; then
  echo "::notice::The wiki of $repository already matches docs commit $short; nothing to publish."
  exit 0
fi
git -C "$wiki" -c user.name='github-actions[bot]' \
  -c user.email='41898283+github-actions[bot]@users.noreply.github.com' \
  commit --quiet -m "Publish docs $short"
git -C "$wiki" -c "$header" push --quiet origin "HEAD:refs/heads/$branch"
echo "Published docs $short to the wiki of $repository ($branch)."
