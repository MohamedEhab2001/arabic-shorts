"""Append-only observations. All clocks are explicit UTC epoch seconds."""
from contextlib import closing, contextmanager
import json
import sqlite3
from . import number, text

WINDOWS = (1, 6, 24, 72, 168, 672)
FIELDS = {"views", "engaged", "shown", "stayed", "seconds", "percent",
          "shares", "subscribers", "likes", "comments", "saves", "cost", "renderSeconds"}


@contextmanager
def connect(home):
    path = home / "metrics.sqlite3"
    if path.is_symlink():
        raise ValueError("Invalid database path")
    with closing(sqlite3.connect(path)) as db, db:
        db.execute("""CREATE TABLE IF NOT EXISTS observations (
            platform TEXT, post TEXT, observed INTEGER, published INTEGER, payload TEXT,
            PRIMARY KEY(platform, post, observed))""")
        yield db


def ingest(home, data):
    rows = data["rows"]
    if not isinstance(rows, list) or not rows:
        raise ValueError("Empty import")
    count = 0
    with connect(home) as db:
        db.execute("BEGIN IMMEDIATE")
        for row in rows:
            key = tuple(text(row[k]) for k in ("platform", "post"))
            observed, published = (number(row[k]) for k in ("observed", "published"))
            if observed < published or not row["metrics"] or set(row["metrics"]) - FIELDS:
                raise ValueError("Invalid observation")
            for field, value in row["metrics"].items():
                if value is not None:
                    number(value, -1e12 if field == "subscribers" else 0,
                           100 if field == "stayed" else float("inf"))
            payload = json.dumps(row, allow_nan=False, sort_keys=True)
            prior = db.execute("SELECT published, payload FROM observations WHERE platform=? AND post=? LIMIT 1", key).fetchone()
            if prior and (published != prior[0] or row.get("revision") != json.loads(prior[1]).get("revision")):
                raise ValueError("Post identity changed")
            args = (*key, observed)
            existing = db.execute("SELECT payload FROM observations WHERE platform=? AND post=? AND observed=?", args).fetchone()
            if existing and existing[0] != payload:
                raise ValueError("Conflicting observation")
            if not existing:
                db.execute("INSERT INTO observations VALUES(?,?,?,?,?)", (*args, published, payload))
                count += 1
    return {"inserted": count}


def report(home, data):
    platform = text(data["platform"])
    posts = {}
    with connect(home) as db:
        for (payload,) in db.execute("SELECT payload FROM observations WHERE platform=? ORDER BY observed", (platform,)):
            row = json.loads(payload)
            post = row["post"]
            if data.get("post", post) != post:
                continue
            buckets = posts.setdefault(post, {str(h): None for h in WINDOWS})
            age = (row["observed"] - row["published"]) / 3600
            for h in WINDOWS:
                if h <= age <= h + min(2, h / 10) and buckets[str(h)] is None:
                    buckets[str(h)] = dict(row, ageHours=age)
    return posts


ACTIONS = {"ingest": ingest, "windows": report}
