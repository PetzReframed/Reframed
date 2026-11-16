"""Announce the released changelog versions on Discord, as embed cards, after the image that shows them is published.

The announce-changelog job of .github/workflows/game-build.yml runs it after the publish job of a push to main, in a
checkout where tools/release_changelog.py released the pending lines as the image's build does:
  plan --out FILE  chooses the versions to post and writes their webhook messages to FILE; the step output post=true
                   lets the post step run (post=false: this run's own release is not on main, so a later run posts);
  post FILE        sends the messages to the webhook in CHANGELOG_DISCORD_WEBHOOK, or says why it sends none (nothing
                   new, or no webhook set: then it skips, and the versions count as announced);
  plan --dry-run   (the manual workflow changelog-discord.yml) prints the messages and checks that the webhook answers;
                   it never posts.
The versions to post are those the image shows (web/content/changelog.json of the checkout) that are newer than every
version the image of the last run that posted showed: the newest run of game-build.yml on main in which the post step
succeeded, in any attempt (Actions API), its versions read from its commit's files. With no such run among the newest
RUNS, only the versions this run releases itself are new. They are posted only when main holds each of them exactly as
the image shows it (the run's own release commit landed), oldest first. Standard library only.
"""
from __future__ import annotations
import argparse
import json
import os
from pathlib import Path
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from tools import release_changelog  # noqa: E402

# The workflow, job and step whose success marks a run's versions as announced (game-build.yml); the branch it posts for.
WORKFLOW, JOB, STEP, BRANCH = 'game-build.yml', 'announce-changelog', 'Post the new versions to Discord', 'main'
RUNS = 100  # the newest runs searched for the last one that posted
# Each change line's mark, as on the Welcome page (INTRO_CHANGE_MARKS of web/browser-intro-pages.js).
MARKS = {'add': '\U0001F195', 'fix': '\U0001F41B', 'tweak': '⚒️', 'remove': '❌'}
TITLE = 'Petz 5 Reframed {}'
# Discord's limits: an embed's description, the text of a message's embeds together, a message's embeds. Counted in
# UTF-16 units, which is never less than Discord's count.
DESCRIPTION, TOTAL, EMBEDS = 4096, 6000, 10
TRIES, LONGEST_WAIT = 5, 30.0  # a message refused with 429 is sent again after its retry_after, at most this often and long
AGENT = 'Petz5Reframed-changelog/1 (Python urllib)'
WEBHOOK = re.compile(r'https://(?:(?:canary|ptb)\.)?discord(?:app)?\.com/api/(?:v\d+/)?webhooks/\d+/[A-Za-z0-9_-]+')
NO_WEBHOOK = 'CHANGELOG_DISCORD_WEBHOOK is not set'


class PublishError(Exception):
    pass


def size(text):
    return len(text.encode('utf-16-le')) // 2


def number(version):
    return tuple(map(int, version.split('.')))


def version_embeds(entry, link=None):
    """One version as embeds: the first has the title (a link to the game when there is one), the summary and as many
    change lines as fit, each after its type's mark; the next ones, without a title, carry the rest."""
    blocks = [entry['summary'], *(f'{MARKS[line["type"]]} {line["message"]}' for line in entry['changes'])]
    descriptions, text = [], ''
    for i, block in enumerate(blocks):
        joined = text + ('\n\n' if i == 1 else '\n') + block if text else block
        if text and size(joined) > DESCRIPTION:
            descriptions.append(text)
            joined = block
        text = joined
    descriptions.append(text)
    first = {'title': TITLE.format(entry['version']), **({'url': link} if link else {})}
    return [{**(first if i == 0 else {}), **({'description': text} if text else {})} for i, text in enumerate(descriptions)]


def build_messages(entries, link=None):
    """The webhook messages for versions, oldest first: their embeds in order, at most EMBEDS to a message and TOTAL
    units of title and description in all; mentions off."""
    groups, embeds, total = [], [], 0
    for entry in entries:
        for embed in version_embeds(entry, link):
            units = size(embed.get('title', '')) + size(embed.get('description', ''))
            if embeds and (len(embeds) == EMBEDS or total + units > TOTAL):
                groups.append(embeds)
                embeds, total = [], 0
            embeds.append(embed)
            total += units
    if embeds:
        groups.append(embeds)
    return [{'embeds': group, 'allowed_mentions': {'parse': []}} for group in groups]


def choose(shown, newest_posted, on_main):
    """The versions to post, oldest first (those the image shows above newest_posted), and the ones among them that
    main does not hold exactly as the image shows them."""
    new = [entry for entry in reversed(shown) if newest_posted is None or number(entry['version']) > number(newest_posted)]
    return new, [entry['version'] for entry in new if entry not in on_main]


def http(method, url, headers, body=None):
    """(status, headers, body) of one request; an HTTP error status is an answer, not an exception."""
    request = urllib.request.Request(url, data=body, method=method, headers={'User-Agent': AGENT, **headers})
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.status, response.headers, response.read()
    except urllib.error.HTTPError as error:
        return error.code, error.headers, error.read()


