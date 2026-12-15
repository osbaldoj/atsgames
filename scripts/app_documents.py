"""Build standalone app documents independently of the studio catalogue languages."""
from html import escape
from string import Template
import re

from localization import ROOT, read_json


def build_documents(site, output):
    template = Template((ROOT / "templates/app-document.html").read_text())
    for source in sorted((ROOT / "content/app-documents").glob("*.json")):
        app = read_json(source)
        locales = app["locales"]
        for code, copy in locales.items():
            if not re.fullmatch("[a-z-]+", code) or copy["dir"] not in ("rtl", "ltr"):
                raise ValueError(f"Invalid language in {source}")
            for kind in ("support", "privacy"):
                document = copy[kind]
                path = f"{source.stem}/{code}/{kind}"
                target = output / path / "index.html"
                if target.exists():
                    raise ValueError(f"Document collision at {target}")
                links, alternates, sections = [], [], []
                for language, translation in locales.items():
                    lang = escape(translation["lang"])
                    url = f'/{source.stem}/{language}/{kind}/'
                    current = ' aria-current="page"' if language == code else ''
                    links.append(f'<a href="{url}" lang="{lang}" dir="auto"{current}>{escape(translation["name"])}</a>')
                    alternates.append(f'<link rel="alternate" hreflang="{lang}" href="{site["domain"]}{url}">')
                for key, (label, text) in document["sections"].items():
                    if not label.strip() or not text.strip():
                        raise ValueError(f"Missing translation at {path}/{key}")
                    extra = ""
                    if key == "ads":
                        extra = (f'<a href="https://policies.google.com/technologies/partner-sites?hl={code}">'
                                 f'{escape(copy["google"])} ↗</a> · <a href="https://policies.google.com/privacy?hl={code}">Google ↗</a>')
                    elif key == "choices":
                        separator = " ← " if copy["dir"] == "rtl" else " → "
                        extra = f'<strong>{escape(separator.join(copy["menu"]))}</strong>'
                    elif key in ("report", "contact"):
                        mail = escape(site["email"])
                        extra = f'<a class="email" dir="ltr" href="mailto:{mail}">{mail}</a>'
                    sections.append(f'<section id="{escape(key)}"><h2>{escape(label)}</h2><p>{escape(text)}</p>{extra}</section>')
                other = "support" if kind == "privacy" else "privacy"
                page = template.substitute(
                    title=escape(document["title"]), game=escape(copy.get("appTitle", app["title"])),
                    lang=escape(copy["lang"]), direction=copy["dir"], updated=escape(app["updated"]),
                    company=escape(site["company"]), canonical=f'{site["domain"]}/{path}/',
                    alternates="\n".join(alternates), languages="\n".join(links),
                    sections="\n".join(sections), other=escape(copy[other]["title"]),
                    address=f"/{source.stem}/{code}/{other}/")
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text(page)
