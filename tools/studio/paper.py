"""Keep sources adjacent to the assertions they support."""
from . import text


def document(home, data):
    paper = {k: text(data[k]) for k in ("source", "title", "fact", "date", "disclosure")}
    return dict(mode="paper", paper=paper, elements=[])


ACTIONS = {"paper": document}
