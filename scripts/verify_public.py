#!/usr/bin/env python3
"""Compare public HTML with the approved build, including CDN-injected scripts."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import re
import hashlib
import json
from pathlib import Path
import urllib.request
from check import Links, check, allowed_scripts, ARCADE_HOMES
from localization import ROOT


def verify(page, directory, base_url):
    route = page.relative_to(directory).as_posix()
    route = route[:-10] if route.endswith('index.html') else route[:-5]
    url = base_url.rstrip('/') + '/' + route
    result = {'url': url}
    try:
        request = urllib.request.Request(url, headers={'User-Agent': 'ATSReleaseCheck/1.0'})
        with urllib.request.urlopen(request, timeout=20) as response:
            content = response.read()
            expected = page.read_bytes()
            if (route.startswith("games/") or page.relative_to(directory) in ARCADE_HOMES) and response.headers.get("X-Arcade-Naming") == "number-place":
                expected = re.sub(b"sudoku", b"Number Place", expected, flags=re.I)
                result["naming"] = "number-place"
            result.update(status=response.status, finalURL=response.url)
        parser = Links()
        parser.feed(content.decode('utf-8'))
        result.update(matchesBuild=content == expected, scripts=parser.scripts,
                      sha256=hashlib.sha256(content).hexdigest())
        result['passed'] = result['status'] == 200 and result['matchesBuild'] and allowed_scripts(parser, page.relative_to(directory))
    except Exception as error:
        result.update(passed=False, error=str(error))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', type=Path, default=ROOT/'dist')
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    check(args.directory)
    config = json.loads((ROOT/'content/site.json').read_text())
    pages = sorted(p for p in args.directory.rglob('*.html') if p.name != '404.html')
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(lambda page: verify(page, args.directory, config['domain']), pages))
    report = {'checkedAt': datetime.now(timezone.utc).isoformat(), 'pages': results}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2)+'\n')
    failures = [r for r in results if not r['passed']]
    print(f'Public pages: {len(results) - len(failures)}/{len(results)} match the approved build with approved scripts.')
    for result in failures:
        print(json.dumps(result))
    return bool(failures)


if __name__ == '__main__':
    raise SystemExit(main())
