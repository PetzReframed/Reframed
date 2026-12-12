# New source modules unavailable until restart

Editing a running source checkout could make the game page import a JavaScript module that the server had never indexed. The entry module loaded, but a dependency returned HTTP 404 and the browser stopped before startup.

The [source server](../../../../server/shared/server.py) looks up newly added Petz and shared JavaScript modules when an import misses the startup index. The lookup checks each path component against the directory listing and accepts only JavaScript filenames. Reloading the game picks up the new imports. Release builds use their packaged routes.
