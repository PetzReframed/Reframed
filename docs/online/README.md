# Petz Reframed Online

Choose **Petz Reframed Online** from the game chooser or open the [Windows launcher](desktop.md).
Sign in with Discord and join the Family Room. Eight people can play together.
Each player has a colored hand and a matching dot in the player list. There is no chat.

Choose **Upload a pet** to bring in one saved pet. Select any [custom files](pets.md)
it needs in the same dialog. Choose **Bring into room** to play with a pet you already
saved. Tapping any pet gives it a pat. You can drag either ball and release it to throw.
Right-drag your own pet to lift it, or choose **Pick up** and drag. Choose **Play** to
go back to petting and throwing.

**Put away** takes your pet out of play. **Leave room** frees your seat and puts your
pet away. **Delete** removes the stored pet and its files. The original upload stays
unchanged between visits. After seven days without signing in, the service deletes
the account record, pet, companion files and rendered poses.

## Run a room

1. Follow the [Docker setup](../setup/docker.md) for the image, writable data
   directory and external HTTPS proxy. Use one application container for this room.
2. Set up [Discord sign-in](discord.md). Without the three settings, the lobby
   page explains that sign-in is unavailable. The server continues to expire
   earlier uploads if an online database already exists.
3. Start the service with the [online network override](../../compose.online.yaml).
   It allows outbound HTTPS to Discord. The standard backend stays private and
   the published port stays on loopback.

```sh
docker compose -f compose.yaml -f compose.online.yaml up -d
```

Serve `/online/` and `/api/online/` on the same HTTPS origin. Forward cookies and
the browser's Origin header. Allow a 45 MiB request body for a pet and its companion
files after base64 encoding. Allow at least 30 seconds for uploads. Keep these routes
out of proxy caches. A room uses short HTTP requests, including about ten hand
updates per second per player.

The [service](../../server/online/lobby.py) stores one private bundle and a sprite
sheet per player under `/data/online`. The combined upload and sprite budget is
1 GiB. Leave extra disk space for SQLite metadata and transactions. The service
checks expiry at startup, on sign-in and every 30 seconds. Activity in a room does
not extend the seven-day period. Configure any external backups separately.

## How the room works

One [simulation](../../server/online/room.py) advances at 20 ticks per second.
The server decides which pet or toy a hand touches, who can lift it, where it
moves and when pets greet each other or chase a ball. A seat expires after 30
seconds without input or a heartbeat. The room resets when the last player leaves.

The [room exporter](../../tools/petz/online/room.mjs) reads the daytime Family
Room from the installed game bundle. The [pet renderer](../../tools/petz/online/render.mjs)
uses the game's breed data, poses, palette, textures and ball renderer. It renders
idle, walking, petting and held poses during upload. Only players in the room can
fetch the active pet sprites. The [client](../../web/online/online.js) interpolates
the server positions and draws the room. It has no access to another player's
pet file or resources.

Online has a smaller behavior set than single-player Petz. There is no aging,
breeding, training or audio playback. Server restarts clear sessions and the live
room. Saved uploads remain available after signing in again.
