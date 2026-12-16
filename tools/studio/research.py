"""Rank editorial proposals against supplied evidence, never forecast distribution."""
from statistics import median
from urllib.parse import urlparse
from collections import Counter
from . import number, text
from .strategy import current

WEIGHTS = dict(fit=20, curiosity=15, visual=15, novelty=15, demand=15, sharing=10, payoff=10)


def benchmark(item):
    url = urlparse(text(item["url"]))
    if url.scheme not in {"http", "https"} or not url.hostname:
        raise ValueError("Missing source URL")
    key = ("channel", "format", "language", "ageHours")
    number(item["ageHours"], 0.01)
    sample = [number(p["views"]) for p in item["previous"]
              if all(item[k] == p[k] for k in key) and p["published"] < item["published"]]
    baseline = median(sample) if sample else None
    return dict(url=item["url"], n=len(sample), baseline=baseline,
                multiple=number(item["views"]) / baseline if baseline else None)


def rank(home, data):
    profile = current(home)
    questions = Counter(" ".join(text(q).casefold().split()) for q in data.get("questions", []))
    ranked = []
    for idea in data["ideas"]:
        evidence = [benchmark(item) for item in idea["examples"]]
        score = sum(weight * number(idea["ratings"][k], 0, 5) / 5 for k, weight in WEIGHTS.items())
        eligible = (idea["pillar"] in profile["pillars"] and
                    not set(profile["exclusions"]).intersection(idea.get("tags", [])))
        sources = [text(s) for s in idea.get("references", [])]
        ranked.append(dict(title=text(idea["title"]), score=round(score, 2),
                           editorialReview=eligible and bool(sources), evidence=evidence,
                           independentChannels=len({x["channel"] for x in idea["examples"]}),
                           references=sources))
    ranked.sort(key=lambda x: (x["editorialReview"], x["score"]), reverse=True)
    return dict(revision=profile["revision"], ideas=ranked, recurringQuestions=questions.most_common())


ACTIONS = {"research": rank}
