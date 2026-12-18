"""The site's public address (PETZ_PUBLIC_URL), for link previews and the optional Petz feed.

A server-only setting: the game never receives it. A link preview (the card a chat or social application shows
for a pasted link) is made by a fetcher that does not run the page; many of them need og:image as a full address
and take og:url as the link's own address. The server cannot learn that address from a request: behind a proxy or
CDN it is reached under an internal name, and a Host header is the caller's to choose.
"""
import re
from html import escape

from server.shared.runtime_config import ENV_PATH, load_environment_values

KEYS = ('PETZ_PUBLIC_URL',)
# scheme://host[:port]: an ASCII host name (an international one in its xn-- form) or an IPv4 address.
LABEL = r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?'
ADDRESS = re.compile(rf'https?://((?:{LABEL}\.)*{LABEL})(?::([0-9]{{1,5}}))?')
# The link-preview pictures of web/petz/index.html that are site-relative paths, and where og:url goes (before og:image).
IMAGE = re.compile(rb'(<meta (?:property|name)="(?:og|twitter):image" content=")(/(?!/)[^"]*")')
IMAGE_TAG = re.compile(rb'(\s*)(<meta property="og:image" )')


def load_public_url(path=ENV_PATH, environ=None):
    """'' when unset or empty, else scheme://host[:port] in lower case without the trailing slash."""
    value = load_environment_values(KEYS, path, environ).get('PETZ_PUBLIC_URL', '').strip()
    if not value:
        return ''
    value = value.lower().removesuffix('/')
    match = ADDRESS.fullmatch(value)
    # No path: the game asks for /petz/app.js, /api/... and so can only be served from the root of its host.
    if not match or len(match[1]) > 253 or (match[2] is not None and not 0 < int(match[2]) < 65536):
        raise ValueError('PETZ_PUBLIC_URL must be the site\'s public address, http://host[:port] or https://host[:port], '
                         'with no path, user name, query or fragment')
    return value


def load_update_feed_url(path=ENV_PATH, environ=None):
    """The optional public frame endpoint is also an exact CSP source."""
    key = 'PETZ_UPDATE_FEED_URL'
    values = load_environment_values(('PETZ_UPDATE_FEED_ENABLED', key), path, environ)
    enabled = values.get('PETZ_UPDATE_FEED_ENABLED', 'false').strip().lower()
    if enabled not in ('true', 'false'):
        raise ValueError('PETZ_UPDATE_FEED_ENABLED must be true or false')
    if enabled == 'false':
        return ''
    url = values.get(key, '').strip()
    if not url:
        return ''
    origin, _, resource = url.removeprefix('https://').partition('/')
    address = ADDRESS.fullmatch('https://' + origin)
    if (not url.startswith('https://') or not address or len(address[1]) > 253
            or (address[2] and not 0 < int(address[2]) < 65536)
            or not re.fullmatch(r'[A-Za-z0-9._~-]+(?:/[A-Za-z0-9._~-]+)*', resource)
            or any(part in ('.', '..') for part in resource.split('/'))):
        raise ValueError(f'{key} must be an HTTPS frame URL with a path and no credentials, query or fragment')
    return url


def with_public_url(html, public_url, path='/'):
    """The entry page (bytes) with the public address in its link-preview tags; the same bytes without one.

    Site-relative og:image and twitter:image become full addresses and og:url (the page's address: the site's root,
    or the path the server gives the page) is added before og:image. The address is escaped for the attribute here,
    whatever load_public_url has already refused."""
    if not public_url:
        return html
    base = escape(public_url, quote=True).encode('utf-8')
    page = IMAGE.sub(lambda match: match[1] + base + match[2], html)
    return IMAGE_TAG.sub(lambda match: match[1] + b'<meta property="og:url" content="' + base + escape(path, quote=True).encode('utf-8') + b'">' + match[1] + match[2], page, count=1)
