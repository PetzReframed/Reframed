"""tools/publish_changelog_discord.py: the Discord announcement of released versions (Petz5Reframed-Docs ci.md,
"Changelog on Discord"): the cards and Discord's limits, what a run posts, the webhook's answers and the workflows.
A fake answers for GitHub's REST API and the webhook; nothing leaves the machine."""
import contextlib
import io
import json
from pathlib import Path
import re
import tempfile
import unittest
import urllib.error

from tools import publish_changelog_discord as tool
from tools import release_changelog

ROOT = Path(__file__).resolve().parents[1]
TOKEN = 'Zz9-' * 17  # a made-up webhook token: it must never be printed
HOOK = f'https://discord.com/api/webhooks/123456789012345678/{TOKEN}'
API = 'https://api.github.test'
line = lambda kind, message: {'type': kind, 'message': message}
entry = lambda version, date='2026-11-16', summary='S.', changes=(line('fix', 'F.'),): {'version': version, 'date': date, 'summary': summary, 'changes': list(changes)}
RUN = lambda id, number, sha: {'id': id, 'run_number': number, 'head_sha': sha * 40}
JOB = lambda conclusion, attempt=1, name=tool.JOB, step=tool.STEP: {'name': name, 'run_attempt': attempt, 'steps': [{'name': 'Choose the versions to post', 'conclusion': 'success'}, {'name': step, 'conclusion': conclusion}]}


def changelog(*entries):
    return release_changelog.render(list(entries)).encode('utf-8')


def pending(*changes, bump='patch'):
    return json.dumps({'bump': bump, 'summary': '', 'changes': list(changes)}).encode('utf-8')


class Fake:
    """GitHub's REST API (runs, jobs of all attempts, files at a commit or branch) and the webhook; keeps every request."""
    def __init__(self, runs=(), jobs=None, files=None, discord=(), fail=None, refuse=None):
        self.runs, self.jobs, self.files, self.discord, self.fail, self.refuse, self.seen = list(runs), jobs or {}, files or {}, list(discord), fail, refuse, []

    def __call__(self, method, url, headers, body=None):
        self.seen.append((method, url, headers, body))
        if url.startswith(HOOK):
            if self.fail:
                raise self.fail
            status, data, more = self.discord.pop(0) if self.discord else (200, {'id': '1', 'name': 'Changelog', 'channel_id': '42', 'token': TOKEN}, {})
            return status, more, json.dumps(data).encode('utf-8')
        path = url.removeprefix(f'{API}/repos/o/r/')
        if self.refuse:
            return self.refuse, {}, b'{"message":"Resource not accessible by integration","status":"403"}'
        if path == f'actions/workflows/{tool.WORKFLOW}/runs?branch=main&event=push&per_page={tool.RUNS}':
            return 200, {}, json.dumps({'total_count': len(self.runs), 'workflow_runs': self.runs}).encode('utf-8')
        found = re.fullmatch(r'actions/runs/(\d+)/jobs\?filter=all&per_page=100', path)
        if found:
            return 200, {}, json.dumps({'jobs': self.jobs.get(int(found[1]), [])}).encode('utf-8')
        found = re.fullmatch(r'contents/(.+)\?ref=(\w+)', path)
        if found and (found[1], found[2]) in self.files and headers['Accept'] == 'application/vnd.github.raw+json':
            return 200, {}, self.files[found[1], found[2]]
        return 404, {}, b'{"message":"Not Found"}'


class PublishChangelogDiscordTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.dir = Path(directory.name)
        self.shown, self.out, self.output = self.dir / 'changelog.json', self.dir / 'messages.json', self.dir / 'output'
        self.output.write_text('', encoding='utf-8')

    def run_tool(self, argv, fake, webhook=HOOK, **env):
        said, slept = [], []
        env = {'GITHUB_TOKEN': 'job-token', 'GITHUB_REPOSITORY': 'o/r', 'GITHUB_API_URL': API, 'GITHUB_SHA': 'c' * 40,
               'GITHUB_OUTPUT': str(self.output), 'CHANGELOG_DISCORD_WEBHOOK': webhook, **env}
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            code = tool.main(argv, env=env, request=fake, sleep=slept.append, say=said.append)
        text = '\n'.join(said) + err.getvalue() + self.output.read_text(encoding='utf-8')
        self.assertNotIn(TOKEN, text)
        self.assertNotIn('webhooks/123456789012345678', text)
        return code, said, err.getvalue().strip(), slept

    def plan(self, fake, *more, **env):
        return self.run_tool(['plan', '--changelog', str(self.shown), '--out', str(self.out), *more], fake, **env)

    def test_the_marks_and_types_are_the_welcome_pages(self):
        source = (ROOT / 'web/browser-intro-pages.js').read_text(encoding='utf-8')
        marks = re.search(r'INTRO_CHANGE_MARKS=Object\.freeze\(\{(.*?)\}\);', source)[1]
        unescape = lambda text: re.sub(r'\\u\{([0-9A-Fa-f]+)\}|\\u([0-9A-Fa-f]{4})', lambda m: chr(int(m[1] or m[2], 16)), text)
        self.assertEqual({key: unescape(value) for key, value in re.findall(r"(\w+):'([^']*)'", marks)}, tool.MARKS)
        types = re.search(r"INTRO_CHANGE_TYPES=Object\.freeze\(\[([^\]]*)\]\)", source)[1]
        self.assertEqual(tuple(re.findall(r"'(\w+)'", types)), release_changelog.TYPES)
        self.assertEqual(list(tool.MARKS), list(release_changelog.TYPES))
        self.assertEqual(tool.MARKS, {'add': '\U0001F195', 'fix': '\U0001F41B', 'tweak': '\u2692\uFE0F', 'remove': '\u274C'})

    def test_a_version_is_one_card_with_its_title_summary_and_marked_lines(self):
        version = entry('1.3.0', summary='Sum.', changes=[line('add', 'A.'), line('fix', 'F.'), line('tweak', 'T.'), line('remove', 'R.')])
        card = {'title': 'Petz 5 Reframed 1.3.0', 'description': 'Sum.\n\n\U0001F195 A.\n\U0001F41B F.\n\u2692\uFE0F T.\n\u274C R.'}
        self.assertEqual(tool.version_embeds(version), [card])
        self.assertEqual(tool.version_embeds(version, 'https://game.example/'), [{'title': card['title'], 'url': 'https://game.example/', 'description': card['description']}])
        # Mentions are off, and the message has no text of its own and no flags (a flag that hides link previews would hide the cards).
        self.assertEqual(tool.build_messages([version]), [{'embeds': [card], 'allowed_mentions': {'parse': []}}])
        self.assertEqual(tool.version_embeds(entry('1.0.1', summary='', changes=[line('fix', 'Only.')])), [{'title': 'Petz 5 Reframed 1.0.1', 'description': '\U0001F41B Only.'}])
        self.assertEqual(tool.version_embeds(entry('1.0.2', summary='Just this.', changes=[])), [{'title': 'Petz 5 Reframed 1.0.2', 'description': 'Just this.'}])
        self.assertEqual(tool.version_embeds(entry('1.0.3', summary='', changes=[])), [{'title': 'Petz 5 Reframed 1.0.3'}])

    def test_long_versions_and_many_versions_stay_within_discords_limits(self):
        # Lines of the longest length allowed, some of them astral (two UTF-16 units each): every line fits one card.
        lines = [line(('add', 'fix', 'tweak', 'remove')[i % 4], (f'{i:03} ' + ('\U0001F436' if i % 3 == 0 else 'w') * release_changelog.MAX_TEXT)[:release_changelog.MAX_TEXT]) for i in range(40)]
        big = entry('2.0.0', summary='A big one.', changes=lines)
        self.assertEqual(tool.size('\U0001F436a'), 3)
        embeds = tool.version_embeds(big, 'https://game.example/')
        self.assertGreater(len(embeds), 4)
        self.assertTrue(all(tool.size(embed['description']) <= tool.DESCRIPTION for embed in embeds))
        self.assertEqual([('title' in embed, 'url' in embed) for embed in embeds], [(True, True)] + [(False, False)] * (len(embeds) - 1))
        # Every line once, in order, after its mark; the summary first.
        shown = '\n'.join(embed['description'] for embed in embeds).split('\n')
        self.assertEqual(shown, ['A big one.', ''] + [f'{tool.MARKS[l["type"]]} {l["message"]}' for l in lines])
        many = [entry(f'1.{n}.0', summary=f'Version {n}.', changes=[line('fix', f'Fix {n}.')]) for n in range(1, 26)]
        for versions in ([big], many, [many[0], big, many[1]]):
            messages = tool.build_messages(versions)
            for message in messages:
                self.assertEqual(message['allowed_mentions'], {'parse': []})
                self.assertLessEqual(len(message['embeds']), tool.EMBEDS)
                self.assertLessEqual(sum(tool.size(e.get('title', '')) + tool.size(e.get('description', '')) for e in message['embeds']), tool.TOTAL)
            self.assertEqual([e for m in messages for e in m['embeds']], [e for v in versions for e in tool.version_embeds(v)])
        self.assertEqual(len(tool.build_messages(many)), 3)  # 25 cards, 10 to a message

    def test_the_versions_to_post_are_the_new_ones_oldest_first_and_only_as_released_on_main(self):
        shown = [entry('1.4.0'), entry('1.3.0'), entry('1.2.0', date='2026-11-15')]
        self.assertEqual(tool.choose(shown, '1.2.0', shown), ([shown[1], shown[0]], []))
        self.assertEqual(tool.choose(shown, '1.3.0', shown), ([shown[0]], []))
        self.assertEqual(tool.choose(shown, '1.4.0', shown), ([], []))
        self.assertEqual(tool.choose(shown, '1.10.0', shown), ([], []), 'by number, not by text')
        self.assertEqual(tool.choose(shown, None, shown), (shown[::-1], []))
        # Main does not hold 1.4.0, or holds another 1.4.0 (more lines from a newer push): it is not posted from here.
        self.assertEqual(tool.choose(shown, '1.2.0', shown[1:])[1], ['1.4.0'])
        self.assertEqual(tool.choose(shown, '1.2.0', [entry('1.4.0', changes=[line('fix', 'F.'), line('add', 'More.')])] + shown[1:])[1], ['1.4.0'])

    def test_the_last_run_that_posted_is_the_newest_with_a_successful_post_step_in_any_attempt(self):
        runs = [RUN(30, 12, 'e'), RUN(10, 9, 'a'), RUN(20, 11, 'd'), RUN(15, 10, 'b')]
        jobs = {30: [JOB(None)],                                   # this run: its post step has not run yet
                20: [JOB('skipped'), {'name': 'source', 'steps': [{'name': tool.STEP, 'conclusion': 'success'}]}],  # not final; another job's step of that name does not count
                15: [JOB('failure', 1), JOB('success', 2)],        # posted on its second attempt
                10: [JOB('success')]}
        fake = Fake(runs, jobs)
        self.assertEqual(tool.last_posted(tool.github({'GITHUB_TOKEN': 't', 'GITHUB_REPOSITORY': 'o/r', 'GITHUB_API_URL': API}, fake))['run_number'], 10)
        self.assertEqual([url.removeprefix(f'{API}/repos/o/r/') for _, url, _, _ in fake.seen],
                         [f'actions/workflows/game-build.yml/runs?branch=main&event=push&per_page={tool.RUNS}'] + [f'actions/runs/{n}/jobs?filter=all&per_page=100' for n in (30, 20, 15)])
        self.assertTrue(all(headers['Authorization'] == 'Bearer t' and headers['X-GitHub-Api-Version'] == '2022-11-28' for _, _, headers, _ in fake.seen))
        # An earlier attempt of this very run that posted makes this run the last one that posted (a re-run posts nothing again).
        jobs[30] = [JOB('success', 1), JOB(None, 2)]
        self.assertEqual(tool.last_posted(tool.github({'GITHUB_TOKEN': 't', 'GITHUB_REPOSITORY': 'o/r', 'GITHUB_API_URL': API}, Fake(runs, jobs)))['run_number'], 12)
        self.assertIsNone(tool.last_posted(tool.github({'GITHUB_TOKEN': 't', 'GITHUB_REPOSITORY': 'o/r', 'GITHUB_API_URL': API}, Fake(runs, {30: [JOB('failure')], 10: [JOB('success', name='other')]}))))

    def scene(self, main_entries=None, posted=True):
        """Run 7 posted when main was at commit a: released up to 1.2.0 with a pending fix, so its image showed 1.2.1. Now
        this checkout shows 1.3.0 (released here), 1.2.1 and 1.2.0; main holds them as released (unless told otherwise)."""
        released = [entry('1.2.1', changes=[line('fix', 'Fixed.')]), entry('1.2.0', date='2026-11-15', changes=[line('add', 'Old.')])]
        here = [entry('1.3.0', date='2026-11-17', summary='New things.', changes=[line('add', 'A thing.'), line('fix', 'A fix.')])] + released
        self.shown.write_bytes(changelog(*here))
        files = {('web/content/changelog.json', 'a' * 40): changelog(released[1]), ('changelog-pending.json', 'a' * 40): pending(line('fix', 'Fixed.')),
                 ('web/content/changelog.json', 'main'): changelog(*(here if main_entries is None else main_entries)),
                 ('web/content/changelog.json', 'c' * 40): changelog(*released)}
        return Fake([RUN(70, 8, 'c'), RUN(60, 7, 'a')], {70: [JOB(None)], 60: [JOB('success')] if posted else [JOB('skipped')]}, files), here

    def outputs(self):
        return self.output.read_text(encoding='utf-8').splitlines()

    def test_a_run_posts_what_its_image_shows_that_the_last_post_did_not(self):
        fake, here = self.scene()
        code, said, err, _ = self.plan(fake, GAME_PUBLIC_URL='https://game.example/')
        self.assertEqual((code, err, self.outputs()), (0, '', ['post=true']))
        self.assertEqual(json.loads(self.out.read_text(encoding='utf-8')), tool.build_messages([here[0]], 'https://game.example/'))
        self.assertIn('The last post was made by run 7 (commit aaaaaaaaaaaa), whose image showed up to 1.2.1.', said)
        self.assertIn('To post: 1.3.0 (1 message(s)).', said)
        self.assertFalse(any(method != 'GET' or url.startswith(HOOK) for method, url, _, _ in fake.seen), 'planning never touches the webhook')

    def test_a_run_whose_release_is_not_on_main_does_not_post(self):
        # Two quick pushes: main took the second push before this run's release commit, so main lacks this 1.3.0 (or
        # holds another 1.3.0 with the second push's lines): the post step does not run, and the run that releases it posts it.
        for main_entries in ([entry('1.2.1', changes=[line('fix', 'Fixed.')]), entry('1.2.0', date='2026-11-15', changes=[line('add', 'Old.')])], None):
            with self.subTest(main=main_entries is None):
                fake, here = self.scene(main_entries)
                if main_entries is None:
                    fake.files['web/content/changelog.json', 'main'] = changelog(entry('1.3.0', date='2026-11-17', summary='New things.', changes=[line('add', 'A thing.'), line('fix', 'A fix.'), line('add', 'Second push.')]), *here[1:])
                self.output.write_text('', encoding='utf-8')
                code, said, err, _ = self.plan(fake)
                self.assertEqual((code, err, self.outputs()), (0, '', ['post=false']))
                self.assertFalse(self.out.exists())
                self.assertIn('Not on main as this image shows it: 1.3.0. A newer push came before this run released it, so the run that releases it on main posts it.', said)

    def test_nothing_new_or_no_webhook_lets_the_post_step_succeed_without_posting(self):
        fake, here = self.scene()
        fake.files['changelog-pending.json', 'a' * 40] = pending(line('add', 'A thing.'), line('fix', 'A fix.'))
        fake.files['web/content/changelog.json', 'a' * 40] = changelog(*here[1:])
        code, said, _, _ = self.plan(fake)
        self.assertEqual((code, self.outputs(), json.loads(self.out.read_text(encoding='utf-8'))), (0, ['post=true'], []))
        self.assertIn('Nothing new to post.', said)
        code, said, _, _ = self.run_tool(['post', str(self.out)], fake)
        self.assertEqual((code, said), (0, ['Nothing new to post.']))
        # No webhook: the plan reads nothing and the post step says it skips; both succeed.
        fake = Fake()
        code, said, err, _ = self.plan(fake, webhook='')
        self.assertEqual((code, err, self.outputs()[-1], fake.seen), (0, '', 'post=true', []))
        self.assertEqual(said, ['CHANGELOG_DISCORD_WEBHOOK is not set: nothing is posted, and the versions this image shows count as announced.'])
        self.out.write_text(json.dumps(tool.build_messages([entry('1.3.0')])), encoding='utf-8')
        self.assertEqual(self.run_tool(['post', str(self.out)], fake, webhook='')[:2], (0, ['CHANGELOG_DISCORD_WEBHOOK is not set: nothing is posted, and the versions this image shows count as announced.']))
        self.assertEqual(fake.seen, [])

    def test_with_no_earlier_post_only_what_this_run_releases_is_new(self):
        fake, here = self.scene(posted=False)
        code, said, _, _ = self.plan(fake)
        self.assertEqual((code, self.outputs()), (0, ['post=true']))
        self.assertIn(f'No run among the newest {tool.RUNS} posted: only what this run releases is new (after 1.2.1).', said)
        self.assertEqual(json.loads(self.out.read_text(encoding='utf-8')), tool.build_messages([here[0]]))

    def test_a_dry_run_prints_the_messages_and_checks_the_webhook_without_posting(self):
        fake, here = self.scene()
        code, said, err, _ = self.run_tool(['plan', '--changelog', str(self.shown), '--dry-run'], fake)
        self.assertEqual((code, err, self.outputs()), (0, '', ['post=false']))
        self.assertEqual(json.loads(said[said.index('Dry run: nothing is posted. The messages:') + 1]), tool.build_messages([here[0]]))
        self.assertEqual(said[-1], 'The webhook answers: "Changelog", channel 42.')
        self.assertEqual([method for method, url, _, _ in fake.seen if url.startswith(HOOK)], ['GET'])
        self.assertFalse(self.out.exists())
        fake, _ = self.scene()
        code, said, _, _ = self.run_tool(['plan', '--changelog', str(self.shown), '--dry-run'], fake, webhook='')
        self.assertEqual((code, said[-1]), (0, 'CHANGELOG_DISCORD_WEBHOOK is not set: a push run would skip the post.'))
        # Run by hand on a commit whose lines are still pending: main does not hold that version yet.
        fake, here = self.scene([entry('1.2.1', changes=[line('fix', 'Fixed.')]), entry('1.2.0', date='2026-11-15', changes=[line('add', 'Old.')])])
        code, said, _, _ = self.run_tool(['plan', '--changelog', str(self.shown), '--dry-run'], fake)
        self.assertEqual(code, 0)
        self.assertIn('Not on main as this image shows it: 1.3.0. Its lines are still pending on this commit: the push run that releases it posts it.', said)
        self.assertEqual(json.loads(said[said.index('Dry run: nothing is posted. The messages:') + 1]), tool.build_messages([here[0]]))
        fake, _ = self.scene()
        fake.discord = [(404, {'message': 'Unknown Webhook', 'code': 10015}, {})]
        code, _, err, _ = self.run_tool(['plan', '--changelog', str(self.shown), '--dry-run'], fake)
        self.assertEqual((code, err), (1, 'publish_changelog_discord: the webhook in CHANGELOG_DISCORD_WEBHOOK does not answer: Discord answered 404: Unknown Webhook 10015.'))

    def test_a_wrong_setting_or_an_api_failure_is_named_and_never_shows_the_address(self):
        fake, _ = self.scene()
        for value, said in ((HOOK + '/github', 'it ends in /github or /slack'), (HOOK.replace('discord.com', 'example.com'), 'is not a Discord webhook address'), ('not a url', 'is not a Discord webhook address')):
            code, _, err, _ = self.plan(fake, webhook=value)
            self.assertEqual(code, 1)
            self.assertIn(said, err)
            self.assertFalse(self.out.exists())
        code, _, err, _ = self.plan(fake, GAME_PUBLIC_URL='game.example')
        self.assertEqual((code, err), (1, "publish_changelog_discord: GAME_PUBLIC_URL must be the game's whole http(s) address, such as https://example.org/."))
        code, _, err, _ = self.plan(Fake(refuse=403))
        self.assertEqual((code, err), (1, 'publish_changelog_discord: GitHub answered 403 to actions/workflows/game-build.yml/runs: Resource not accessible by integration.'))
        code, _, err, _ = self.plan(Fake())  # no run yet, and the commit's changelog cannot be read
        self.assertEqual((code, err), (1, 'publish_changelog_discord: GitHub answered 404 to contents/web/content/changelog.json: Not Found.'))
        code, _, err, _ = self.plan(fake, GITHUB_TOKEN='')
        self.assertEqual((code, err), (1, 'publish_changelog_discord: GITHUB_TOKEN and GITHUB_REPOSITORY are needed to read the earlier runs.'))

    def test_post_sends_each_message_once_and_tries_again_after_a_429(self):
        messages = tool.build_messages([entry(f'1.{n}.0', changes=[line('fix', 'x' * 900)] * 3) for n in range(1, 5)])
        self.assertEqual(len(messages), 2)
        self.out.write_text(json.dumps(messages, ensure_ascii=False), encoding='utf-8')
        summary = self.dir / 'summary.md'
        fake = Fake(discord=[(429, {'message': 'You are being rate limited.', 'retry_after': 2.5, 'global': False}, {}), (200, {'id': '1'}, {}),
                             (429, {}, {'Retry-After': '400'}), (204, {}, {})])
        code, said, err, slept = self.run_tool(['post', str(self.out)], fake, GITHUB_STEP_SUMMARY=str(summary))
        self.assertEqual((code, err, slept), (0, '', [2.5, tool.LONGEST_WAIT]))
        sent = [(method, url, headers['Content-Type'], json.loads(body)) for method, url, headers, body in fake.seen]
        self.assertEqual(sent, [('POST', HOOK + '?wait=true', 'application/json', messages[i]) for i in (0, 0, 1, 1)])
        self.assertEqual(said[-1], 'Posted message 2 of 2.')
        self.assertEqual(summary.read_text(encoding='utf-8'), 'Posted to Discord: Petz 5 Reframed 1.1.0, Petz 5 Reframed 1.2.0, Petz 5 Reframed 1.3.0, Petz 5 Reframed 1.4.0 (2 message(s)).\n')

    def test_post_failures_name_the_message_and_discords_answer(self):
        self.out.write_text(json.dumps(tool.build_messages([entry('1.3.0')])), encoding='utf-8')
        fake = Fake(discord=[(429, {'retry_after': 1}, {})] * tool.TRIES)
        code, _, err, slept = self.run_tool(['post', str(self.out)], fake)
        self.assertEqual((code, len(fake.seen), slept), (1, tool.TRIES, [1.0] * (tool.TRIES - 1)))
        self.assertEqual(err, 'publish_changelog_discord: message 1 of 1: Discord answered 429: no explanation.')
        fake = Fake(discord=[(404, {'message': 'Unknown Webhook', 'code': 10015}, {})])
        code, _, err, _ = self.run_tool(['post', str(self.out)], fake)
        self.assertEqual((code, err), (1, 'publish_changelog_discord: message 1 of 1: Discord answered 404: Unknown Webhook 10015. The webhook was deleted or its address is wrong: make a new one and put its address in the CHANGELOG_DISCORD_WEBHOOK secret.'))
        fake = Fake(discord=[(400, {'message': 'Invalid Form Body', 'code': 50035, 'errors': {'embeds': {'0': {'description': {'_errors': [{'code': 'BASE_TYPE_MAX_LENGTH'}]}}}}}, {})])
        code, _, err, _ = self.run_tool(['post', str(self.out)], fake)
        self.assertEqual(code, 1)
        self.assertTrue(err.startswith('publish_changelog_discord: message 1 of 1: Discord answered 400: Invalid Form Body 50035 {'), err)
        code, _, err, _ = self.run_tool(['post', str(self.out)], Fake(fail=urllib.error.URLError(f'cannot open {HOOK}')))
        self.assertEqual((code, err), (1, 'publish_changelog_discord: Discord could not be reached (URLError).'))
        code, _, err, _ = self.run_tool(['post', str(self.out)], Fake(), webhook=HOOK + '/github')
        self.assertEqual(code, 1)

    def test_the_workflows_post_after_publishing_on_a_push_to_main_only_and_the_manual_run_never_posts(self):
        build = (ROOT / '.github/workflows' / tool.WORKFLOW).read_text(encoding='utf-8')
        jobs = dict(zip(*[iter(re.split(r'^  ([a-z-]+):\n', build.split('\njobs:\n', 1)[1], flags=re.M)[1:])] * 2))
        job = jobs[tool.JOB]
        self.assertIn('\n    needs: [publish, release-changelog]\n', job)
        self.assertRegex(job, r"\n    if: >-\n      github\.event_name == 'push' && github\.ref == 'refs/heads/main' &&\n      github\.repository == 'PetzReframed/Petz5Reframed'\n")
        self.assertIn('\n    permissions:\n      contents: read\n      actions: read\n    steps:\n', job)
        self.assertNotRegex(job, r'write\b|git push|pull_request_target')
        self.assertIn('persist-credentials: false', job)
        steps = re.split(r'\n      - ', job)
        names = [re.match(r'(?:name: )?([^\n]*)', step)[1] for step in steps[1:]]
        self.assertEqual(names, ['uses: actions/checkout@d23441a48e516b6c34aea4fa41551a30e30af803 # v6', 'Release the pending changelog in this checkout', 'Choose the versions to post', tool.STEP])
        release, plan, post = steps[2:]
        self.assertIn('run: python3 tools/release_changelog.py --date "$(git log -1 --format=%cs)"', release)
        self.assertIn('id: plan', plan)
        self.assertIn('run: python3 tools/publish_changelog_discord.py plan --out "$RUNNER_TEMP/changelog-discord.json"', plan)
        self.assertIn('GAME_PUBLIC_URL: ${{ vars.GAME_PUBLIC_URL }}', plan)
        self.assertIn("if: steps.plan.outputs.post == 'true'", post)
        self.assertIn('run: python3 tools/publish_changelog_discord.py post "$RUNNER_TEMP/changelog-discord.json"', post)
        # The secret reaches the plan and post steps only (not the checkout action, not another job).
        self.assertEqual([step.count('${{ secrets.CHANGELOG_DISCORD_WEBHOOK }}') for step in steps], [0, 0, 0, 1, 1])
        self.assertEqual(build.count('CHANGELOG_DISCORD_WEBHOOK }}'), 2)
        manual = (ROOT / '.github/workflows/changelog-discord.yml').read_text(encoding='utf-8')
        self.assertEqual(re.search(r'\non:\n((?:  [^\n]*\n)+)', manual)[1], '  workflow_dispatch:\n')
        self.assertIn('\npermissions:\n  contents: read\njobs:\n', manual)
        self.assertIn("    if: github.repository == 'PetzReframed/Petz5Reframed'\n", manual)
        self.assertIn('\n    permissions:\n      contents: read\n      actions: read\n    steps:\n', manual)
        self.assertEqual(re.findall(r'python3 tools/publish_changelog_discord\.py[^\n]*', manual), ['python3 tools/publish_changelog_discord.py plan --dry-run'])
        self.assertNotRegex(manual, r'write\b|git push')


if __name__ == '__main__':
    unittest.main()
