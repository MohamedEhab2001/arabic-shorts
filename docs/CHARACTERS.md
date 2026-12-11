# مكتبة الشخصيات: إزاي كل سكريبت يتحول لشخصيات ومشاهد

الشخصيات كلها مرسومة بالكود (SVG)، من غير صور جاهزة ولا ذكاء اصطناعي، فمفيش أي رخصة لطرف تالت.
كل شخصية "نوع" عام بلبس عصره، ومش صورة لشخص حقيقي بعينه.

![cast sheet](cast-sheet.png)

## الملفات

| الملف | فيه إيه |
|---|---|
| `engine/characters.js` | الهيكل نفسه: رأس ووش وشعر وأغطية رأس ولبس وإيدين ورجلين، و3 زوايا (`side` جنب، `front` قدام، `back` ضهر)، والحركات (`POSES`)، والأدوات (`PROPS`)، ومولّد الزحمة `crowd()` |
| `engine/cast.js` | قاموس الشخصيات الجاهزة (`CAST`). كل إدخال اسمه `الدور_الفترة` زي `fellah_1859` أو `speaker_1956` |
| `engine/sets.js` | الخلفيات (`SETS`): `desert_dawn` + `trench`، `canal_dusk` + `canal_bank` + `ship`، `palace_hall` + `desk`، `rally_night` + `rally_stage`، `strait_crossing` (مضيق جبل طارق الفجر، مراكب بشراع، والجبل على الشط التاني، 711) |
| `engine/illus.js` | المشاهد المرسومة: `dig`، `opening`، `shares`، `speech`، `stuck`، و`stage` (مشهد عام بيتبني من episode.json). النسخ القديمة بالـstickman موجودة باسم `dig_v1` و`opening_v1` و`speech_v1` |
| `tools/cast-sheet.js` | يرسم لوحة بكل الشخصيات للمراجعة |
| `tools/illus-frame.js` | يرسم فريم واحد من أي مشهد من غير متصفح |
| `tools/preview-scenes.js` | يعمل فيديو صامت سريع لمشاهد مرسومة (للمراجعة قبل الصوت) |

## الخطوات لكل حلقة جديدة

`python3 shorts.py check episodes/<id>` بيقولك بالظبط أنهي شخصية أو خلفية أو حركة أو أداة ناقصة قبل أي رندر.

1. **اقرا السكريبت مشهد مشهد** واكتب لكل مشهد تاريخي: مين موجود؟ في أنهي سنة وأنهي بلد؟ بيعملوا إيه؟ ماسكين إيه؟ فين (برّا، قصر، مركب، ميدان)؟
2. **اعمل جدول احتياجات** زي ده:

   | المشهد | الشخصيات | الحركة | الأدوات | الخلفية |
   |---|---|---|---|---|
   | الحفر 1859 | فلاحين، فلاحات، مهندس أوروبي، ريّس عمال | `dig`، `carry_head`، `point` | فاس، مقطف، خريطة، عصاية | `desert_dawn` + `trench` |
   | الافتتاح 1869 | أفندية، ضيوف أوروبيين، بحارة، فلاحين | `cheer`، `wave`، `clap` (من ضهرهم) | مفيش | `canal_dusk` + سفن + `canal_bank` |
   | بيع الأسهم 1875 | حاكم بطربوش، مسؤول إنجليزي | `hand_over`، `receive` | ورقة الأسهم، كيس فلوس | `palace_hall` + `desk` |
   | التأميم 1956 | خطيب، جمهور من الخمسينات | `speech`، `cheer`، `fist_pump` | منصة ومايكات | `rally_night` + `rally_stage` |

