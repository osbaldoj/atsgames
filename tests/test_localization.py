from html.parser import HTMLParser
from pathlib import Path
import sys
import unittest
import xml.etree.ElementTree as ET
from unittest.mock import patch
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import localization
from localization import ROOT, read_json, route, localized_legal, validate_locales, canonical_route


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.language = None
        self.links = []
        self.media = []
        self.feed(path.read_text())

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'html':
            self.language = attrs['lang']
        if tag in ('a', 'link'):
            self.links.append((tag, attrs))
        if tag in ('video', 'source', 'track'):
            self.media.append((tag, attrs))


class LocalizationTests(unittest.TestCase):
    def setUp(self):
        self.config = read_json(ROOT/'content/site.json')

    def test_default_language_and_existing_routes(self):
        en, es = self.config['locales']
        self.assertEqual(self.config['defaultLocale'], 'en')
        self.assertEqual(route(en), '/')
        self.assertEqual(route(es), '/es/')
        self.assertEqual(route(en, 'fotoswipe/index.html'), '/fotoswipe/')
        self.assertEqual(route(es, 'fotoswipe/index.html'), '/es/fotoswipe/')
        self.assertEqual(route(en, 'fotoswipe/privacy.html'), '/fotoswipe/privacy.html')
        self.assertEqual(canonical_route(es, 'fotoswipe/privacy.html'), '/es/fotoswipe/privacy')

    def test_home_studio_and_arcade_alias_are_indexed_once(self):
        root = ROOT / 'dist'
        site = self.config['domain']
        locations = [node.text for node in ET.parse(root / 'sitemap.xml').iterfind('.//{*}loc')]
        self.assertEqual(len(locations), len(set(locations)))
        self.assertNotIn(site + '/games/', locations)
        for locale in self.config['locales']:
            home = route(locale)
            studio = route(locale, self.config['studioPath'] + '/index.html')
            self.assertIn(site + home, locations)
            self.assertIn(site + studio, locations)
            entry = Page(root / localization.output_path(locale, 'index.html'))
            self.assertEqual(entry.language, locale['code'])
            self.assertIn(studio, [attrs['href'] for tag, attrs in entry.links if tag == 'a'])
            self.assertEqual([attrs['href'] for tag, attrs in entry.links if attrs.get('rel') == 'canonical'], [site + home])
            alternates = {attrs['hreflang']:attrs['href'] for tag,attrs in entry.links if attrs.get('rel') == 'alternate'}
            self.assertEqual(alternates, {'x-default':site + '/', **{
                loc['code']:site + route(loc) for loc in self.config['locales']
            }})
        self.assertEqual((root/'index.html').read_bytes(), (root/'games/index.html').read_bytes())
        manifest = read_json(root / 'games/app.webmanifest')
        self.assertEqual(manifest['start_url'], '/games/')
        self.assertEqual(manifest.get('scope', '/games/'), '/games/')

    def test_store_links_match_published_apps(self):
        def store_links(locale, slug):
            page = Page(ROOT / 'dist' / localization.output_path(locale, slug + '/index.html'))
            return [a['href'] for tag, a in page.links
                    if tag == 'a' and urlsplit(a['href']).hostname == 'apps.apple.com']

        published = {a['id']: 'https://apps.apple.com/app/id' + a['appStoreId']
                     for a in self.config['apps'] if 'appStoreId' in a}
        self.assertEqual(published['fotoswipe'], 'https://apps.apple.com/app/id6841862567')
        for locale in self.config['locales']:
            self.assertCountEqual(store_links(locale, self.config['studioPath']), published.values())
            for app in self.config['apps']:
                if not app.get('catalogOnly'):
                    target = published.get(app['id'])
                    self.assertEqual(store_links(locale, app['id']), [target] if target else [])

    def test_studio_steam_feature_and_local_captions(self):
        games = self.config['games']
        feature = next(g for g in games if g['id'] == 'lost-galaxy-survivors')
        self.assertEqual(feature['url'], 'https://store.steampowered.com/app/4019660/')
        for locale in self.config['locales']:
            slug = self.config['studioPath'] + '/index.html'
            path = ROOT / 'dist' / localization.output_path(locale, slug)
            page = Page(path)
            urls = [a['href'] for tag, a in page.links if tag == 'a']
            for game in games:
                self.assertEqual(game['url'] in urls, game.get('published', True))
            copy = read_json(ROOT / 'content' / locale['catalog'])['games'][feature['id']]
            for field in ('status', 'cta'):
                self.assertIn(copy[field], path.read_text())
            trailer = feature['trailer']
            video = next(a for tag, a in page.media if tag == 'video' and a['poster'] == trailer['poster'])
            self.assertIn('controls', video)
            self.assertIn('playsinline', video)
            self.assertNotIn('autoplay', video)
            self.assertEqual(video['preload'], 'none')
            self.assertIn(trailer['src'], [a['src'] for tag, a in page.media if tag == 'source'])
            tracks = [a for tag, a in page.media if tag == 'track' and a['src'] in trailer['captions'].values()]
            self.assertEqual({a['srclang']: a['src'] for a in tracks}, trailer['captions'])
            self.assertEqual([a['srclang'] for a in tracks if 'default' in a], [locale['code']])

    def test_changed_source_blocks_outdated_legal_translation(self):
        app = self.config['apps'][0]
        actual = localization.read_json
        def stale(path):
            data = actual(path)
            if path.name == 'fotoswipe-legal.en.json':
                data['sourceSHA256'] = 'old-revision'
            return data
        with patch.object(localization, 'read_json', side_effect=stale):
            with self.assertRaisesRegex(ValueError, 'source changed'):
                localized_legal(app, 'en')

    def test_missing_paragraph_blocks_legal_translation(self):
        app = self.config['apps'][0]
        actual = localization.read_json
        def incomplete(path):
            data = actual(path)
            if path.name == 'fotoswipe-legal.en.json':
                data['documents'][0]['sections'][0]['paragraphs'] = []
            return data
        with patch.object(localization, 'read_json', side_effect=incomplete):
            with self.assertRaisesRegex(ValueError, 'missing sections'):
                localized_legal(app, 'en')

    def test_missing_ui_copy_has_no_silent_language_fallback(self):
        actual = localization.read_json
        def incomplete(path):
            data = actual(path)
            if path.name == 'es.json':
                del data['ui']['help']
            return data
        with patch.object(localization, 'read_json', side_effect=incomplete):
            with self.assertRaisesRegex(ValueError, 'Incomplete catalog'):
                validate_locales(self.config)

    def test_language_switch_preserves_every_page_and_navigation_stays_local(self):
        manifest = read_json(ROOT/'build-manifest.json')
        locales = {l['code']: l for l in self.config['locales']}
        expected_per_locale = 2 + sum(
            1 + len(read_json(ROOT / 'content' / app['legalFile'])['documents'])
            for app in self.config['apps'] if not app.get('catalogOnly', False)
        )
        self.assertEqual(len(manifest['localizedPages']), expected_per_locale * len(locales))
        for entry in manifest['localizedPages']:
            with self.subTest(path=entry['path']):
                page = Page(ROOT/'dist'/entry['path'])
                self.assertEqual(page.language, entry['locale'])
                switches = [a for t,a in page.links if t == 'a' and 'hreflang' in a]
                self.assertEqual({a['hreflang'] for a in switches}, set(locales))
                for a in switches:
                    self.assertEqual(a['href'], route(locales[a['hreflang']], entry['logicalPath']))
                canonicals = [a['href'] for t,a in page.links if t == 'link' and a.get('rel') == 'canonical']
                self.assertEqual(canonicals, [entry['url']])
                alternates = [a for t,a in page.links if t == 'link' and a.get('rel') == 'alternate']
                self.assertEqual({a['hreflang'] for a in alternates}, {*locales, 'x-default'})
                for tag,a in page.links:
                    url = urlsplit(a.get('href', ''))
                    if tag != 'a' or url.scheme or 'hreflang' in a or not url.path or url.path.startswith('/assets/'):
                        continue
                    if url.path == route(locales[entry['locale']]):
                        self.assertEqual(url.query, 'lang=' + entry['locale'])
                        continue
                    self.assertEqual(url.path.startswith('/es/'), entry['locale'] == 'es', a)

    def test_legal_identity_and_retention_meaning_are_preserved(self):
        app = self.config['apps'][0]
        en, digest_en = localized_legal(app, 'en')
        es, digest_es = localized_legal(app, 'es')
        self.assertEqual(digest_en, digest_es)
        for field in ('operatorName', 'supportEmail', 'version', 'privacyURL', 'supportURL', 'eulaURL'):
            self.assertEqual(en[field], es[field])
        self.assertIn('12 months after the request is closed', en['supportRetention'])
        self.assertIn('12 meses desde el cierre', es['supportRetention'])

    def test_app_display_name_is_rendered_on_existing_public_routes(self):
        for app in self.config['apps']:
            for locale in self.config['locales']:
                routes = [self.config['studioPath'] + '/index.html']
                if not app.get('catalogOnly', False):
                    legal, _ = localized_legal(app, locale['code'])
                    routes.append(f'{app["id"]}/index.html')
                    routes.extend(f'{app["id"]}/{doc["id"]}.html' for doc in legal['documents'])
                for route_path in routes:
                    with self.subTest(app=app['id'], locale=locale['code'], path=route_path):
                        text = (ROOT / 'dist' / localization.output_path(locale, route_path)).read_text()
                        self.assertIn(app['name'], text)
                        self.assertNotIn('{{appName}}', text)

    def test_catalogue_only_app_has_a_localized_card_without_detail_pages(self):
        for app in self.config['apps']:
            if not app.get('catalogOnly', False):
                continue
            for locale in self.config['locales']:
                with self.subTest(app=app['id'], locale=locale['code']):
                    path = ROOT / 'dist' / localization.output_path(locale, self.config['studioPath'] + '/index.html')
                    text = path.read_text()
                    copy = read_json(ROOT / 'content' / locale['catalog'])['apps'][app['id']]
                    self.assertIn(f'id="{app["id"]}"', text)
                    self.assertIn(copy['status'], text)
                    self.assertIn(copy['description'], text)
                    self.assertFalse((ROOT / 'dist' / localization.output_path(locale, app['id'])).exists())

    def test_landing_uses_localized_media_with_user_controlled_playback(self):
        for app in self.config['apps']:
            if app.get('catalogOnly', False):
                continue
            for locale in self.config['locales']:
                with self.subTest(app=app['id'], locale=locale['code']):
                    path = localization.output_path(locale, f'{app["id"]}/index.html')
                    media = dict(Page(ROOT / 'dist' / path).media)
                    expected = app['media'][locale['code']]
                    self.assertEqual(media['video']['poster'], expected['poster'])
                    self.assertEqual(media['video']['preload'], 'metadata')
                    self.assertIn('controls', media['video'])
                    self.assertNotIn('autoplay', media['video'])
                    self.assertEqual(media['source']['src'], expected['video'])
                    self.assertEqual(media['track']['src'], expected['captions'])
                    self.assertEqual(media['track']['srclang'], locale['code'])


if __name__ == '__main__':
    unittest.main()
