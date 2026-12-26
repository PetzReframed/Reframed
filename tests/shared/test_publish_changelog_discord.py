"""Confirmed Discord delivery tracking; all GitHub and Discord requests are faked."""
import contextlib
import io
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
import urllib.error
import urllib.request
import zipfile

from server.shared import changelog
from tools.shared import publish_changelog_discord as tool

ROOT = Path(__file__).resolve().parents[2]
TOKEN = 'Zz9-' * 17
HOOK = f'https://discord.com/api/webhooks/123456789012345678/{TOKEN}'
API = 'https://api.github.test/repos/o/r/'
LINE = lambda text, kind='fix': {'type': kind, 'message': text}
DAY = lambda date, *lines: {'date': date, 'changes': list(lines)}
EMPTY = {'version': 1, 'deliveries': []}


def archive(state):
    output = io.BytesIO()
    with zipfile.ZipFile(output, 'w') as zipped:
        zipped.writestr(tool.RECEIPT_FILE, json.dumps(state))
    return output.getvalue()


def receipt(*entries):
    return {'messageId': '100', 'postedAt': '2026-11-16T10:00:00Z', 'commit': 'a'*40,
            'runId': '1', 'entries': list(entries)}


class Fake:
    def __init__(self, state=None, discord=(), event='push', refuse=None):
        self.calls, self.discord, self.refuse = [], list(discord), refuse
        self.artifacts = [] if state is None else [{'id': 10, 'name': tool.RECEIPT_PREFIX+'1-1', 'expired': False, 'workflow_run': {'id': 1}}]
        self.raw = archive(state) if state is not None else b''
        self.run = {'id': 1, 'path': '.github/workflows/game-build.yml', 'event': event, 'head_repository': {'full_name': 'o/r'}}
        self.runs, self.jobs = [], []

    def __call__(self, method, url, headers, body=None):
        self.calls.append((method, url, headers, body))
        if url.startswith(HOOK):
            if self.discord:
                result = self.discord.pop(0)
                if isinstance(result, Exception):
                    raise result
                status, data, more = result
            else:
                status, data, more = 200, {'id': str(100 + len(self.posts()))}, {}
            return status, more, json.dumps(data).encode()
        if self.refuse:
            return self.refuse, {}, b'{"message":"Access denied"}'
        path = url.removeprefix(API)
        if path.startswith('actions/artifacts?'):
            value = {'artifacts': self.artifacts}
        elif path == 'actions/runs/1':
            value = self.run
        elif path == 'actions/artifacts/10/zip':
            return 200, {}, self.raw
        elif path.startswith('actions/workflows/'):
            value = {'workflow_runs': self.runs}
        elif path == 'actions/runs/1/jobs?filter=all&per_page=100':
            value = {'jobs': self.jobs}
        else:
            raise AssertionError('Unexpected API call: '+path)
        assert method == 'GET', 'Repository API must remain read-only'
        return 200, {}, json.dumps(value).encode()

    def posts(self):
        return [json.loads(body) for method, url, _, body in self.calls if method == 'POST' and url.startswith(HOOK)]


