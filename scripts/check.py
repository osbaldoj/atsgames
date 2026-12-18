#!/usr/bin/env python3
"""Check public artifacts: local links, privacy boundary and no tracking/scripts."""
import json
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote
from localization import ROOT, legal_ready, localized_legal, output_path, validate_locales

MAX_VIDEO_BYTES = 8 * 1024 * 1024

class Links(HTMLParser):
    def __init__(self):
        super().__init__(); self.urls=[]; self.scripts=0; self.modules=[]; self.schema=[]; self.reading_schema=False
    def handle_starttag(self, tag, attrs):
        if tag == 'script':
            if len(attrs) == 2 and dict(attrs) == {'type': 'application/ld+json', 'id': 'page-schema'}:
                self.schema.append('')
                self.reading_schema = True
                return
            self.scripts += 1
            if dict(attrs).get('type') == 'module':
                self.modules.append(dict(attrs).get('src',''))
        for key,value in attrs:
            if key in ('href','src','poster') and value: self.urls.append(value)

    def handle_data(self,data):
        if self.reading_schema:
            self.schema[-1] += data
    def handle_endtag(self,tag):
        if tag == 'script':
            self.reading_schema=False

# Arcade entry documents may run their generated same-origin module.
ARCADE_HOMES = {Path(output_path(locale, 'index.html'))
                for locale in json.loads((ROOT / 'content/site.json').read_text())['locales']}


# A game-only page is allowed to load only its own versioned entry.
STANDALONE = {item['id'] for folder in json.loads((ROOT / 'arcade/releases.json').read_text())
              if (item := json.loads((ROOT / 'arcade' / folder / 'listing.json').read_text())).get('standalone')}

def allowed_scripts(parser, path):
    # Only the generated, non-executable JSON data block is permitted.
    if parser.schema:
        if len(parser.schema) != 1 or not (path.parts[0] == 'games' or path in ARCADE_HOMES):
            return False
        try:
            data=json.loads(parser.schema[0])
            if data['@context'] != 'https://schema.org' or not data['@graph']:
                return False
            if any(item['@type'] not in {'WebSite','VideoGame','CollectionPage','BreadcrumbList'} for item in data['@graph']):
                return False
        except (ValueError, TypeError, KeyError):
            return False
    if path == Path("meetings/index.html"):
        import re
        return parser.scripts == 1 and len(parser.modules) == 1 and bool(
            re.fullmatch(r"/meetings/app-[A-Z0-9]+[.]js", parser.modules[0]))
    if path.parts[0] == 'games' or path in ARCADE_HOMES:
        import re
        entry = 'main'
        if len(path.parts) == 4 and path.parts[2:] == ('play', 'index.html'):
            entry = path.parts[1]
            if entry not in STANDALONE: return False
        return parser.scripts == 1 and len(parser.modules) == 1 and bool(re.fullmatch(
            r'/games/bin/' + re.escape(entry) + r'-[A-Z0-9]+[.]js', parser.modules[0]))
    return parser.scripts == 0

def check(directory):
    errors=[]; pages=list(directory.rglob('*.html'))
    if not pages: errors.append('No HTML output')
    for page in pages:
        text=page.read_text(); parser=Links(); parser.feed(text)
        if not allowed_scripts(parser, page.relative_to(directory)): errors.append(f'{page}: unexpected scripts')
        if any(word in text for word in ('BORRADOR','PENDIENTE DE DEFINIR','[Your Name]','freevisitorcounters')):
            errors.append(f'{page}: unfinished or disallowed content')
        for url in parser.urls:
            parts=urlsplit(url)
            if parts.scheme or parts.netloc or not parts.path: continue
            target=(directory/unquote(parts.path).lstrip('/')) if parts.path.startswith('/') else page.parent/unquote(parts.path)
            if target.is_dir(): target=target/'index.html'
            if not target.exists(): errors.append(f'{page}: broken local link {url}')
    config=json.loads((ROOT/'content/site.json').read_text())
    validate_locales(config)
    for clip in (directory/'assets/video').glob('*.mp4'):
        if not 0 < clip.stat().st_size <= MAX_VIDEO_BYTES:
            errors.append(f'{clip}: video exceeds the {MAX_VIDEO_BYTES}-byte web asset budget')
    for locale in config['locales']:
        for app in config['apps']:
            if app.get('catalogOnly', False):
                if (directory / output_path(locale, app['id'])).exists():
                    errors.append(f'Unexpected detail pages for catalogue-only app: {app["id"]} ({locale["code"]})')
                continue
            legal, _ = localized_legal(app, locale['code'])
            if not legal_ready(legal):
                for name in ('privacy.html','terms.html'):
                    if (directory/output_path(locale, app['id']+'/'+name)).exists():
                        errors.append('Unfinished legal document published: '+name)
    if errors: raise SystemExit('\n'.join(errors))
    print(f'Checked {len(pages)} HTML pages: links, scoped modules, no unfinished policies.')

if __name__ == '__main__': check(ROOT/(sys.argv[1] if len(sys.argv)>1 else 'dist'))
