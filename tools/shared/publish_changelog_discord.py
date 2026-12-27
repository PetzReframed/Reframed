"""Post unannounced dated player changes after successful production publication.

Confirmed Discord message IDs and their exact entries are kept in cumulative
GitHub Actions receipt artifacts. Empty tracking means the entire history is unposted.
Each acknowledged message is saved before sending the next; retries resume from
those receipts. No game-branch files or changelog sources are rewritten.

Each game is announced by its own run of this tool (--game): its own dated files, its name in the cards' titles, its
page as their link, and its own receipt artifacts and receipt step, so one game's history never stands for the other's.
"""
from __future__ import annotations
import argparse
import io
import zipfile
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from server.shared import changelog

WORKFLOW = 'game-build.yml'
WORKFLOWS = (WORKFLOW, 'publish.yml')
TRUSTED_WORKFLOW_PATHS = frozenset('.github/workflows/' + name for name in WORKFLOWS)
RECEIPT_PREFIX = 'changelog-delivery-receipt-'
RECEIPT_FILE = 'changelog-delivery-receipt.json'
RECEIPT_STEP = 'Preserve confirmed delivery receipts'
MAX_RESPONSE = 4 * 1024 * 1024
MARKS = {'add': '\U0001F195', 'fix': '\U0001F41B', 'tweak': '⚒️', 'remove': '❌'}
TITLE = 'Petz Reframed {}'
DESCRIPTION, TOTAL, EMBEDS = 4096, 6000, 10
TRIES, LONGEST_WAIT = 5, 30.0
AGENT = 'PetzReframed-changelog/1 (Python urllib)'
WEBHOOK = re.compile(r'https://(?:(?:canary|ptb)\.)?discord(?:app)?\.com/api/(?:v\d+/)?webhooks/\d+/[A-Za-z0-9_-]+')
NO_WEBHOOK = 'CHANGELOG_DISCORD_WEBHOOK is not set'
# What differs by game. Petz 5's names are the ones its receipts have always had; page is the game's address below
# GAME_PUBLIC_URL (the site's address, Petz 5's page).
GAMES = {'petz': {'title': TITLE, 'prefix': RECEIPT_PREFIX, 'file': RECEIPT_FILE, 'step': RECEIPT_STEP, 'page': ''},
         'oddballz': {'title': 'Oddballz Reframed {}', 'prefix': 'oddballz-changelog-delivery-receipt-',
                      'file': 'oddballz-changelog-delivery-receipt.json',
                      'step': 'Preserve confirmed Oddballz delivery receipts', 'page': 'oddballz/'}}


class PublishError(Exception):
    pass


def size(text):
    return len(text.encode('utf-16-le')) // 2


def key(entry):
    # A display-name change in an archived entry does not make it a new announcement.
    message = entry['message'].replace('Petz 5 Reframed', 'Petz Reframed')
    if entry['date'] == '2026-10-19' and message == 'The project took the name Petz Reframed.':
        message = 'The project adopted the Reframed name.'
    return entry['date'], entry['type'], message


def date_cards(entry, link=None, title=TITLE):
    """Keep each card's exact entries beside its display text for per-message receipts."""
    cards, text, changes = [], '', []
    for change in entry['changes']:
        block = f'{MARKS[change["type"]]} {change["message"]}'
        joined = text + ('\n\n' if not changes and not cards else '\n') + block if text else block
        if text and size(joined) > DESCRIPTION:
            cards.append((text, changes))
            joined, changes = block, []
        text = joined
        changes.append({'date': entry['date'], **change})
    cards.append((text, changes))
    first = {'title': title.format(entry['date']), **({'url': link} if link else {})}
    return [({'description': text, **(first if i == 0 else {})}, changes) for i, (text, changes) in enumerate(cards)]


def date_embeds(entry, link=None):
    return [embed for embed, _ in date_cards(entry, link)]


