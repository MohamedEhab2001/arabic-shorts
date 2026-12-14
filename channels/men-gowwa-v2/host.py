"""Generate Gahbaz's two recurring presenter scenes from the episode title."""
import json
import sys


def host_scenes(title):
    subject = title.rstrip(" ؟?")
    if not subject:
        raise ValueError("Supply an episode title")
    def scene(name, speech, caption, expression):
        return {"id": name, "say": {"egy": speech}, "caption": {"egy": caption},
                "presenter": True, "presenterPose": "explain",
                "character": {"expression": expression, "motion": "calm"},
                "headline": subject+"؟" if name == "host-intro" else "أشوفك بعديييين!"}
    return [
        scene("host-intro", f"أنا جَهْبَذ، وتعالى أقولّك {subject}.",
              f"أنا جهبذ، وتعالى أقولك {subject}.", "curious"),
        scene("host-outro", "بَسّ كِدَه، أَشُوفَك بَعْدِيييين!",
              "بس كده، أشوفك بعديييين!", "smile")
    ]


if __name__ == "__main__":
    print(json.dumps(host_scenes(sys.argv[1]), ensure_ascii=False, indent=2))
