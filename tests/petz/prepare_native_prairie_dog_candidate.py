"""Build isolated Wild West + Prairie Dog resources, including verified rewards.

Only fixture inventory rows are added; native reward selection is unchanged.
Published assets and the separate Wild West candidate are never overwritten.
"""
import argparse,json
from contextlib import contextmanager
from pathlib import Path
from tests.petz import prepare_native_wild_west_candidate as west
ROOT=Path(__file__).resolve().parents[2]
DEFAULT_DESTINATION=ROOT/'local/prairie-dog-scene-candidate'
REWARD_ROWS=[ROOT/'tests/petz/fixtures/picture-frame-candidates/inventory.json',ROOT/'tests/petz/fixtures/pillow-post-candidates/inventory.json',ROOT/'tests/petz/fixtures/flower-seed-candidates/inventory.json',ROOT/'tests/petz/fixtures/propeller-plane-candidate/inventory.json']

@contextmanager
def candidate_inventory():
 original=west.ROW_FILES
 try:
  west.ROW_FILES=[*original,*REWARD_ROWS]
  yield
 finally:west.ROW_FILES=original

def module_overlays():
 with candidate_inventory():return west.module_overlays()
def served():
 """(bundle, overlays) for the browser checks: the shared bundle once it carries this candidate (tests/petz/native_candidate_bundle.py)."""
 from tests.petz.native_candidate_bundle import served as decide
 return decide(DEFAULT_DESTINATION,module_overlays,'python -m tests.petz.prepare_native_prairie_dog_candidate',[*west.ROW_FILES,*REWARD_ROWS],('wildWest','miniGames'))
def prepare(destination=DEFAULT_DESTINATION):
 from server.petz.native_mini_game_resources import native_mini_game_resource_packet
 destination=Path(destination).resolve()
 if destination==west.DEFAULT_DESTINATION.resolve():raise ValueError('Preserve the active Wild West candidate')
 original=west.candidate_payload
 def payload(assets,fonts):
  result=original(assets,fonts)
  result['miniGames']=native_mini_game_resource_packet(assets)
  return result
 try:
  west.candidate_payload=payload
  with candidate_inventory():return west.prepare(destination)
 finally:west.candidate_payload=original
def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--destination',type=Path,default=DEFAULT_DESTINATION)
 print(json.dumps(prepare(parser.parse_args().destination)),flush=True)
if __name__=='__main__':main()
