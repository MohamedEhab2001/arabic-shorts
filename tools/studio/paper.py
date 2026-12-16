"""Attach attribution to each recreated document or dated milestone."""
from . import text


def document(home, data):
    paper = {k: text(data[k]) for k in ("source", "title", "fact", "date", "disclosure")}
    layout = data.get("layout", "press")
    if layout not in ("press", "file", "timeline"):
        raise ValueError("Unknown document layout")
    paper["layout"] = layout
    if layout == "timeline":
        events = data["events"]
        if not isinstance(events, list) or not 2 <= len(events) <= 4:
            raise ValueError("Provide two to four milestones")
        paper["events"] = [{k: text(event[k]) for k in ("date", "fact", "source")} for event in events]
    return dict(mode="paper", paper=paper, elements=[])


ACTIONS = {"paper": document}
