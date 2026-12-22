# توتا وهوبا | مكتبة الإنتاج الأساسية

الحزمة تحتوي على ٢٧٥ أصلًا في تسع فئات. ملفات الشخصيتين والثنائي ومشاهد التشغيل والفهرس ملفات مساعدة خارج العد. لم يتغير كود المحرك. المشروع مستقل داخل godot/library. شغّل build.py من تعليمات README قبل فتح المشروع.

## التشغيل في Godot 4.8

1. لو بتنقل المكتبة لمشروع تاني، انسخ مجلد Core بكامل محتوياته إلى جذر مشروع Godot ليصبح مساره res://Core/. اترك Godot يستورد الصوت.
2. افتح Core/Hoba.tscn أو Core/Tota.tscn واختر AnimationPlayer. مثال لتشغيل حركة فردية هو Body_walk/walk. افتح Core/Duo.tscn واختر Pair_handshake/handshake للثنائي. الملفات بداخل Rigs هي المجسمات الخام بأسماء عقد موحدة.
3. استخدم ملف catalog.json للوصول إلى كل أصل. خاصية animation هي اسم التشغيل في المشهد المجهّز. كل ملف res مكتبة AnimationLibrary فيها حركة واحدة، ويمكن إضافتها يدويًا إلى AnimationPlayer له نفس أسماء العقد.
4. حركات الجسم محلية في مكانها. حرّك جذر الشخصية في المشهد للمشي والجري. أضف المقاعد وأدوات الأكل والشرب واضبط موضع اليد حسب الأداة. مسارات اليد تشمل الكتف والكوع والرسغ وتحتاج تنسيقًا مع حركة الجسم. الكف قطعة واحدة. تراعي تعبيرات الوجه شكل الشخصية وتتضمن الفم، فراجع تعارضها مع مزامنة الكلام. شغّل كل مسار مستقلًا أولًا وأعد الشخصية للوضع المرجعي عند الانتقال بين المسارات ذات الأجزاء المختلفة.
5. للثنائي حرّك الجذر Duo مع الحفاظ على المواضع النسبية لـ A وB. التلامس مضبوط على حجم الريجين المرفقين. تحية القبضة والكف والمصافحة تختلف في الارتفاع والتوقيت والتقارب، ولا تحاكي ثني الأصابع.
6. أضف مشهدًا من Set ثم إعدادًا واحدًا من Light وكاميرا من Camera. فعّل عقدة Lens داخل الكاميرا. عند استخدام WorldEnvironment موجود تجنب تشغيل اتنين في نفس العالم. الكاميرات مبدئية حول نقطة الأصل. تفصيلات الهاتف والدفتر والساعة تستخدم على الترتيب المواضع التالية (x,y,z) بالمتر.
   - phone  (-0.098, 1.096, 0.155)
   - book   (0.012, 1.083, 0.512)
   - clock  (0, 1.245, -0.26)
7. مجلد Sound يحتوي على ١٠٠ ملف WAV أحادي ٤٨ كيلوهرتز، منها ٩٦ مؤثرًا مصممًا بالتوليد الإجرائي المحلي و٤ من أدوات المشروع. اضبط المستوى والتوقيت في المكس. المؤثرات تقريب فني للأصوات وليست تسجيلات ميدانية.

## حدود الاختبار

أُعيد فتح الحزمة في مشروع نظيف مع Godot 4.8. كل الحركات اختُبرت عبر AnimationPlayer بسرعة ٢٤ فريمًا في الثانية. عينات المعاينة مرسومة من بيانات المجسمات وتحويلاتها عبر OpenGL خارجي، والفيديو بمعدل ١٢ فريمًا في الثانية. النصوص والإضاءة والظلال والخامات في المعاينات لا تمثل الرندر النهائي داخل Godot. المعاينات لا تشمل تركيب الأدوات أو حركة الكاميرا أثناء اللقطة. ملفات الصوت خضعت لفحص تقني وليس لاعتماد سمعي نهائي. شغّل build.py --check لإعادة الفحص.

## Provenance

Project baseline: MohamedEhab2001/arabic-shorts, godot, 30f47cc1ab0d9b8ecbdd084fb301d5244bf82782.
Rig shapes, sets and extracted props use episodes/03/art.gd, episodes/03/bike/main.gd, episodes/04/main.gd, episodes/05/main.gd and godot/shared/{clock_shop,shop_props}.gd.
Base cameras use godot/shared/coverage.gd. Lighting A/B/C comes from episodes/03/bike/main.gd. Original prop, pose, camera and lighting additions are marked Studio in the catalog.
Motion retargeting uses the existing episodes/05/mocap/test.gd workflow. The new CMU clips came from Tota-Acting-01. Episode 05 clips are separately annotated with their source takes. No raw BVH recordings are included.

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
MotionBuilder BVH conversion by Bruce Hahne.
https://github.com/una-dinosauria/cmu-mocap/tree/09a07f54f3bbb58797325f009282d0b2048a2871/data

Noto Sans Arabic licensing is in OFL.txt. See godot/shared/OFL.txt in the source tree. Keep attribution with the project. CMU recordings may not be resold directly, including in converted form. See https://mocap.cs.cmu.edu/
