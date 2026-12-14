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
        collections = json.loads((ROOT / 'arcade/collections.json').read_text())
        for item in catalog + collections:
            target = '/games/' + item['id'] + '/'
            self.assertIn(target, paths)
            self.assertIn(f'href="{target}"', home)
