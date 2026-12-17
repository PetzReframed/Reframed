# Discord sign-in for Petz Online

Anyone with a Discord account can sign in from the lobby. The website and the
[Windows launcher](desktop.md) use the same HTTPS service. Finish sign-in in
the browser window that opened Discord so it can return the login cookie.

## Configure the host

1. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications).
2. Under OAuth2, register the lobby's public HTTPS origin followed by
   `/api/online/callback`. For a site at `https://lobby.example`, the full
   redirect is `https://lobby.example/api/online/callback`.
3. Set the following environment variables on the server and restart the service.

| Setting | Value |
| --- | --- |
| `PETZ_ONLINE_ORIGIN` | The public HTTPS origin, including any nonstandard port. Leave off the `/online/` path. |
| `DISCORD_CLIENT_ID` | The application's client ID. |
| `DISCORD_CLIENT_SECRET` | Its OAuth2 client secret. Keep it out of public configuration, images and desktop builds. |

Missing settings disable sign-in. Serve the lobby and its API on the configured
origin. Forward callback query parameters and preserve each `Set-Cookie` header
separately. Disable caching for login responses and exclude callback queries,
cookies and authorization headers from access logs, including proxy logs.

## What the server uses

The [sign-in handler](../../server/online/auth.py) follows Discord's
[authorization code flow](https://docs.discord.com/developers/topics/oauth2).
It requests only `identify`. Discord's
[current user endpoint](https://docs.discord.com/developers/resources/user#get-current-user)
provides the account ID, username and optional display name. No guild membership,
bot installation or email permission is required.

Each attempt has a ten-minute, single-use state bound to a secure browser
cookie. The server checks the issuer and uses a fresh S256 PKCE challenge as
advertised in [Discord's authorization server metadata](https://discord.com/.well-known/oauth-authorization-server).
Discord tokens are used only during sign-in. The browser receives a separate
random session ID in a `Secure`, `HttpOnly`, `SameSite=Lax` cookie.

The lobby identifies an account by a hash of the application ID and Discord
account ID. Players see a cleaned display name, with the username as a fallback.
Changing a display name or rotating the client secret keeps the same account
key. Switching to a different Discord application changes it.

Only a successful Discord sign-in records a new login time. A session expires
after seven days even if the player keeps using it. Logging out invalidates
that browser's session immediately. Sessions and pending login attempts live
in one server process, so a restart requires a fresh sign-in.

## Verification

The [authentication tests](../../tests/online/test_auth.py) replace Discord's
HTTPS transport. They exercise login, denied and replayed callbacks, session
expiry and logout. To check a deployment, sign in at `/online/`, verify that
the lobby displays the expected name, reload the page, then log out and reload
again. Check that denying Discord access also returns to the signed-out lobby.