class PublishChangelogDiscordTests(unittest.TestCase):
    def test_renamed_entry_keeps_its_discord_receipt(self):
        old = {'date': '2026-11-15', **LINE('Open Petz 5 Reframed')}
        sent = {'version': 1, 'deliveries': [receipt(old)]}
        day = DAY(old['date'], LINE('Open Petz Reframed'), LINE('Fresh note'))
        self.assertEqual(tool.choose([day], sent), [DAY(old['date'], LINE('Fresh note'))])
        first = {'date': '2026-10-19', **LINE('The project took the name Petz 5 Reframed.')}
        updated = DAY(first['date'], LINE('The project adopted the Reframed name.'))
        self.assertEqual(tool.choose([updated], {'deliveries': [receipt(first)]}), [])

    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.notes = self.root/'notes'
        self.notes.mkdir()
        self.receipt = self.root/tool.RECEIPT_FILE
        self.output, self.summary = self.root/'outputs', self.root/'summary'

    def write(self, *entries):
        for entry in entries:
            (self.notes/(entry['date']+'.json')).write_text(changelog.render_day(entry), encoding='utf-8')

    def run_tool(self, fake, **overrides):
        env = {'GITHUB_TOKEN': 'job-token', 'GITHUB_REPOSITORY': 'o/r', 'GITHUB_API_URL': API.rsplit('/repos/',1)[0],
               'GITHUB_SHA': 'c'*40, 'GITHUB_RUN_ID': '2', 'GITHUB_OUTPUT': str(self.output),
               'GITHUB_STEP_SUMMARY': str(self.summary), 'CHANGELOG_DISCORD_WEBHOOK': HOOK, **overrides}
        said, slept, error = [], [], io.StringIO()
        with contextlib.redirect_stderr(error):
            result = tool.main(['--directory',str(self.notes),'--receipt',str(self.receipt)], env, fake, slept.append, said.append)
        text = '\n'.join(said)+error.getvalue()
        self.assertNotIn(TOKEN, text)
        self.assertNotIn(HOOK, text)
        return result, error.getvalue(), said, slept

    def state(self):
        return json.loads(self.receipt.read_text(encoding='utf-8'))

    def test_first_publication_sends_full_history_oldest_first_and_records_actual_ids(self):
        old, new = DAY('2026-11-15',LINE('Old.')), DAY('2026-11-16',LINE('New.','add'))
        self.write(new, old)
        fake = Fake()
        code,error,_,_ = self.run_tool(fake,GAME_PUBLIC_URL='https://game.example/')
        self.assertEqual((code,error),(0,''))
        self.assertEqual(fake.posts(),tool.build_messages([old,new],'https://game.example/'))
        cards = fake.posts()[0]['embeds']
        self.assertEqual([card['description'] for card in cards],
                         [tool.date_embeds(day)[0]['description'] for day in (old, new)])
        self.assertEqual([card.get('url') for card in cards], ['https://game.example/', None])
        record = self.state()['deliveries'][0]
        self.assertEqual(record['entries'],[{'date':e['date'],**line} for e in [old,new] for line in e['changes']])
        self.assertEqual((record['messageId'],record['commit'],record['runId']),('101','c'*40,'2'))
        self.assertEqual(self.output.read_text(),'receipt=true\n')
        self.assertIn('message 101',self.summary.read_text())

    def test_receipt_is_carried_forward_and_retry_sends_nothing(self):
        day=DAY('2026-11-16',LINE('Done.'));self.write(day)
        stored={'version':1,'deliveries':[receipt({'date':day['date'],**day['changes'][0]})]}
        for workflow_path in ('.github/workflows/game-build.yml', '.github/workflows/publish.yml'):
            for event in ['push','schedule','workflow_dispatch']:
                fake=Fake(stored,event=event)
                fake.run['path']=workflow_path
                self.assertEqual(self.run_tool(fake)[0],0)
                self.assertEqual(fake.posts(),[])
                self.assertEqual(self.state(),stored)

    def test_same_day_additions_send_only_unrecorded_entries(self):
        first,second=LINE('First.'),LINE('Second.','add')
        self.write(DAY('2026-11-16',first,second))
        fake=Fake({'version':1,'deliveries':[receipt({'date':'2026-11-16',**first})]})
        self.assertEqual(self.run_tool(fake)[0],0)
        self.assertEqual(fake.posts(),tool.build_messages([DAY('2026-11-16',second)]))
        self.assertEqual(len(self.state()['deliveries']),2)

    def test_same_day_pr_files_combine_and_send_only_new_pr_entries(self):
        first,second,third=LINE('First.'),LINE('Second.','add'),LINE('Third.','tweak')
        (self.notes/'2026-11-16.json').write_text(changelog.render_day(DAY('2026-11-16',first)),encoding='utf-8')
        (self.notes/'2026-11-16-pr-101.json').write_text(changelog.render_day(DAY('2026-11-16',second)),encoding='utf-8')
        (self.notes/'2026-11-16-pr-102.json').write_text(changelog.render_day(DAY('2026-11-16',third)),encoding='utf-8')
        fake=Fake({'version':1,'deliveries':[receipt({'date':'2026-11-16',**first},{'date':'2026-11-16',**second})]})
        self.assertEqual(self.run_tool(fake)[0],0)
        self.assertEqual(fake.posts(),tool.build_messages([DAY('2026-11-16',third)]))
        self.assertEqual(len(self.state()['deliveries']),2)

    def test_partial_failure_retains_confirmed_messages_and_retry_resumes(self):
        day=DAY('2026-11-16',*(LINE(str(n)+' '+('x'*900)) for n in range(30)))
        self.write(day)
        batches=tool.message_batches([day]);self.assertGreater(len(batches),2)
        fake=Fake(discord=[(200,{'id':'123'},{}),(500,{'message':'Unavailable'}, {})])
        code,error,_,_=self.run_tool(fake)
        self.assertEqual(code,1);self.assertIn('Discord answered 500',error)
        saved=self.state();self.assertEqual(len(saved['deliveries']),1)
        self.assertEqual(saved['deliveries'][0]['entries'],batches[0]['entries'])
        retry=Fake(saved)
        self.assertEqual(self.run_tool(retry)[0],0)
        remaining=day['changes'][len(batches[0]['entries']):]
        self.assertEqual(retry.posts(),tool.build_messages([{**day,'changes':remaining}]))
        delivered=[tool.key(line) for r in self.state()['deliveries'] for line in r['entries']]
        self.assertEqual(len(delivered),30);self.assertEqual(len(set(delivered)),30)

    def test_missing_webhook_fails_without_marking_any_entry_posted(self):
        self.write(DAY('2026-11-16',LINE('Unposted.')))
        fake=Fake();code,error,_,_=self.run_tool(fake,CHANGELOG_DISCORD_WEBHOOK='')
        self.assertEqual(code,1);self.assertIn(tool.NO_WEBHOOK,error)
        self.assertEqual(fake.calls,[]);self.assertFalse(self.receipt.exists())

    def test_successful_old_workflow_step_is_not_proof_of_delivery(self):
        self.write(DAY('2026-11-16',LINE('Still unposted.')))
        fake=Fake();fake.runs=[fake.run]
        fake.jobs=[{'name':'announce-changelog','steps':[{'name':'Post the new changes to Discord','conclusion':'success'}]}]
        self.assertEqual(self.run_tool(fake)[0],0);self.assertEqual(len(fake.posts()),1)

    def test_expired_or_deleted_receipt_fails_without_resetting_history(self):
        self.write(DAY('2026-11-16',LINE('Unposted.')))
        expired=Fake(EMPTY);expired.artifacts[0]['expired']=True
        deleted=Fake();deleted.runs=[deleted.run]
        deleted.jobs=[{'name':'announce-changelog','steps':[{'name':tool.RECEIPT_STEP,'conclusion':'success'}]}]
        deleted_manual=Fake(event='workflow_dispatch')
        deleted_manual.run['path']='.github/workflows/publish.yml'
        deleted_manual.runs=[deleted_manual.run]
        deleted_manual.jobs=[{'name':'Publish release / announce-changelog','steps':[{'name':tool.RECEIPT_STEP,'conclusion':'success'}]}]
        for fake in [expired,deleted,deleted_manual]:
            code,error,_,_=self.run_tool(fake)
            self.assertEqual(code,1);self.assertIn('receipt',error.lower());self.assertEqual(fake.posts(),[])
        # When no receipt artifact is found, missing-receipt lookup checks both game-build.yml and publish.yml.
        fresh=Fake()
        self.assertEqual(self.run_tool(fresh)[0],0)
        queried=[url.removeprefix(API) for method, url, _, _ in fresh.calls if method == 'GET']
        self.assertIn('actions/workflows/game-build.yml/runs?per_page=100', queried)
        self.assertIn('actions/workflows/publish.yml/runs?per_page=100', queried)

    def test_pr_and_other_workflow_artifacts_cannot_claim_entries_were_posted(self):
        day=DAY('2026-11-16',LINE('Unposted.'));self.write(day)
        stored={'version':1,'deliveries':[receipt({'date':day['date'],**day['changes'][0]})]}
        for overrides in [{'event':'pull_request'},{'path':'.github/workflows/other.yml'},{'head_repository':{'full_name':'fork/repo'}}]:
            fake=Fake(stored);fake.run.update(overrides)
            self.assertEqual(self.run_tool(fake)[0],0);self.assertEqual(len(fake.posts()),1)

    def test_corrupt_archive_or_tracking_is_not_treated_as_empty(self):
        self.write(DAY('2026-11-16',LINE('Unposted.')))
        for raw in [b'not zip',archive({'version':1,'deliveries':[{}]}),archive({'version':2,'deliveries':[]})]:
            fake=Fake(EMPTY);fake.raw=raw
            code,error,_,_=self.run_tool(fake)
            self.assertEqual(code,1);self.assertTrue(error);self.assertEqual(fake.posts(),[])

    def test_receipt_archive_rejects_unexpected_files_and_oversized_data(self):
        self.write(DAY('2026-11-16',LINE('Unposted.')))
        for name,data in [('../outside.json','{}'),(tool.RECEIPT_FILE,' '*(tool.MAX_RESPONSE+1))]:
            output=io.BytesIO()
            with zipfile.ZipFile(output,'w',compression=zipfile.ZIP_DEFLATED) as zipped:
                zipped.writestr(name,data)
            fake=Fake(EMPTY);fake.raw=output.getvalue()
            self.assertEqual(self.run_tool(fake)[0],1);self.assertEqual(fake.posts(),[])

    def test_old_successes_without_receipts_do_not_suppress_the_initial_backfill(self):
        self.write(DAY('2026-11-16',LINE('Unposted.')))
        fake=Fake();fake.runs=[fake.run]*100
        fake.jobs=[{'name':'announce-changelog','steps':[{'name':'Post the new changes to Discord','conclusion':'success'}]}]
        self.assertEqual(self.run_tool(fake)[0],0);self.assertEqual(len(fake.posts()),1)

    def test_newest_receipt_is_used_even_when_artifact_listing_is_unordered(self):
        day=DAY('2026-11-16',LINE('Delivered.'));self.write(day)
        fake=Fake({'version':1,'deliveries':[receipt({'date':day['date'],**day['changes'][0]})]})
        fake.artifacts.insert(0,{'id':2,'name':tool.RECEIPT_PREFIX+'1-0','expired':True,'workflow_run':{'id':1}})
        self.assertEqual(self.run_tool(fake)[0],0);self.assertEqual(fake.posts(),[])

    def test_discord_must_confirm_a_message_id(self):
        self.write(DAY('2026-11-16',LINE('Unconfirmed.')))
        for status,body in [(204,{}),(200,{}),(200,{'id':12})]:
            fake=Fake(discord=[(status,body,{})])
            code,error,_,_=self.run_tool(fake)
            self.assertEqual(code,1);self.assertIn('confirmed message ID',error)
            self.assertEqual(self.state(),EMPTY)

    def test_rate_limits_retry_but_only_confirmed_success_is_recorded(self):
        self.write(DAY('2026-11-16',LINE('A fix.')))
        fake=Fake(discord=[(429,{'retry_after':2.5},{}),(429,{}, {'Retry-After':'400'}),(200,{'id':'555'}, {})])
        code,error,_,slept=self.run_tool(fake)
        self.assertEqual((code,error,slept),(0,'',[2.5,tool.LONGEST_WAIT]))
        self.assertEqual(len(self.state()['deliveries']),1)
        self.assertEqual(self.state()['deliveries'][0]['messageId'],'555')

    def test_failures_do_not_expose_webhook_or_create_confirmed_receipts(self):
        self.write(DAY('2026-11-16',LINE('A fix.')))
        for responses in [[(429,{'retry_after':0},{})]*tool.TRIES,[(404,{'message':'Unknown Webhook'}, {})],
                          [urllib.error.URLError('cannot open '+HOOK)]]:
            fake=Fake(discord=responses)
            self.assertEqual(self.run_tool(fake)[0],1)
            self.assertEqual(self.state(),EMPTY)
        code,error,_,_=self.run_tool(Fake(refuse=403))
        self.assertEqual(code,1);self.assertIn('GitHub tracking GET',error)

    def test_invalid_settings_fail_before_discord(self):
        self.write(DAY('2026-11-16',LINE('A fix.')))
        for env in [{'CHANGELOG_DISCORD_WEBHOOK':HOOK+'/github'},{'GAME_PUBLIC_URL':'not-url'},
                    {'GITHUB_TOKEN':''},{'GITHUB_SHA':'bad'},{'GITHUB_RUN_ID':''}]:
            fake=Fake();self.assertEqual(self.run_tool(fake,**env)[0],1);self.assertEqual(fake.posts(),[])

    def test_each_message_links_the_game_once_even_with_several_dates(self):
        days = [DAY(f'2026-11-{n:02}', LINE(str(n))) for n in range(1, 13)]
        messages = tool.build_messages(days, 'https://game.example/')
        self.assertEqual([len(m['embeds']) for m in messages], [10, 2])
        for message in messages:
            cards = message['embeds']
            self.assertEqual(cards[0]['url'], 'https://game.example/')
            self.assertFalse(any('url' in card for card in cards[1:]))

    def test_discord_limits_keep_every_entry_with_its_message(self):
        days=[DAY(f'2026-11-{n:02}',*(LINE(f'{n}-{j} '+('😀'*900)) for j in range(4))) for n in range(1,26)]
        batches=tool.message_batches(days,'https://game.example/')
        expected=[tool.key({'date':day['date'],**line}) for day in days for line in day['changes']]
        self.assertEqual([tool.key(line) for batch in batches for line in batch['entries']],expected)
        for batch in batches:
            embeds=batch['payload']['embeds']
            self.assertLessEqual(len(embeds),tool.EMBEDS)
            self.assertEqual(sum('url' in card for card in embeds), int(any('title' in card for card in embeds)))
            self.assertLessEqual(sum(tool.size(e.get('title',''))+tool.size(e['description']) for e in embeds),tool.TOTAL)
            self.assertTrue(all(tool.size(e['description'])<=tool.DESCRIPTION for e in embeds))
            self.assertEqual(batch['payload']['allowed_mentions'],{'parse':[]})

    def test_redirect_does_not_forward_github_token_to_artifact_storage(self):
        request=urllib.request.Request('https://api.github.com/artifact',headers={'Authorization':'Bearer job-token'})
        target=tool.AuthRedirect().redirect_request(request,None,302,'Found',{},'https://storage.example/signed.zip')
        self.assertIsNone(target.get_header('Authorization'))

    def test_announcement_commands_load_in_the_workflows_sparse_tree(self):
        workflow=(ROOT/'.github/workflows/game-build.yml').read_text()
        announce=workflow.split('  announce-changelog:',1)[1]
        self.assertIn('sparse-checkout-cone-mode: false',announce)
        paths=re.search(r'sparse-checkout: \|\n((?:            /[^\n]+\n)+)',announce)[1].split()
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            for pattern in paths:
                path=pattern.strip('/')
                if pattern.endswith('/'):
                    shutil.copytree(ROOT/path,root/path)
                else:
                    (root/path).parent.mkdir(parents=True,exist_ok=True)
                    shutil.copyfile(ROOT/path,root/path)
            for script,args in [('check_changelog.py',[]),('publish_changelog_discord.py',['--help'])]:
                subprocess.run([sys.executable,'-I','-B',str(root/'tools/shared'/script),*args],
                               cwd=root,check=True,capture_output=True,timeout=15)

    def test_workflow_automatically_posts_after_publication_and_preserves_partial_receipts(self):
        build=(ROOT/'.github/workflows/game-build.yml').read_text()
        announce=build.split('  announce-changelog:',1)[1]
        self.assertIn('needs: [publish, desktop-release]',announce)
        self.assertIn("needs.publish.result == 'success'",announce)
        self.assertIn("needs.desktop-release.result == 'success'",announce)
        self.assertNotIn('github.event_name',announce);self.assertNotIn('github.ref',announce)
        self.assertIn('contents: read',announce);self.assertNotIn('contents: write',announce)
        self.assertIn('actions: read',announce)
        self.assertIn('group: game-changelog-discord',announce)
        self.assertIn('cancel-in-progress: false',announce)
        self.assertIn("if: always() && steps.post.outputs.receipt == 'true'",announce)
        self.assertIn('if-no-files-found: error',announce)
        self.assertIn(tool.RECEIPT_STEP,announce)
        self.assertNotIn('--dry-run',announce)
        self.assertFalse((ROOT/'.github/workflows/changelog-discord.yml').exists())
        self.assertNotIn('git push',build)

    def test_oddballz_is_announced_from_its_own_files_with_its_own_cards_and_receipts(self):
        # Petz 5's receipt already holds a line with the same date, type and words: it says nothing about Oddballz.
        day=DAY('2026-11-22',LINE('Shared words.','add'));self.write(day)
        petz={'version':1,'deliveries':[receipt({'date':day['date'],**day['changes'][0]})]}
        game=tool.GAMES['oddballz'];receipt_path=self.root/game['file']
        self.assertEqual({name:(g['prefix'],g['file'],g['step']) for name,g in tool.GAMES.items()},
            {'petz':(tool.RECEIPT_PREFIX,tool.RECEIPT_FILE,tool.RECEIPT_STEP),
             'oddballz':('oddballz-changelog-delivery-receipt-','oddballz-changelog-delivery-receipt.json','Preserve confirmed Oddballz delivery receipts')})
        env={'GITHUB_TOKEN':'job-token','GITHUB_REPOSITORY':'o/r','GITHUB_API_URL':API.rsplit('/repos/',1)[0],'GITHUB_SHA':'c'*40,
             'GITHUB_RUN_ID':'2','CHANGELOG_DISCORD_WEBHOOK':HOOK,'GAME_PUBLIC_URL':'https://game.example'}
        fake=Fake(petz)
        # An earlier build saved Petz 5's receipts: that is no sign of missing Oddballz receipts.
        fake.runs=[fake.run];fake.jobs=[{'name':'announce-changelog','steps':[{'name':tool.RECEIPT_STEP,'conclusion':'success'}]}]
        run=lambda:tool.main(['--game','oddballz','--directory',str(self.notes),'--receipt',str(receipt_path)],env,fake,lambda s:None,lambda s:None)
        self.assertEqual(run(),0)
        self.assertEqual(fake.posts(),[batch['payload'] for batch in tool.message_batches([day],'https://game.example/oddballz/','Oddballz Reframed {}')])
        card=fake.posts()[0]['embeds'][0]
        self.assertEqual((card['title'],card['url']),('Oddballz Reframed 2026-11-22','https://game.example/oddballz/'))
        kept=json.loads(receipt_path.read_text(encoding='utf-8'))
        self.assertEqual([r['entries'] for r in kept['deliveries']],[[{'date':day['date'],**day['changes'][0]}]])
        self.assertFalse(self.receipt.exists(),"Petz 5's receipt file is not written by the Oddballz run")
        # Its own receipt artifact is what the next Oddballz run reads; nothing is posted twice.
        output=io.BytesIO()
        with zipfile.ZipFile(output,'w') as zipped:
            zipped.writestr(game['file'],json.dumps(kept))
        again=Fake();again.artifacts=[{'id':10,'name':game['prefix']+'1-1','expired':False,'workflow_run':{'id':1}}];again.raw=output.getvalue()
        self.assertEqual(tool.main(['--game','oddballz','--directory',str(self.notes),'--receipt',str(receipt_path)],env,again,lambda s:None,lambda s:None),0)
        self.assertEqual(again.posts(),[])
        # And an Oddballz artifact is not Petz 5's history: with only that one, Petz 5's whole history is unposted.
        code,error,_,_=self.run_tool(again)
        self.assertEqual((code,error),(0,''))
        self.assertEqual(again.posts(),tool.build_messages([day]))
        self.assertEqual(again.posts()[0]['embeds'][0]['title'],'Petz Reframed 2026-11-22')
        # An Oddballz step that saved receipts which are now gone stops the Oddballz run, as Petz 5's does its own.
        lost=Fake();lost.runs=[lost.run];lost.jobs=[{'name':'announce-changelog','steps':[{'name':game['step'],'conclusion':'success'}]}]
        error=io.StringIO()
        with contextlib.redirect_stderr(error):
            self.assertEqual(tool.main(['--game','oddballz','--directory',str(self.notes),'--receipt',str(receipt_path)],env,lost,lambda s:None,lambda s:None),1)
        self.assertIn('receipts, but they are missing',error.getvalue());self.assertEqual(lost.posts(),[])
        # The default folder of each game is its own.
        self.assertEqual(changelog.game_root('oddballz'),ROOT/'web/oddballz/content/changelog')
        build=(ROOT/'.github/workflows/game-build.yml').read_text()
        announce=build.split('  announce-changelog:',1)[1]
        self.assertIn('web/oddballz/content',announce)
        self.assertNotIn('--game oddballz', announce)
        self.assertNotIn('post-oddballz', announce)
        self.assertIn('- name: '+tool.RECEIPT_STEP, announce)

    def test_marks_match_the_welcome_screen(self):
        source=(ROOT/'web/shared/browser-intro-welcome.js').read_text(encoding='utf-8')
        marks=re.search(r'INTRO_CHANGE_MARKS=Object.freeze\(\{(.*?)\}\);',source)[1]
        unescape=lambda s:re.sub(r'\\u\{([0-9A-Fa-f]+)\}|\\u([0-9A-Fa-f]{4})',lambda m:chr(int(m[1] or m[2],16)),s)
        self.assertEqual({k:unescape(v) for k,v in re.findall(r"(\w+):'([^']*)'",marks)},tool.MARKS)


if __name__ == '__main__':
    unittest.main()
