# AI Asset Editor

[Interface](README.md)

The desktop Petz editor lets a player connect an MCP client to a temporary workbench. A player can watch an asset change in the test pen before deciding whether to keep it.

## Implementation plan

1. Package the editor with desktop Petz. The web server, Docker image and other games have no editor bundle or listening endpoint.
2. Start a loopback server only when the player requests it. Give each session a fresh bearer token. Closing the window or stopping the session must revoke access.
3. Offer tools for inspecting game templates and making pets, breeds, toys, clothes, palettes and textures. Limit changes to supported data fields. Reopen the result with the game's readers.
4. Keep drafts in memory. Render from draft bytes in a separate pen and return a view of that pen to the client. The client cannot browse the computer or the player's saved pets.
5. Let the player choose which results to install or export. Keep built-in assets intact and provide a way back to them.

## Verification

Test the transport with a real loopback connection, including rejected requests and shutdown. Test asset round trips with generated data and the packaged templates. Test the boundary between preview and installation, and check the desktop payload separately from the web release.
