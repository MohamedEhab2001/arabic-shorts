extends Node3D

const EXPECTED = {"Body": 50, "Pair": 15, "Face": 20, "Hand": 15,
    "Set": 5, "Prop": 50, "Camera": 15, "Light": 5, "Sound": 100}
const CONTACT = ["handshake", "fist_bump", "high_five", "low_five"]
var totals = {}
var seen = {}
var clips = {}
var plays = 0
var frames = 0

func _ready():
    call_deferred("verify")

func fail(reason):
    push_error(reason)
    get_tree().quit(1)

func verify():
    var data = JSON.parse_string(FileAccess.get_file_as_string("res://Core/catalog.json"))
    if not data is Array or data.size() != 275:
        return fail("Expected 275 catalog rows")
    for row in data:
        var path = "res://" + row.path
        if not EXPECTED.has(row.group) or seen.has(path) or FileAccess.get_sha256(path) != row.sha256:
            return fail("Invalid category, duplicate path or corrupt file " + path)
        seen[path] = true
        totals[row.group] = totals.get(row.group, 0) + 1
        var asset = load(path)
        if row.has("animation"):
            if not asset is AnimationLibrary or not asset.has_animation(row.id):
                return fail("Missing clip in " + path)
            clips[row.animation] = row
        elif row.group == "Sound":
            if not asset is AudioStreamWAV or asset.mix_rate != 48000 or asset.get_length() <= 0.01:
                return fail("Invalid WAV " + path)
        else:
            if not asset is PackedScene:
                return fail("Missing scene " + path)
            var scene = asset.instantiate()
            add_child(scene)
            var required = {"Camera":"Camera3D", "Light":"WorldEnvironment"}.get(row.group, "MeshInstance3D")
            if scene.find_children("*", required, true, false).is_empty():
                return fail("Missing " + required + " in " + path)
            for tag in scene.find_children("*", "Label3D", true, false):
                if tag.font == null or not tag.font.has_char(1605):
                    return fail("Missing Arabic font in " + path)
            scene.free()
    if totals != EXPECTED or clips.size() != 100:
        return fail("Unexpected counts " + str(totals))
    print(totals)
    for who in ["Hoba", "Tota", "Duo"]:
        if not test_rig(who):
            return fail("Playback failed on " + who)
    if plays != 185 or frames != 23841:
        return fail("Playback coverage changed")
    print("PLAYBACK ", plays, " FRAMES ", frames)
    print("CORE_OK 275")
    get_tree().quit()

func test_rig(who):
    var actor = load("res://Core/" + who + ".tscn").instantiate()
    add_child(actor)
    var player = actor.get_node("AnimationPlayer")
    var names = player.get_animation_list()
    if names.size() != (15 if who == "Duo" else 85):
        return false
    var nodes = actor.find_children("*", "Node3D", true, false)
    for key in names:
        if not clips.has(key):
            return false
        var row = clips[key]
        var clip = player.get_animation(key)
        if (row.group == "Pair") != (who == "Duo") or clip == null or clip.get_track_count() == 0:
            return false
        for j in clip.get_track_count():
            var path = clip.track_get_path(j)
            if not actor.has_node(NodePath(str(path.get_concatenated_names()))):
                return false
        var count = roundi(clip.length * row.fps) + 1
        if count != int(row.frames):
            return false
        player.play(key)
        for k in count:
            player.seek(k / float(row.fps), true)
            for node in nodes:
                if not node.global_transform.is_finite():
                    return false
            if row.id in CONTACT and abs(k - 32) <= 1:
                var a = actor.get_node("A/Body/ArmR/ElbowR/WristR").to_global(Vector3(0,-.112,0))
                var b = actor.get_node("B/Body/ArmL/ElbowL/WristL").to_global(Vector3(0,-.112,0))
                if abs(a.distance_to(b) - .158) > .005:
                    return false
            frames += 1
        plays += 1
    actor.free()
    return true
