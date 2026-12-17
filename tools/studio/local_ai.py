"""Convert local script proposals to inert text. Never accept model-authored scene code."""
import json
from http.client import HTTPConnection

from . import text
from .actors import load


def propose(model, brief, port):
    if type(port) != int or not 1024 <= port <= 65535:
        raise ValueError("Invalid local port")
    prompt = 'Return only JSON {"lines":["spoken sentence", "..."]} in the requested language.'
    body = {"model": text(model), "stream": False, "max_tokens": 1200,
            "messages": [{"role": "system", "content": prompt},
                         {"role": "user", "content": text(brief)}]}
    conn = HTTPConnection("127.0.0.1", port, timeout=90)
    try:
        conn.request("POST", "/v1/chat/completions", json.dumps(body), {"Content-Type": "application/json"})
        response = conn.getresponse()
        if response.status != 200:
            raise ValueError(f"Local model returned HTTP {response.status}")
        data = response.read(131073)
        if len(data) > 131072:
            raise ValueError("Local response too large")
        result = json.loads(data)["choices"][0]["message"]["content"]
        return json.loads(result)["lines"]
    finally:
        conn.close()


def draft(home, request):
    actor = request.get("actor")
    if actor is not None:
        if set(actor) != {"id", "revision"}:
            raise ValueError("Expected a pinned actor")
        load(home, actor)
    lines = request.get("lines")
    if lines is None:
        lines = propose(request["model"], request["brief"], request.get("port", 11434))
    if not isinstance(lines, list) or not 1 <= len(lines) <= 24:
        raise ValueError("Supply 1–24 lines")
    scenes = []
    for i, line in enumerate(lines, 1):
        line = text(line)
        if len(line) > 320 or any(c in line for c in "<>\x00"):
            raise ValueError("Supply short plain-text lines")
        visual = dict(mode="actor", actor=actor) if actor else dict(mode="card", headline=line)
        scenes.append(dict(id=f"s{i}", say={"egy": line}, elements=[], **visual))
    return {"style": "mixed-scene", "scenes": scenes, "review_required": True}


ACTIONS = {"draft-local": draft}
