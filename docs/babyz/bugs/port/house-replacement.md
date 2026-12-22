# A house replacement could break the running game

Replacing a [hosted house](../../assets.md#offer-the-house-in-the-game-chooser) while the server was running could leave the browser asking for files the server did not serve. Removing the page during the replacement could interrupt the request entirely.

The [server](../../../../deploy/server.py) keeps the page, its assets and their HTTP validators in memory at startup. If a file with a prepared compressed copy changed or disappeared, the [compression check](../../../../deploy/compression.py) rejected that copy. The server then tried to read the current file from disk while still using the previous house’s asset list and validator.

The server now falls back to the original bytes in memory. A browser that refuses uncompressed data receives HTTP 406. Restart the server to load the replacement house.

The [HTTP tests](../../../../deploy/test_http_compression.py) replace the page or remove it and a script after startup. They check the original content and validators, cache revalidation and the refusal of uncompressed data.
