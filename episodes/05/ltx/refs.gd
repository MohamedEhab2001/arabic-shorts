extends "res://tota.gd"

# One continuous angle per motion test. The dialogue and the episode cut stay untouched.
func run():
    caption.visible = false
    var args05 = OS.get_cmdline_user_args()
    var dest05 = args05[0]
    var dry = args05.size() > 1
    var specs = JSON.parse_string(FileAccess.get_file_as_string("res://shots.json"))
    for spec in specs:
        var path = dest05.path_join(spec.id)
        DirAccess.make_dir_recursive_absolute(path)
        for j in range(int(spec.seconds)*24+1):
            var elapsed = j / 24.0
            var t = spec.start + elapsed
            draw_time(t)
            match spec.id:
                "01-tomb":
                    shoot(71,Vector3(.19,1.116,.316),Vector3(.176,.243,4.84),.035*sin(PI*elapsed/3.))
                "02-alley":
                    var x05 = -4.3+.68*(t-cut.lines[11][0])
                    shoot(72,Vector3(x05,1.038,.261),Vector3(.972,.26,5.034))
                "03-hug":
                    h.root.visible = false
                    shoot(73,Vector3(-.11,1.124,.303),Vector3(-.26+.115*elapsed,.135,4.814),.125*smoothstep(0.,1.82,elapsed))
            if not cam.global_transform.is_finite():
                get_tree().quit(1)
                return
            if dry:continue
            await RenderingServer.frame_post_draw
            var frame05 = get_viewport().get_texture().get_image()
            if frame05.save_png(path.path_join("%04d.png"%j)) != OK:
                get_tree().quit(1)
                return
    print("REFS_OK")
    get_tree().quit()