def message_batches(entries, link=None, title=TITLE):
    batches, embeds, lines, total = [], [], [], 0
    for entry in entries:
        for embed, changes in date_cards(entry, link, title):
            units = size(embed.get('title', '')) + size(embed['description'])
            if embeds and (len(embeds) == EMBEDS or total + units > TOTAL):
                batches.append({'payload': {'embeds': embeds, 'allowed_mentions': {'parse': []}}, 'entries': lines})
                embeds, lines, total = [], [], 0
            # Discord displays only the first embed per URL in a message.
            if 'url' in embed and any('url' in card for card in embeds):
                del embed['url']
            embeds.append(embed)
            lines.extend(changes)
            total += units
    if embeds:
        batches.append({'payload': {'embeds': embeds, 'allowed_mentions': {'parse': []}}, 'entries': lines})
    return batches


def build_messages(entries, link=None):
    return [batch['payload'] for batch in message_batches(entries, link)]


def choose(shown, state):
    known = {key(line) for receipt in state['deliveries'] for line in receipt['entries']}
    return [{**entry, 'changes': remaining} for entry in reversed(shown)
            if (remaining := [line for line in entry['changes'] if key({'date': entry['date'], **line}) not in known])]


class AuthRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, message, headers, new_url):
        redirected = super().redirect_request(request, fp, code, message, headers, new_url)
        if redirected is not None and urllib.parse.urlsplit(request.full_url).netloc != urllib.parse.urlsplit(new_url).netloc:
            redirected.remove_header('Authorization')
        return redirected


def http(method, url, headers, body=None):
    """(status, headers, body) of one request; an HTTP error status is an answer, not an exception."""
    request = urllib.request.Request(url, data=body, method=method, headers={'User-Agent': AGENT, **headers})
    try:
        with urllib.request.build_opener(AuthRedirect()).open(request, timeout=30) as response:
            data = response.read(MAX_RESPONSE + 1)
            if len(data) > MAX_RESPONSE:
                raise PublishError('Response exceeded the size limit.')
            return response.status, response.headers, data
    except urllib.error.HTTPError as error:
        return error.code, error.headers, error.read(MAX_RESPONSE)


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


def send(url, messages, request=http, sleep=time.sleep, say=print, delivered=None):
    """Posts each message once (?wait=true: Discord answers when the message exists); a 429 is tried again after its
    retry_after, at most TRIES times. A failure names the message and Discord's answer, never the address."""
    for n, message in enumerate(messages, 1):
        body = json.dumps(message, ensure_ascii=False).encode('utf-8')
        for attempt in range(1, TRIES + 1):
            status, headers, data = answer(request, 'POST', url + '?wait=true', {'Content-Type': 'application/json'}, body)
            if 200 <= status < 300:
                try:
                    message_id = json.loads(data)['id']
                    if not isinstance(message_id, str) or not re.fullmatch(r'\d+', message_id):
                        raise ValueError('invalid message ID')
                except (ValueError, KeyError, TypeError):
                    raise PublishError('Discord did not return a confirmed message ID; delivery is unrecorded. Check the channel before retrying.') from None
                if delivered:
                    delivered(n - 1, message_id)
                say(f'Posted message {n} of {len(messages)} (Discord ID {message_id}).')
                break
            if status == 429 and attempt < TRIES:
                wait = retry_after(headers, data)
                say(f'Message {n}: Discord asks to wait {wait:g} s (429); sending it again.')
                sleep(wait)
                continue
            hint = (' The webhook was deleted or its address is wrong: make a new one and put its address in the '
                    'CHANGELOG_DISCORD_WEBHOOK secret.' if status in (401, 403, 404) else '')
            raise PublishError(f'message {n} of {len(messages)}: Discord answered {status}: {said(data)}.{hint}')


