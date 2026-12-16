from pathlib import Path
import unittest

DIST = Path(__file__).resolve().parents[1] / "dist"


class MeetingsTest(unittest.TestCase):
    def test_direct_link_only(self):
        entry = DIST / "meetings" / "index.html"
        self.assertIn('name="robots" content="noindex,nofollow,noarchive"', entry.read_text())
        for page in [DIST / "sitemap.xml", DIST / "robots.txt", *DIST.rglob("*.html")]:
            if page != entry:
                self.assertNotIn("/meetings", page.read_text(), str(page))
