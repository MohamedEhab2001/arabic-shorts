# Originality check: before / after on one topic (Bir Tawil)

Two scripts for the same topic, Bir Tawil (the land on the Egypt–Sudan border that no country claims). They are
scripts only (no shots drawn yet), to show what `tools/originality.py` asks for.

**before/**: written the way the old skill led to: a globe dive with a number, then fact after fact, three
Wikipedia pages, the usual "تابعنا عشان حكايات أكتر" and a "<fact> 😳 <name> #shorts" title.

    python3 tools/originality.py docs/originality-demo/before
    bir-tawil: originality
      note: no "arc" declared (one of ['comparison', 'countdown', 'journey', 'mystery_reveal', 'myth_bust', 'timeline', 'what_if']): declaring it helps vary the story shape
      note: compared with 6 recent episode(s): llivia, swimmers-cave, qattara, misr, gibraltar, suez
      PROBLEM: no hook type: add "editorial": {"hook": one of ['contrast', 'mystery', 'myth', 'number', 'question', 'scene']}
      PROBLEM: the last 3 episodes also open on a globe shot: open on something else
      PROBLEM: shot order g-m-m-s-m-m-g-m is 88% the same as 'gibraltar' (g-m-s-g-m-m-g-m): reorder or change shots
      PROBLEM: no angle of our own: add "editorial": {"angle": {"type": one of ['comparison', 'conclusion', 'egypt', 'viewer_question'], "scene": <id>, "note": ...}}
      PROBLEM: all sources are from one site: confirm the facts in at least one more
      PROBLEM: the follow call is word for word the same as in 5 recent episodes: keep the idea, vary the words (e.g. tie it to the next topic)
      PROBLEM: the title has the same shape ("😳 #") as 3 recent episodes: phrase it another way
      PROBLEM: script is 94 words: aim for 110-140 (about 54 s)
      8 problem(s): fix them before voicing

**after/**: the same facts with our own shape and angle:
- **Hook:** opens on a drawn moment (a man planting a flag in empty desert) instead of the globe.
- **Arc:** the story is a mystery and its reveal.
- **Angle:** the reason is Egypt's own choice. Taking Bir Tawil would mean giving up Halaib, which is about ten
  times bigger and on the Red Sea.
- **Ending:** it asks the viewer what they would do, with a follow call tied to the next border story.
- **Sources:** four, from three sites.

    python3 tools/originality.py docs/originality-demo/after
    bir-tawil: originality
      note: compared with 6 recent episode(s): llivia, swimmers-cave, qattara, misr, gibraltar, suez
      original enough
