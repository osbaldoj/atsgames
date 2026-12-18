from html import unescape
from pathlib import Path
import json
import re
import unittest
from urllib.parse import urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'


class CatalogMetadataTests(unittest.TestCase):
    def test_indexable_catalog(self):
        entries = ElementTree.parse(DIST / 'sitemap.xml').iterfind('.//{*}loc')
        titles = set()
        paths = set()
        for entry in entries:
            path = urlsplit(entry.text).path
            if path not in ('/', '/es/') and not path.startswith('/games/'):
                continue
            with self.subTest(path=path):
                page = (DIST / path.lstrip('/') / 'index.html').read_text()
                head = page.split('</head>')[0]
                title = re.search(r'<title>(.*?)</title>', head)[1]
                self.assertNotIn(title, titles)
                titles.add(title)
                paths.add(path)
                self.assertIn('ATS Games', title)
                self.assertIn(f'rel="canonical" href="{entry.text}"', head)
                meta = dict(re.findall(r'<meta (?:name|property)="([^"]+)" content="([^"]+)"', head))
                self.assertEqual(meta['og:url'], entry.text)
                self.assertEqual(meta['twitter:site'], '@ATSGamesStudio')
                self.assertEqual(meta['og:image'], meta['twitter:image'])
                self.assertTrue((DIST / urlsplit(meta['og:image']).path.lstrip('/')).is_file())
                for prefix in ('twitter:', 'og:'):
                    self.assertEqual(meta[prefix + 'title'], title)
                    self.assertEqual(meta[prefix + 'description'], meta['description'])
        home = (DIST / 'index.html').read_text()
        catalog = json.loads(unescape(re.search(r"data-games='([^']+)'", home)[1]))
        self.assertIn(f'{len(catalog)} Free Browser Games', home)
        for entry in (home, (DIST / 'es/index.html').read_text()):
            initial = entry.split('<main>')[1].split('</main>')[0]
            self.assertIn('class="cosmos"', initial)
            self.assertNotIn('<ul>', initial)
            self.assertEqual(initial.count('class="poster"'), len(catalog))
            self.assertIn('rel="modulepreload"', entry)
        collections = json.loads((ROOT / 'arcade/collections.json').read_text())
        for item in catalog + collections:
            target = '/games/' + item['id'] + '/'
            self.assertIn(target, paths)
            self.assertIn(f'href="{target}"', home)
            self.assertIn(target + 'es/', paths)
        hub_ids = {item['id'] for item in collections}
        for path in sorted(paths):
            with self.subTest(path=path):
                page = (DIST / path.lstrip('/') / 'index.html').read_text()
                head = page.split('</head>')[0]
                locale = 'es' if path.endswith('/es/') else 'en'
                self.assertIn(f'<html lang="{locale}">', head)
                self.assertNotIn('noindex', head)
                alternates = dict(re.findall(r'hreflang="([^"]+)" href="([^"]+)"', head))
                self.assertEqual(set(alternates), {'en', 'es', 'x-default'})
                self.assertEqual(alternates['x-default'], alternates['en'])
                english = path[:-3] if locale == 'es' else path
                for code, target in [('en', english), ('es', english + 'es/')]:
                    self.assertIn(target, paths)
                    self.assertEqual(urlsplit(alternates[code]).path, target)
                graph = json.loads(re.search(r'id="page-schema">(.+?)</script>', head)[1])['@graph']
                entity = graph[0]
                self.assertEqual(entity['url'], alternates[locale])
                self.assertEqual(entity['inLanguage'], locale)
                self.assertEqual(entity['description'], unescape(re.search(
                    r'name="description" content="([^"]+)"', head)[1]))
                if english == '/':
                    self.assertEqual(entity['@type'], 'WebSite')
                    continue
                expected = 'CollectionPage' if path.split('/')[2] in hub_ids else 'VideoGame'
                self.assertEqual(entity['@type'], expected)
                self.assertEqual(graph[1]['@type'], 'BreadcrumbList')
                self.assertEqual([urlsplit(step['item']).path for step in graph[1]['itemListElement']],
                                 ['/es/' if locale == 'es' else '/', path])
                if expected == 'VideoGame':
                    self.assertIn('Cómo jugar' if locale == 'es' else 'How to play', page.split('<main>')[1])
        hidden = json.loads((ROOT / 'arcade/catalog/visibility.json').read_text())['unlisted']
        for slug in hidden:
            self.assertNotIn('/games/' + slug + '/', paths)
            self.assertNotIn('/games/' + slug + '/es/', paths)
            self.assertIn('noindex', (DIST / 'games' / slug / 'index.html').read_text().split('</head>')[0])