def said(body):
    """The service's own error text, short (Discord's message, code and field errors; GitHub's message)."""
    try:
        data = json.loads(body)
        text = ' '.join(str(part) for part in (data.get('message'), data.get('code'), data.get('errors')) if part is not None)
    except (ValueError, AttributeError):
        text = body.decode('utf-8', 'replace') if isinstance(body, bytes) else str(body)
    return ' '.join(text.split())[:500] or 'no explanation'


def webhook_address(value):
    """The webhook's address, checked; the messages never repeat it."""
    value = (value or '').strip()
    if not value:
        raise PublishError(NO_WEBHOOK + '.')
    if not WEBHOOK.fullmatch(value):
        if re.search(r'/(github|slack)/?$', value):
            raise PublishError('CHANGELOG_DISCORD_WEBHOOK is a webhook address in its GitHub or Slack form (it ends in '
                               '/github or /slack): make a new webhook for the changelog and use its address as Copy '
                               'Webhook URL gives it.')
        raise PublishError('CHANGELOG_DISCORD_WEBHOOK is not a Discord webhook address '
                           '(https://discord.com/api/webhooks/<id>/<token>, as Copy Webhook URL gives it).')
    return value


def game_link(value):
    value = (value or '').strip()
    if not value:
        return None
    parts = urllib.parse.urlsplit(value)
    if parts.scheme not in ('http', 'https') or not parts.netloc or re.search(r'\s', value) or len(value) > 2000:
        raise PublishError("GAME_PUBLIC_URL must be the game's whole http(s) address, such as https://example.org/.")
    return value


def retry_after(headers, body):
    try:
        seconds = float(json.loads(body)['retry_after'])
    except (ValueError, KeyError, TypeError):
        try:
            seconds = float(headers.get('Retry-After') or 1)
        except (ValueError, TypeError, AttributeError):
            seconds = 1.0
    return min(max(seconds, 0.0), LONGEST_WAIT)


def answer(request, method, url, headers, body=None):
    """A request to the webhook; a network failure is reported by its kind only, never with the address."""
    try:
        return request(method, url, headers, body)
    except OSError as error:  # urllib's URLError and timeouts
        raise PublishError(f'Discord could not be reached ({type(error).__name__}).') from None


def send(url, messages, request=http, sleep=time.sleep, say=print):
    """Posts each message once (?wait=true: Discord answers when the message exists); a 429 is tried again after its
    retry_after, at most TRIES times. A failure names the message and Discord's answer, never the address."""
    for n, message in enumerate(messages, 1):
        body = json.dumps(message, ensure_ascii=False).encode('utf-8')
        for attempt in range(1, TRIES + 1):
            status, headers, data = answer(request, 'POST', url + '?wait=true', {'Content-Type': 'application/json'}, body)
            if 200 <= status < 300:
                say(f'Posted message {n} of {len(messages)}.')
                break
            if status == 429 and attempt < TRIES:
                wait = retry_after(headers, data)
                say(f'Message {n}: Discord asks to wait {wait:g} s (429); sending it again.')
                sleep(wait)
                continue
            hint = (' The webhook was deleted or its address is wrong: make a new one and put its address in the '
                    'CHANGELOG_DISCORD_WEBHOOK secret.' if status in (401, 403, 404) else '')
            raise PublishError(f'message {n} of {len(messages)}: Discord answered {status}: {said(data)}.{hint}')


def check_webhook(url, request=http):
    """The webhook's name and channel (GET of its address answers them without posting); never its token."""
    status, _, body = answer(request, 'GET', url, {})
    if status != 200:
        raise PublishError(f'the webhook in CHANGELOG_DISCORD_WEBHOOK does not answer: Discord answered {status}: {said(body)}.')
    data = json.loads(body)
    return data.get('name'), data.get('channel_id')


def github(env, request=http):
    """GET of the repository's REST API with the job's token: parsed JSON, or a file's raw bytes."""
    token, repository = env.get('GITHUB_TOKEN'), env.get('GITHUB_REPOSITORY')
    base = env.get('GITHUB_API_URL') or 'https://api.github.com'

    def get(path, raw=False):
        if not token or not repository:
            raise PublishError('GITHUB_TOKEN and GITHUB_REPOSITORY are needed to read the earlier runs.')
        status, _, body = request('GET', f'{base}/repos/{repository}/{path}', {
            'Authorization': f'Bearer {token}', 'X-GitHub-Api-Version': '2022-11-28',
            'Accept': 'application/vnd.github.raw+json' if raw else 'application/vnd.github+json'})
        if status != 200:
            raise PublishError(f'GitHub answered {status} to {path.split("?")[0]}: {said(body)}.')
        return body if raw else json.loads(body)
    return get


def released_at(get, ref):
    """The released entries of web/content/changelog.json at a commit or branch."""
    return release_changelog.parse_changelog(json.loads(get(f'contents/web/content/changelog.json?ref={ref}', raw=True)), 'changelog.json')