3. **دوّر في `engine/cast.js` الأول.** لو فيه نوع قريب استخدمه زي ما هو. الفلتر السهل: `tags` (البلد، العقد، الدور).
4. **لو ناقص شخصية:** انسخ أقرب إدخال وغيّر اللبس وغطا الراس ولون البشرة والوش. الاختيارات المتاحة:
   - `head.wear`: `turban` عمة، `taqiyah` طاقية، `tarboosh` طربوش، `top_hat` برنيطة عالية، `bowler`، `pith_helmet` خوذة استعمارية، `cap` كاب، `helmet` خوذة حديد مخروطية (و`wrap` لون لفة القماش حواليها)، `scarf` طرحة، `milaya` ملاية لف، `none`
   - `outfit.type`: `galabiya`، `milaya`، `dress`، `frock_coat` ردنجوت، `stambouli` استامبولي، `suit` بدلة، `shirt` قميص، `uniform` زي عسكري
   - `face`: `mustache` (`thick` / `handlebar`)، `beard` (`short` / `full`)، `whiskers` سوالف، `glasses`، `lines` تجاعيد
   - `palette` و`options`: ألوان وأغطية راس بديلة عشان نسخ الزحمة متبقاش شبه بعض
   - لو الشخصية للحلقة دي بس، حطها في `"cast"` جوه `episode.json` بدل `cast.js`.
5. **لو ناقص حركة أو أداة:** ضيفها في `POSES` أو `PROPS` في `engine/characters.js` (الأدوات الموجودة: فاس، كوريك، مقطف، خريطة، ورق، عصاية، عَلَم، كيس فلوس، ورمح `spear` وسيف `sword` وترس `shield`). الحركة بترجع زوايا المفاصل (0 = لتحت، 90 = لقدام)، والجسم بيلزق في الأرض لوحده.
6. **المشهد:** لو مشهد بسيط (خلفية + شخصيات + زحمة) اعمله من `episode.json` بالـ`stage` من غير كود:

   ```json
   {"type": "illus", "name": "stage", "in": 0, "out": 0.5,
    "set": "palace_hall",
    "actors": [
      {"cast": "khedive_1870s", "x": 300, "y": 1250, "scale": 1, "view": "side", "pose": "talk"},
      {"cast": "british_official_1875", "x": 780, "y": 1250, "scale": 1, "flip": -1, "pose": "idle",
       "prop": {"name": "scroll"}, "move": {"to": [700, 1250], "from_p": 0.2, "to_p": 0.6}}
    ],
    "crowd": {"cast": ["man_suit_1956", "woman_dress_1956"], "rows": [[1370, 0.7, 9]], "view": "back", "poses": ["cheer", "clap"], "seed": 3}}
   ```

   لو محتاج حركة متنسقة (حاجة بتتسلّم من إيد لإيد، سفن، ألعاب نارية) اكتب دالة جديدة في `engine/illus.js` زي `shares`.
7. **راجع بسرعة من غير صوت:**

   ```bash
   node tools/cast-sheet.js docs/cast-sheet.svg && rsvg-convert docs/cast-sheet.svg -o docs/cast-sheet.png
   node tools/illus-frame.js shares 0.5 1.0 /tmp/f.svg && rsvg-convert /tmp/f.svg -o /tmp/f.png
   node tools/preview-scenes.js plan.json preview.mp4     # plan.json: {"segments":[{"name":"dig","seconds":4}]}
   ```

   وبعدها `python3 shorts.py stills episodes/<id> --at ...` للصورة النهائية في المتصفح.

## قواعد

- الأحداث المهمة بين y≈220 و y≈1250. الكابشن عند y≈1360، والجزء اليمين تحت بيتغطّى بزراير الشورتس.
- الشخص اللي واقف أقرب (y أكبر) يترسم فوق، و`people()` في `illus.js` بيرتّب لوحده.
- اللبس يكون مناسب للعصر. لو مش متأكد من تفصيلة (علم، شعار، زي رسمي) سيبها عامة أحسن ما تبقى غلط.
- ممنوع نرسم شبه شخص حقيقي. الشخصيات الحقيقية تبان كنوع (حاكم، خطيب، مهندس) والاسم يجي في الكابشن.
- الألوان: البشرة من درجات مصرية ومتوسطية، والخطوط الخارجية بتتحسب لوحدها من لون كل جزء.

## الرسم بيشتغل إزاي

`CHAR.figure(spec, {x, y, scale, view, flip, pose, t, phase, speed, prop, k})` بترجع SVG.
`k` من 0 لـ1 بيتحكم في حركات زي `hand_over` و`receive` (الدراع مقفول ← ممدود).
`flip: -1` يخلي الشخصية تبص شمال. `prop.hand`: `"F"` الإيد اللي قدام، `"B"` اللي ورا، `"head"` فوق الراس (زي المقطف).
