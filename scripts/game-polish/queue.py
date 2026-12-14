"""Run after npm run build. Serialize polish sessions across linked worktrees."""
import argparse
import fcntl
from html.parser import HTMLParser
import json
from pathlib import Path
import subprocess
import time
import uuid

TRACKER = Path("docs/game-polish/GAME_POLISH_TRACKER.json")
PILOTS = ["last-signal", "fruit-merge", "voxel-golf", "snake", "factory-idle"]
ACTIVE = {"auditing", "in_progress", "visual_rework", "mobile_rework", "testing",
          "refinement", "ready_for_deployment"}
PASSES = list(range(1, 17))


class Catalog(HTMLParser):
    games = None

    def handle_starttag(self, tag, attrs):
        if tag == "body":
            self.games = json.loads(dict(attrs)["data-games"])


def write(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n")
    temp.replace(path)


def discover(data):
    catalog = Catalog()
    catalog.feed(Path("dist/games/index.html").read_text())
    assert catalog.games, "Build the site first"
    games = {g["gameId"]: g for g in data["games"]}
    for g in games.values():
        g["listed"] = False
        g["assignedSession"] = ""
    for listing in catalog.games:
        key = listing["id"]
        item = games.setdefault(key, dict(
            gameId=key, status="pending", priority=0, lastPolishedVersion="",
            lastReviewDate="", completedPasses=[], pendingPasses=PASSES,
            qualityBefore={}, qualityAfter={}, identifiedIssues=[],
            implementedImprovements=[], remainingIssues=[], manualFeedback=[],
            performanceBefore={}, performanceAfter={}, testResults={}, visualEvidence=[],
            deploymentStatus="unreviewed", productionVerification="", nextAction="Audit",
            history=[]))
        # Keep prior assessments visible when a catalog revision needs a new review.
        depth = item.setdefault("longevity", {})
        version = listing.get("version", "")
        if depth.get("reviewedVersion") != version or not depth:
            depth.update(status="pending", catalogEvidence=listing["description"][0],
                         nextAction="Assess genre, depth, time to exhaust and replay variety")
        depth.setdefault("evidence", [])
        item.update(listed=True, gameName=listing["title"], genre=listing["genre"][0],
                    currentVersion=listing.get("version", ""), assignedSession="")
    data["games"] = sorted(games.values(), key=lambda g: g["gameId"])


def priority(g):
    key = g["gameId"]
    return (g["status"] not in ACTIVE, PILOTS.index(key) if key in PILOTS else len(PILOTS),
            -g["priority"], bool(g["lastPolishedVersion"]), key)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["claim", "renew", "release", "sync"])
    parser.add_argument("token", nargs="?")
    parser.add_argument("--minutes", type=int, default=120)
    args = parser.parse_args()
    if args.minutes <= 0:
        parser.error("Use a positive lease duration")
    common = Path(subprocess.check_output(["git", "rev-parse", "--git-common-dir"], text=True).strip())
    lease = common / "game-polish.json"
    with (common / "game-polish.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        now = time.time()
        state = json.loads(lease.read_text()) if lease.exists() else {}
        live = state.get("expires", 0) > now
        if live and (args.command == "claim" or state["token"] != args.token):
            raise SystemExit("Busy until " + time.ctime(state["expires"]))
        if args.command in {"renew", "release"} and not live:
            raise SystemExit("Expired. Reclaim before editing")
        if args.command == "renew":
            state["expires"] = now + args.minutes * 60
            write(lease, state)
            return
        data = json.loads(TRACKER.read_text()) if TRACKER.exists() else {"schemaVersion": 1, "games": []}
        if args.command == "release":
            for g in data["games"]:
                if g["assignedSession"] == args.token:
                    g["assignedSession"] = ""
            write(TRACKER, data)
            lease.unlink()
            return
        discover(data)
        eligible = [g for g in data["games"] if g["listed"] and
                    g["status"] in ACTIVE | {"pending", "revisit_required"}]
        if eligible and args.command == "claim":
            item = min(eligible, key=priority)
            state = dict(token=uuid.uuid4().hex, game=item["gameId"], expires=now + args.minutes * 60)
            write(lease, state)
            if item["status"] not in ACTIVE:
                item["status"] = "auditing"
            live = True
            print(json.dumps(state))
        if live:
            for g in data["games"]:
                if g["gameId"] == state["game"]:
                    g["assignedSession"] = state["token"]
        write(TRACKER, data)
        print(sum(g["listed"] for g in data["games"]), "listed")


if __name__ == "__main__":
    main()
