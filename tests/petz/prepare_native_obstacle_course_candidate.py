"""Build an isolated application bundle carrying the optional obstacle course art packet.

  .venv\\Scripts\\python.exe -m tests.petz.prepare_native_obstacle_course_candidate

The payload is the ordinary application payload; only the output directory
differs. Published assets are never written.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
DEFAULT_DESTINATION=ROOT/'local/obstacle-course-candidate'

def served():
    """(bundle, overlays) for the browser checks: the shared bundle once it carries this candidate (tests/petz/native_candidate_bundle.py)."""
    from tests.petz.native_candidate_bundle import served as decide
    return decide(DEFAULT_DESTINATION,None,'python -m tests.petz.prepare_native_obstacle_course_candidate',(),('obstacleCourse',))

def prepare(destination=DEFAULT_DESTINATION):
    from server.petz.import_assets import load_project_assets
    from server.petz.native_font_transport import load_native_font_packet
    from server.petz.native_application_resources import application_startup_payload
    from server.petz.native_application_bundle import export_application_bundle
    from tools.petz.bundle_jxl import tree_pictures
    destination=Path(destination).resolve()
    if destination==ROOT/'build/resources/petz/native-application' or ROOT/'resources/petz' in destination.parents or ROOT/'build/resources/petz' in destination.parents:raise ValueError('Candidate output must be outside published assets')
    protected=ROOT/'build/resources/petz/native-application/manifest.json';before=sha256(protected.read_bytes()).hexdigest()
    payload=application_startup_payload(load_project_assets(),fonts=load_native_font_packet(ROOT/'build/resources/petz/native-application-fonts.json'))
    names={r['name'] for r in payload['obstacleCourse']['modules'][0]['resources']}
    assert names=={'MONKEY','OBSTACLE_COURSE','OC_BRIDGEBUTTON','OC_HOOP_BUTTON','OC_POLES_BUTTON','OC_SELECTOR_BKGD','OC_TABLE_BUTTON'},names
    manifest=export_application_bundle(payload,destination,pictures=tree_pictures(ROOT/'resources/petz'))
    assert before==sha256(protected.read_bytes()).hexdigest(),'Published manifest changed'
    return {'bundle':str(destination),'packets':len(manifest['entries']),'obstacleCourseResources':len(names),'manifestSha256':sha256((destination/'manifest.json').read_bytes()).hexdigest()}

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--destination',type=Path,default=DEFAULT_DESTINATION)
    print(json.dumps(prepare(parser.parse_args().destination)),flush=True)
if __name__=='__main__':main()
