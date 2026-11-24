"""Require an existing private GHCR destination before publishing approved assets."""
import argparse
import json
import os
import re
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import Request, urlopen


def package_endpoint(image, owner, owner_kind):
    if not isinstance(image, str) or not re.fullmatch(r'ghcr\.io/[a-z0-9][a-z0-9-]*/[a-z0-9][a-z0-9._/-]*', image):
        raise ValueError('Expected an untagged GHCR package name')
    namespace, package = image.removeprefix('ghcr.io/').split('/', 1)
    if namespace != owner.lower() or any(part in ('', '.', '..') for part in package.split('/')):
        raise ValueError('Prepared image must belong to this repository owner')
    if owner_kind not in ('Organization', 'User'):
        raise ValueError('Unknown repository owner type')
    scope = 'orgs' if owner_kind == 'Organization' else 'users'
    return f'https://api.github.com/{scope}/{quote(namespace)}/packages/container/{quote(package, safe="")}'


def require_private(image, owner, owner_kind, token, opener=urlopen, missing_ok=False):
    """The image when its package is a private container package; None for a package that does not exist yet, only
    with missing_ok (the publishing step then creates it). Every other answer raises."""
    endpoint = package_endpoint(image, owner, owner_kind)
    if not token:
        raise ValueError('A GitHub package token is required')
    request = Request(endpoint, headers={'Accept':'application/vnd.github+json', 'Authorization':'Bearer '+token,
        'X-GitHub-Api-Version':'2026-03-10', 'User-Agent':'Reframed-container-build'})
    try:
        with opener(request, timeout=20) as response:
            metadata = json.load(response)
    except HTTPError as error:
        if missing_ok and error.code == 404:
            return None
        raise
    if not isinstance(metadata, dict) or metadata.get('package_type') != 'container' or metadata.get('visibility') != 'private':
        raise ValueError('Prepared assets may only be published to an existing private container package')
    return image


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--image',required=True)
    parser.add_argument('--owner',required=True)
    parser.add_argument('--owner-kind',choices=('Organization','User'),required=True)
    parser.add_argument('--missing-ok',action='store_true',help='print "missing" when the package does not exist yet')
    args=parser.parse_args()
    found=require_private(args.image,args.owner,args.owner_kind,os.environ.get('GHCR_TOKEN',''),missing_ok=args.missing_ok)
    print('missing' if found is None else 'Private prepared-image destination verified')


if __name__=='__main__':main()
