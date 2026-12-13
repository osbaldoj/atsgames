"""Read the local build and editorial matrix. Never contact a visitor or a service."""
import argparse
import html
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "dist"
OUT = ROOT / "arcade-results" / "review"
METRICS = {"early_exit", "d7", "positive", "open_rate", "unresolved"}


def catalog():
    page = (SITE / "games/index.html").read_text()
    payload = re.search(r"data-games='([^']+)'", page)
    if not payload:
        raise ValueError("Missing game catalog")
    games = json.loads(html.unescape(payload[1]))
    ids = [game["id"] for game in games]
    if not games or len(ids) != len(set(ids)):
        raise ValueError("Empty catalog or duplicate route")
    return {game["id"]: game for game in games}


def audit(games):
    sitemap = (SITE / "sitemap.xml").read_text()
    for key, game in games.items():
        path = f"/games/{key}/"
        page = (SITE / path[1:] / "index.html").read_text()
        for marker in [f'rel="canonical" href="https://atsgames.com{path}"', 'name="description"', 'property="og:image"']:
            if marker not in page:
                raise ValueError(f"{key} missing {marker}")
        if f"{path}</loc>" not in sitemap:
            raise ValueError("Missing sitemap entry " + key)
        for asset in [game["url"], game["preview"], "/games/art/" + game["thumbnail"]]:
            if not asset or not (SITE / asset.lstrip("/")).stat().st_size:
                raise ValueError("Missing asset for " + key)
        if not game["readySelector"] or not all(game["description"]):
            raise ValueError("Missing copy or QA selector " + key)


def scores(games):
    document = (ROOT / "docs/GAME_QUALITY_MATRIX.md").read_text()
    rows = re.findall(r"^\| ([a-z0-9-]+) \| [^|]+ \| ([0-9.]+) [SABCD] \| (.+) \|$", document, re.M)
    index = {key: (float(score), note) for key, score, note in rows}
    if len(index) != len(rows) or index.keys() != games.keys():
        raise ValueError("Review coverage differs from catalog " + str(index.keys() ^ games.keys()))
    return index


def signals(path, games, minimum):
    """Only accept explicitly supplied, paired aggregates for compatible windows."""
    if path is None:
        return ["Sin datos de jugadores. Prioridad editorial y técnica."]
    rows = json.loads(path.read_text())
    flags = []
    for row in rows:
        if set(row) != {"game", "metric", "current", "previous", "n", "prior_n"}:
            raise ValueError("Pass aggregates only")
        key, metric = row["game"], row["metric"]
        if key not in games or metric not in METRICS:
            raise ValueError("Unknown game or metric")
        x, y = row["current"], row["previous"]
        if not all(type(v) is int and v >= 0 for v in (row["n"], row["prior_n"])):
            raise ValueError("Invalid cohort")
        if metric == "unresolved":
            if not all(type(v) is int and v >= 0 for v in (x, y)):
                raise ValueError("Invalid report count")
            if x:
                flags.append(f"{key} · {x} informes por resolver")
            continue
        if not all(type(v) in (float, int) and 0 <= v <= 1 for v in (x, y)):
            raise ValueError("Expected rates between zero and one")
        if min(row["n"], row["prior_n"]) < minimum:
            flags.append(f"{key} · {metric} sin base suficiente")
        elif (x > y if metric == "early_exit" else x < y):
            flags.append(f"{key} · revisar {metric} ({y:.1%} → {x:.1%})")
    return flags or ["Sin señales adversas en las filas suministradas."]


def regressions(files, games):
    def load(path):
        data = json.loads(path.read_text())
        if data["errors"] or any(r["layout"] or not r["muted"] or not 0 < r["audio"] < 1 for r in data["results"]):
            raise ValueError("QA problems in " + str(path))
        return {r["id"]: r["ms"] for r in data["results"]}
    old, new = map(load, files)
    if new.keys() != games.keys() or old.keys() - new.keys():
        raise ValueError("Incomplete matrix or removed games")
    return [f"{k} · repetir apertura aislada ({v} → {new[k]} ms)"
            for k, v in old.items() if new[k] > v * 1.25 and new[k] - v > 100]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["health", "review", "portfolio"])
    parser.add_argument("--aggregates", type=Path)
    parser.add_argument("--minimum", type=int, default=100)
    parser.add_argument("--compare", nargs=2, type=Path)
    args = parser.parse_args()
    if args.minimum < 1:
        parser.error("Minimum must be positive")
    games = catalog()
    audit(games)
    lines = [f"# ATS Arcade · {args.mode}", "", f"{len(games)} fichas verificadas.", ""]
    if args.mode != "health":
        ratings = scores(games)
        lines += signals(args.aggregates, games, args.minimum)
        if args.compare:
            lines += regressions(args.compare, games)
        lines += ["", "## Selección editorial" if args.mode == "portfolio" else "## Prioridades de revisión", ""]
        order = sorted(ratings, key=lambda k: ratings[k][0], reverse=args.mode == "portfolio")
        lines += [f"- {k} · {ratings[k][0]:.1f} · {ratings[k][1]}" for k in order]
    OUT.mkdir(parents=True, exist_ok=True)
    report = OUT / (args.mode + ".md")
    report.write_text("\n".join(lines) + "\n")
    print(len(games), "OK", report)


if __name__ == "__main__":
    main()
