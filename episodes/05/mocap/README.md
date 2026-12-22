# توتا • اختبار تمثيل مدته 10 ثوانٍ

من جذر المشروع على برانش godot مع Godot 4.8 وFFmpeg على PATH أو GODOT_BIN لمكان Godot

    python episodes/05/mocap/render.py

النتيجة في episodes/05/renders/motion. ملف new.mp4 هو الاختبار وملف old.mp4 هو حركة الحلقة القديمة بنفس عدسات الاختبار. كل ملف 240 كادر صامت بسرعة 24 كادر في الثانية ومقاس 576×1024. استخدم --new أو --old لرندر نسخة واحدة، و--check للفحص من غير صور. السكريبت بيجهز مشروع مؤقت من أصول الحلقة الموجودة، ومش بيطلب أي مفتاح أو خدمة سحابية. مقارنة Kling المنفصلة استخدمت التوليد السابق ومش جزء من التشغيل المحلي.

## مصدر الحركة

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

MotionBuilder BVH conversion by Bruce Hahne. [CMU index and conversion notes](https://github.com/una-dinosauria/cmu-mocap/blob/09a07f54f3bbb58797325f009282d0b2048a2871/READMEFIRST.txt).

- 0–3 s. Hoba's guard and torso use CMU 79_73 (scared). Jump, Tota reaching, hand targets, facial acting and timing are directed in test.gd.
- 3–7 s. Tota uses 07_01 and Hoba uses 07_04. Individual cycles, corrected stance, ankle targets, a separate shoe pivot, head turns and expressions.
- 7–10 s. CMU 18_01 and 19_01 provide the approach and settling motion of two actors greeting with a handshake. The hug itself is keyframed with arm constraints, including the release. These are not recordings of a hug or a facial performance.

The old and new versions use the same scene times, lens and framing. The camera tracks at each pair's walking speed. Captions and the third actor in the shop are hidden in both. The first shot starts at episode time 0.06 s for the lid opening. The earlier Kling input started with the lid already ajar.

## Optional re-bake

Rendering uses the checked-in motion.json. For a re-bake, download the five BVH takes from [the pinned mirror](https://github.com/una-dinosauria/cmu-mocap/tree/09a07f54f3bbb58797325f009282d0b2048a2871/data) into one directory (007/07_01.bvh, 007/07_04.bvh, 079/79_73.bvh, 018/18_01.bvh, 019/19_01.bvh). From that directory run bake.py by full path with NumPy and SciPy installed. It reconstructs hierarchical joint positions and saves 24 fps samples beside the script. No raw BVH data or source videos are needed for playback.