def last_posted(get):
    """The newest run of WORKFLOW on BRANCH (a push) in which STEP of JOB succeeded, in any attempt, or None."""
    runs = get(f'actions/workflows/{WORKFLOW}/runs?branch={BRANCH}&event=push&per_page={RUNS}')['workflow_runs']
    for run in sorted(runs, key=lambda run: run['run_number'], reverse=True):
        for job in get(f'actions/runs/{run["id"]}/jobs?filter=all&per_page=100')['jobs']:
            if job['name'] == JOB and any(step['name'] == STEP and step['conclusion'] == 'success' for step in job.get('steps') or ()):
                return run
    return None


def newest_shown(get, sha):
    """The newest version the image of a commit shows: the one its pending lines release, else its newest entry."""
    entries = released_at(get, sha)
    waiting = release_changelog.parse_pending(json.loads(get(f'contents/changelog-pending.json?ref={sha}', raw=True)), 'changelog-pending.json')
    return release_changelog.pending_version(entries, waiting) or (entries[0]['version'] if entries else None)


def plan(changelog, env, get, say=print, request=http, dry_run=False):
    """The messages to post (a list, perhaps empty), or None when this run must not post (its release is not on main;
    a dry run never posts)."""
    webhook = (env.get('CHANGELOG_DISCORD_WEBHOOK') or '').strip()
    if not webhook and not dry_run:
        say(NO_WEBHOOK + ': nothing is posted, and the versions this image shows count as announced.')
        return []
    if webhook:
        webhook_address(webhook)
    link, shown = game_link(env.get('GAME_PUBLIC_URL')), release_changelog.read_changelog(changelog)
    run = last_posted(get)
    if run:
        newest = newest_shown(get, run['head_sha'])
        say(f'The last post was made by run {run["run_number"]} (commit {run["head_sha"][:12]}), whose image showed up to {newest}.')
    else:
        newest = next(iter(released_at(get, env.get('GITHUB_SHA') or BRANCH)), {}).get('version')
        say(f'No run among the newest {RUNS} posted: only what this run releases is new (after {newest}).')
    new, missing = choose(shown, newest, released_at(get, BRANCH))
    messages = build_messages(new, link)
    say(f'To post: {", ".join(entry["version"] for entry in new)} ({len(messages)} message(s)).' if new else 'Nothing new to post.')
    if missing:
        say(f'Not on {BRANCH} as this image shows it: {", ".join(missing)}. ' + (
            'Its lines are still pending on this commit: the push run that releases it posts it.' if dry_run else
            'A newer push came before this run released it, so the run that releases it on main posts it.'))
    if not dry_run:
        return None if missing else messages
    say('Dry run: nothing is posted. The messages:')
    say(json.dumps(messages, ensure_ascii=False, indent=1))
    if webhook:
        name, channel = check_webhook(webhook, request)
        say(f'The webhook answers: "{name}", channel {channel}.')
    else:
        say(NO_WEBHOOK + ': a push run would skip the post.')
    return None


def post(path, env, request=http, sleep=time.sleep, say=print):
    messages = json.loads(Path(path).read_text(encoding='utf-8'))
    webhook = (env.get('CHANGELOG_DISCORD_WEBHOOK') or '').strip()
    titles = [embed['title'] for message in messages for embed in message['embeds'] if 'title' in embed]
    if not webhook:
        say(f'{NO_WEBHOOK}: nothing is posted, and the versions this image shows count as announced.')
    elif not messages:
        say('Nothing new to post.')
    else:
        send(webhook_address(webhook), messages, request, sleep, say)
        summary = env.get('GITHUB_STEP_SUMMARY')
        if summary:
            with open(summary, 'a', encoding='utf-8') as out:
                out.write(f'Posted to Discord: {", ".join(titles)} ({len(messages)} message(s)).\n')


def main(argv=None, env=os.environ, request=http, sleep=time.sleep, say=print):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest='command', required=True)
    planning = commands.add_parser('plan', help='choose the versions to post')
    planning.add_argument('--changelog', type=Path, default=release_changelog.CHANGELOG, help='the changelog the image shows')
    planning.add_argument('--out', type=Path, help='where the messages go')
    planning.add_argument('--dry-run', action='store_true', help='print the messages and check the webhook; post nothing')
    commands.add_parser('post', help='send the messages').add_argument('file', type=Path)
    args = parser.parse_args(argv)
    if args.command == 'plan' and not args.dry_run and not args.out:
        parser.error('plan needs --out FILE (or --dry-run)')
    try:
        if args.command == 'post':
            post(args.file, env, request, sleep, say)
            return 0
        messages = plan(args.changelog, env, github(env, request), say, request, args.dry_run)
        if messages is not None:
            args.out.write_text(json.dumps(messages, ensure_ascii=False), encoding='utf-8')
        if env.get('GITHUB_OUTPUT'):
            with open(env['GITHUB_OUTPUT'], 'a', encoding='utf-8') as out:
                out.write(f'post={"true" if messages is not None else "false"}\n')
    except (PublishError, release_changelog.ChangelogError) as error:
        print(f'publish_changelog_discord: {error}', file=sys.stderr)
        return 1
    except OSError as error:  # GitHub out of reach, or a file; a webhook request reports its own failures (answer)
        print(f'publish_changelog_discord: {type(error).__name__}: {error}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.stdout.reconfigure(errors='backslashreplace')
    sys.exit(main())
