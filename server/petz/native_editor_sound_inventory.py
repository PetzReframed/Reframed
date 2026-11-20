"""The original Playscene Editor sound folder (Resource/Playscene Editor), listed by the Editor's sound list
(100112f0: FindFiles over +fb8 for "*.wav") and played by XSoundPlay 1000ec30. Sizes and SHA-256 of the installed
files, in their NTFS directory order (upper-case name order)."""
from hashlib import sha256
import base64
from server.petz.assets import AssetError, AssetStore

FILE_INVENTORY = [
    {'relativePath': 'Playscene Editor/Bird1.wav', 'size': 70604, 'sha256': '0281a121a7e7eb186b6befd61da8bdd68fe9574b5ada29002f5b4b7cb9fdc558'},
    {'relativePath': 'Playscene Editor/Bird2.wav', 'size': 22424, 'sha256': '5ca0c925c3821c6664fabf86271c388f68b717b51ffd9f5fb80bd83a0104bc6a'},
    {'relativePath': 'Playscene Editor/Bird3.wav', 'size': 17684, 'sha256': 'ed02ecd70849ff133e5fd219ef275baab095f3bac07a20223c93a40c153ab27b'},
    {'relativePath': 'Playscene Editor/Bird4.wav', 'size': 16788, 'sha256': '2fb432f5013aa95e949c8a6922dff8fe1f9424085002af8cd430b829eb788238'},
    {'relativePath': 'Playscene Editor/Bird5.wav', 'size': 5420, 'sha256': 'bbf75f47313b9b2e2b5b275fbdd7f16569c6a57e34385551fde8eeb3a8c1f7a8'},
    {'relativePath': 'Playscene Editor/Bird6.wav', 'size': 21804, 'sha256': 'ba29ee8231a5ad67704e5c2bf88f8e57a03f1efca8e8e053a823a7d8bb2eed0c'},
    {'relativePath': 'Playscene Editor/Bird7.wav', 'size': 13996, 'sha256': 'be1f1fb7a01f454846efdba19c5eadd15cc80f330993d3be018540b7ae8e8276'},
    {'relativePath': 'Playscene Editor/Calypso.wav', 'size': 192520, 'sha256': 'bb3a437d34e7ee482b3ee9de93960e7ab45cfc087d4e7815e1434ffe3f94e6be'},
    {'relativePath': 'Playscene Editor/desbird1.WAV', 'size': 49712, 'sha256': '2180a4392eace0f859ea6c1d403748a19e22e444ac5a746f73e717d82f324975'},
    {'relativePath': 'Playscene Editor/desbird2.WAV', 'size': 132136, 'sha256': 'eab348c74d2bae9e796e842084a99066ffedbac0d3186d3e476fb7d2eaf1eb9b'},
    {'relativePath': 'Playscene Editor/dh_angry01.wav', 'size': 4154, 'sha256': '92a595db928a7a620e210db312a7e58766a63dfeebbddc1a2677e20c4f961f06'},
    {'relativePath': 'Playscene Editor/dh_angry02.wav', 'size': 4320, 'sha256': 'cc5beda4a23ff12ae95c735e6340e7342bed776b5c21d6873b276e87e11bae71'},
    {'relativePath': 'Playscene Editor/dh_angry03.wav', 'size': 5452, 'sha256': 'a7676657d1826047e6a80400f3f32404cae03ee0d8bc82ebee1fec3a3d4418da'},
    {'relativePath': 'Playscene Editor/dh_angry04.wav', 'size': 7668, 'sha256': 'acc89b3bdef1e4bb76c781b5c4cb65561e8b4b97340d122b10cf73cb673a60c4'},
    {'relativePath': 'Playscene Editor/dh_angry05.wav', 'size': 5794, 'sha256': '11535a671a3dc1bba6cdbf6075b0cae0df5f2758a6b171c67568a7ffe5fa99e9'},
    {'relativePath': 'Playscene Editor/fo_sandycontact01.wav', 'size': 5692, 'sha256': 'c87a17b8bbc7c4b09f75a05228e511ff54d9ad84aee9c432598b26a884f62ff8'},
    {'relativePath': 'Playscene Editor/fo_sandycontact02.wav', 'size': 5692, 'sha256': '57cf4496d6335693a104afced7e4e0d50f55fb64ea020583d0e9848834c872e4'},
    {'relativePath': 'Playscene Editor/fo_sandycontact03.wav', 'size': 7228, 'sha256': '17c96cdc578750f85dc8064cf0f62483bdb7faae361e55b7fe47a864cd59c7fd'},
    {'relativePath': 'Playscene Editor/fo_sandycontact04.wav', 'size': 6204, 'sha256': '60c4d92474e95073082ddae0b7e2aa94d49c7e93f9f41a332bfdae3faf53f99d'},
    {'relativePath': 'Playscene Editor/fo_sandycontact05.wav', 'size': 6204, 'sha256': 'c9c03ac71da38ebefd802f00ba44e97fa1d988244fe1aff017acdeeedc678f4c'},
    {'relativePath': 'Playscene Editor/fo_sandycontact06.wav', 'size': 4668, 'sha256': '9a7696d07580b40aeadf5a5b70de13bed76785edefca2701001b2e1245b0049d'},
    {'relativePath': 'Playscene Editor/Loop 01.WAV', 'size': 88244, 'sha256': 'adf0d42d50c5f3298a739fb34ef268e39d9dcfe2ae3d1bb376ae0e5b6bbd2666'},
    {'relativePath': 'Playscene Editor/Loop 02.WAV', 'size': 88244, 'sha256': '32ba439bc7336cac18b9b1a249339361247cd0e5a79b7234ec7a5bf10ddcd44a'},
    {'relativePath': 'Playscene Editor/Loop 03.WAV', 'size': 88244, 'sha256': 'b827a1ba03f2fe63466de5a982f81bc5dfaec814cd2161cb5479b13259c014ba'},
    {'relativePath': 'Playscene Editor/Loop 04.WAV', 'size': 88244, 'sha256': 'e84132cd28c3ff9b6f9c76d252b4627eb93ba0c52f78d5b9a72b0fa4caa9ed7f'},
    {'relativePath': 'Playscene Editor/Loop 05.WAV', 'size': 88244, 'sha256': 'd42186fe85e60e0c2f0729403a7221d0f3f001db4c5c92aa614e61c4f23bbaba'},
    {'relativePath': 'Playscene Editor/Loop 06.WAV', 'size': 88244, 'sha256': '7021a73b76b7db48468aecad30719288143af1e9fcfbc8c26e1939f5eba79ab0'},
    {'relativePath': 'Playscene Editor/Loop 07.WAV', 'size': 88244, 'sha256': 'e9382f408d3e2df7621c3f9318fb33f8ed655666ffb3c4792911cd2690f78f96'},
    {'relativePath': 'Playscene Editor/Loop 08.WAV', 'size': 88244, 'sha256': '99e5c19332756ccb62f8b4ccf8931c4f53826a3e72c3a8a0f1fdd9cedac1501a'},
    {'relativePath': 'Playscene Editor/Ocean1.wav', 'size': 215692, 'sha256': '798bb7e684be2fcc932eea8356fd495cbd90cb42562c30740e91e39311d8c455'},
    {'relativePath': 'Playscene Editor/Ocean2.wav', 'size': 215692, 'sha256': '798bb7e684be2fcc932eea8356fd495cbd90cb42562c30740e91e39311d8c455'},
    {'relativePath': 'Playscene Editor/Ocean3.wav', 'size': 140563, 'sha256': '4b61efafa33a26caad24b18247609ee61052f9df6457f3cf6658daed538f2de7'},
    {'relativePath': 'Playscene Editor/Ocean4.wav', 'size': 198996, 'sha256': '7e21cf26a39a856cf8c204c2ab4870e89035dfd969ddec2de2d7c6888622ee2b'},
    {'relativePath': 'Playscene Editor/Ocean5.wav', 'size': 140563, 'sha256': '4b61efafa33a26caad24b18247609ee61052f9df6457f3cf6658daed538f2de7'},
    {'relativePath': 'Playscene Editor/Sandycontract.wav', 'size': 5692, 'sha256': 'c87a17b8bbc7c4b09f75a05228e511ff54d9ad84aee9c432598b26a884f62ff8'},
    {'relativePath': 'Playscene Editor/Seagulls1.wav', 'size': 43166, 'sha256': '60c3690e92ea4bdfe4867fcbb91875536593df2600b15aeffdb2087e0cbab5b8'},
    {'relativePath': 'Playscene Editor/Seagulls2.wav', 'size': 15548, 'sha256': 'a026e7f379383f2f1c81313997e6228d79c038ca1421694d98fc892e3155a88c'},
    {'relativePath': 'Playscene Editor/Water.wav', 'size': 253398, 'sha256': '822d14d5d2197e79554e3363c2a789534037fde81016a62bc852318df1ab75c4'},
    {'relativePath': 'Playscene Editor/Water2.wav', 'size': 114998, 'sha256': '03bddd03b94ce0cc08c6e94e253b936b352099f6b8d2f100aebb4f411db5d774'},
    {'relativePath': 'Playscene Editor/Water3.wav', 'size': 70016, 'sha256': 'de3cf614f20b33bbb21efdaac1c8e36f15aa92302b36f134ba0e5d66b1a6f38f'},
    {'relativePath': 'Playscene Editor/Wind1.wav', 'size': 442280, 'sha256': '8eda19020beb1ffbb5dfc12041037d4200a8709632198b1b4d413c476430bfca'},
    {'relativePath': 'Playscene Editor/Wind2.wav', 'size': 98508, 'sha256': 'f05ff9f8705d06ed637b646fa26cec5ff4c20b208ec97538b092fcf1076d9bb0'},
    {'relativePath': 'Playscene Editor/Wind3.wav', 'size': 324904, 'sha256': '4e4ab44a50f02bb36f3f20ec491901c174eb7128acedfd697ed1d0ab27728203'},
]


def native_editor_sound_file_sources(assets: AssetStore) -> list:
    """Verified loose Editor sound files for the client-owned mounted namespace."""
    result = []
    root = assets.resource_root.resolve()
    for row in FILE_INVENTORY:
        path = (root / row['relativePath']).resolve()
        if not path.is_relative_to(root):
            raise AssetError('Editor sound file escaped Resource root')
        try:
            data = path.read_bytes()
        except OSError as error:
            raise AssetError('Missing Editor sound file') from error
        if len(data) != row['size'] or sha256(data).hexdigest() != row['sha256']:
            raise AssetError('Editor sound file identity mismatch')
        result.append({'relativePath': row['relativePath'], 'encoded': base64.b64encode(data).decode('ascii')})
    return result
