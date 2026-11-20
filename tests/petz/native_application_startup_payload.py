"""Bounded original-resource catalog for the Application regression."""
from server.petz.import_assets import load_project_assets
from server.petz.native_application_resources import application_startup_payload as build_payload
from server.petz.native_font_resources import native_font_resource_packet


def application_startup_payload():
    store = load_project_assets()
    names = ['Alley Cat.cat', 'Dalmatian.dog']
    ids = [next(k for k, v in store.breeds.items() if v[1].name == name) for name in names]
    return build_payload(store, breed_ids=ids,
                         fonts=native_font_resource_packet(sizes=(1,), styles=(1,), splash=True, banner=True))
