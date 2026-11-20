"""The voice files a browser keeps for Voice Commands: path under the voice folder, size, SHA-256.

Written by tools/petz/voice_engine_manifest.py from the tracked resources/petz/voice; not edited by hand. server/petz/voice_engine.py
serves only these rows from the voice folder and the browser checks every downloaded file against its row.
"""
VOICE_ENGINE_FILES = (
    ("vosk/engine/vosk-engine.mjs", 4311468, "568ada4a2a7db0bf2ab8608c8657ec22871a604bcc25c1c15108f67aa2dc55ab"),
    ("vosk/model/vosk-model-small-en-us-0.15/am/final.mdl", 15962575, "75370a0137f9daf8f469dedd7daa4513ae7a621f03240c6e512e2b50b656a7b6"),
    ("vosk/model/vosk-model-small-en-us-0.15/graph/disambig_tid.int", 102, "9ad87cc166d0998f08f758f47a6223a120dfffcbee805c4849c3aa5e6bb3c0fc"),
    ("vosk/model/vosk-model-small-en-us-0.15/graph/HCLr.fst", 22416994, "5caafba3081e1646545ac6bff0dd7a318e53dcbdc86f237909ce1d2ac1293d34"),
    ("vosk/model/vosk-model-small-en-us-0.15/graph/Gr.fst", 24013795, "023c8b7e30704a9e37765c635c252e608a02f361235bf94abdcf2a5225d85b20"),
    ("vosk/model/vosk-model-small-en-us-0.15/graph/phones/word_boundary.int", 1761, "da199d9c991e0e84681ddbb34627b915b26302d50a8fdaa23c51e2bc3a50b5c3"),
    ("vosk/model/vosk-model-small-en-us-0.15/conf/model.conf", 290, "8f14cb1eeb07c762c371db648c6be688d347236155ca0f64fb13b6567a8ce81f"),
    ("vosk/model/vosk-model-small-en-us-0.15/conf/mfcc.conf", 131, "1e2228006d01d805ad1c267fee9f79709ca87ac51bd82b0e3f5c69ba543f0fc4"),
    ("vosk/model/vosk-model-small-en-us-0.15/ivector/splice.conf", 35, "9f0c5f7c82d18eaf25d8bce470efa9f7741f88411fe428774bc0a9bb69a24756"),
    ("vosk/model/vosk-model-small-en-us-0.15/ivector/final.dubm", 168048, "8c5d7dd69d2122313baaf19f61f35dd3fa18b70c62ac0687e311e1c46e6daca7"),
    ("vosk/model/vosk-model-small-en-us-0.15/ivector/global_cmvn.stats", 1080, "33be09afcc80059847a275c3d043b51f1ab954c7c2438ddbbf4745e8ba144ff9"),
    ("vosk/model/vosk-model-small-en-us-0.15/ivector/final.ie", 8288887, "3f37faf90c375b9e4740b569398b5829ed9cc07d19be6d441f72c3b71d7efcc6"),
    ("vosk/model/vosk-model-small-en-us-0.15/ivector/online_cmvn.conf", 95, "a2f3571754b64297cb7efb2e7ca3df61995c5a45fcbb97188f90613552bb2dfe"),
    ("vosk/model/vosk-model-small-en-us-0.15/ivector/final.mat", 44975, "ddd83586dc5f928cda8738b922c85ffe38fc789cb5f9151a712ca12f37265382"),
    ("vosk/model/vosk-model-small-en-us-0.15/README", 199, "c0cf286e4f7783306c5f6469b37db69228fb16803b03cae661edb2d7bba64ebb"),
    ("dictionary/cmudict-sounds.txt.gz", 626595, "6dbb23f0b619ab63520ca45c4dd7c5cbaf32b84745904ceb4fecb167ec4bd120"),
)