def validate_state(value):
    if not isinstance(value, dict) or set(value) != {'version', 'deliveries'} or value['version'] != 1 or not isinstance(value['deliveries'], list):
        raise PublishError('Invalid Discord delivery tracking file; refusing to guess what was posted.')
    for receipt in value['deliveries']:
        if (not isinstance(receipt, dict) or set(receipt) != {'messageId', 'postedAt', 'commit', 'runId', 'entries'}
                or not isinstance(receipt['messageId'], str) or not re.fullmatch(r'\d+', receipt['messageId'])
                or not isinstance(receipt['commit'], str) or not re.fullmatch(r'[0-9a-f]{40}', receipt['commit'])
                or not isinstance(receipt['runId'], str) or not receipt['runId'].isdigit()
                or not isinstance(receipt['postedAt'], str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z', receipt['postedAt'])
                or not isinstance(receipt['entries'], list) or not receipt['entries']):
            raise PublishError('Invalid Discord delivery receipt; refusing to discard tracking.')
        for entry in receipt['entries']:
            if (not isinstance(entry, dict) or set(entry) != {'date', 'type', 'message'}
                    or not changelog.valid_date(entry['date']) or entry['type'] not in changelog.TYPES
                    or not isinstance(entry['message'], str) or not 0 < len(entry['message'].strip()) <= changelog.MAX_TEXT):
                raise PublishError('Invalid tracked changelog entry.')
    return value


class ReceiptHistory:
    """Read only trusted build receipts, including partial deliveries from failed attempts."""
    def __init__(self, env, request=http, game=GAMES['petz']):
        self.env, self.request, self.game = env, request, game
        if not env.get('GITHUB_TOKEN') or not env.get('GITHUB_REPOSITORY'):
            raise PublishError('GITHUB_TOKEN and GITHUB_REPOSITORY are needed for Discord delivery tracking.')
        self.base = (env.get('GITHUB_API_URL') or 'https://api.github.com') + '/repos/' + env['GITHUB_REPOSITORY'] + '/'
        self.headers = {'Authorization': 'Bearer ' + env['GITHUB_TOKEN'], 'X-GitHub-Api-Version': '2022-11-28',
                        'Accept': 'application/vnd.github+json'}

    def get(self, path, raw=False):
        status, _, body = self.request('GET', self.base + path, self.headers)
        if status != 200:
            raise PublishError(f'GitHub tracking GET {path.split("?")[0]} answered {status}: {said(body)}.')
        if len(body) > MAX_RESPONSE:
            raise PublishError('GitHub receipt response exceeded the size limit.')
        return body if raw else json.loads(body)

    @staticmethod
    def is_announce_job(job):
        name = job.get('name', '')
        return name == 'announce-changelog' or name.endswith(' / announce-changelog')

    def trusted(self, run):
        return (run.get('path', '').split('@')[0] in TRUSTED_WORKFLOW_PATHS
                and run.get('event') in ('push', 'schedule', 'workflow_dispatch')
                and (run.get('head_repository') or {}).get('full_name') == self.env['GITHUB_REPOSITORY'])

    def read(self):
        # Newest receipt carries the full confirmed history. Ignore artifacts from PRs or other workflows.
        for page in range(1, 11):
            artifacts = self.get(f'actions/artifacts?per_page=100&page={page}')['artifacts']
            for artifact in sorted(artifacts, key=lambda item: item['id'], reverse=True):
                run_id = (artifact.get('workflow_run') or {}).get('id')
                if not re.fullmatch(re.escape(self.game['prefix']) + str(run_id) + r'-\d+', artifact.get('name', '')):
                    continue
                if not self.trusted(self.get(f'actions/runs/{run_id}')):
                    continue
                if artifact.get('expired'):
                    raise PublishError('The delivery receipt expired. Restore its backup before posting; history will not be reset.')
                raw = self.get(f'actions/artifacts/{artifact["id"]}/zip', raw=True)
                try:
                    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
                        if archive.namelist() != [self.game['file']] or archive.getinfo(self.game['file']).file_size > MAX_RESPONSE:
                            raise PublishError('Invalid delivery receipt archive.')
                        return validate_state(json.loads(archive.read(self.game['file']), object_pairs_hook=changelog.unique_object))
                except (zipfile.BadZipFile, ValueError) as error:
                    raise PublishError('Unreadable delivery receipt; refusing to reset history.') from error
            if len(artifacts) < 100:
                break
        else:
            raise PublishError('No receipt found in the latest 1,000 artifacts; restore the tracking backup before posting.')
        # Deleted/expired artifacts must not silently turn a previous delivery history into a first run.
        for workflow in WORKFLOWS:
            runs = self.get(f'actions/workflows/{workflow}/runs?per_page=100')['workflow_runs']
            for run in runs:
                if not self.trusted(run):
                    continue
                jobs = self.get(f'actions/runs/{run["id"]}/jobs?filter=all&per_page=100')['jobs']
                if any(self.is_announce_job(job) and any(step.get('name') == self.game['step'] and step.get('conclusion') == 'success'
                        for step in job.get('steps', [])) for job in jobs):
                    raise PublishError('A build saved delivery receipts, but they are missing. Restore a backup before posting.')
        return {'version': 1, 'deliveries': []}


def publish(directory, receipt_path, env, request=http, sleep=time.sleep, say=print, game=GAMES['petz']):
    url = webhook_address(env.get('CHANGELOG_DISCORD_WEBHOOK'))
    shown = changelog.read_changelog(directory)
    commit, run_id = env.get('GITHUB_SHA', ''), env.get('GITHUB_RUN_ID', '')
    if not re.fullmatch(r'[0-9a-f]{40}', commit) or not run_id.isdigit():
        raise PublishError('GITHUB_SHA and GITHUB_RUN_ID are needed to identify the published build.')
    state = ReceiptHistory(env, request, game).read()
    link = game_link(env.get('GAME_PUBLIC_URL'))
    batches = message_batches(choose(shown, state), link and game['page'] and link.rstrip('/') + '/' + game['page'] or link, game['title'])
    # Carry the confirmed history into every build, including those with no new changes.
    receipt_path.write_text(json.dumps(state, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    if env.get('GITHUB_OUTPUT'):
        with open(env['GITHUB_OUTPUT'], 'a', encoding='utf-8') as output:
            output.write('receipt=true\n')
    if not batches:
        say('Nothing new to post; all entries have confirmed delivery receipts.')
        return
    say(f'{sum(len(batch["entries"]) for batch in batches)} unposted entries in {len(batches)} message(s).')

    def delivered(index, message_id):
        receipt = {'messageId': message_id, 'postedAt': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
                   'commit': commit, 'runId': run_id, 'entries': batches[index]['entries']}
        state['deliveries'].append(receipt)
        # The always-run upload step preserves this file even if a later Discord message fails.
        say(f'Discord confirmed message {message_id}; saving its receipt.')
        receipt_path.write_text(json.dumps(state, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        if env.get('GITHUB_STEP_SUMMARY'):
            with open(env['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as output:
                output.write(f'Discord message {message_id}: {len(receipt["entries"])} changelog entries confirmed.\n')

    send(url, [batch['payload'] for batch in batches], request, sleep, say, delivered)


def main(argv=None, env=os.environ, request=http, sleep=time.sleep, say=print):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game', choices=sorted(GAMES), default='petz', help='whose changes to announce')
    parser.add_argument('--directory', type=Path, help="the game's dated files (default: its own folder)")
    parser.add_argument('--receipt', type=Path, required=True, help='backup of confirmed deliveries for this build')
    args = parser.parse_args(argv)
    try:
        publish(args.directory or changelog.game_root(args.game), args.receipt, env, request, sleep, say, GAMES[args.game])
    except (PublishError, changelog.ChangelogError, ValueError, KeyError, TypeError) as error:
        print(f'publish_changelog_discord: {error}', file=sys.stderr)
        return 1
    except OSError as error:
        print(f'publish_changelog_discord: {type(error).__name__}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.stdout.reconfigure(errors='backslashreplace')
    sys.exit(main())
