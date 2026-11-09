"""Container readiness check using only the standard library."""
import json
from urllib.request import urlopen


def main():
    with urlopen('http://127.0.0.1:8081/api/health', timeout=3) as response:
        body = json.loads(response.read(4096))
    if body != {'status': 'ok', 'mode': 'native-browser'}:
        raise SystemExit('Unexpected game health response')


if __name__ == '__main__':
    main()
