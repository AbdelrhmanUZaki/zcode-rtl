# ZCode RTL

دعم النص العربي من اليمين للشمال في ZCode على لينكس.

[English](README.en.md)

تطبيق ZCode هو Electron ومفيهوش دعم RTL، والـ plugins بتاعته مش قادرة تعدّل
الواجهة. التول ده بيشغّل ZCode بفلاج الـ DevTools protocol ويحقن CSS/JS جوه
الـ renderer وقت التشغيل. ملفات التطبيق نفسها مش بتتعدّل، فالتحديثات مش بتلغي الحل.

## بيعمل إيه

- البلوكات العربية في الرسايل والـ lists والجداول والاقتباسات ورسايل المستخدم تاخد `dir="rtl"`.
- الـ composer يبقى RTL وهو فاضي ويتحوّل LTR أول ما تكتب إنجليزي.
- الكود (`pre` و`code`) يفضل LTR. النصوص الإنجليزية مش بتتأثر.
- أسئلة الـ AI التفاعلية (AskUserQuestion) بتاخد RTL برضه.
- البلوك العربي يبقى RTL لو أول حرف قوي فيه عربي، أو لو الكلمات العربية أكتر من اللاتينية (سطور بتبدأ باسم ملف إنجليزي مثلاً).

## المتطلبات

- لينكس، Node.js 22+، ZCode desktop (متجرب على 4.2.1)

## التثبيت

```bash
./install.sh
```

بيركّب `~/.local/share/zcode-rtl/`، و launcher في `~/.local/bin/zcode-rtl`،
و desktop entry override في `~/.local/share/applications/zcode.desktop`.

بعد كده اقفل ZCode بالكامل وافتحه تاني من قائمة التطبيقات (أو شغّل
`~/.local/bin/zcode-rtl`). أول تشغيل لازم يكون من الـ launcher عشان
`--remote-debugging-port=9223` يتفعّل.

خيارات: `ZCODE_BIN=/path/to/zcode ./install.sh`، `RTL_PORT=9224 ./install.sh`.

## الإزالة

```bash
./uninstall.sh
```

بعدها شغّل ZCode عادي.

## لو مش شغال

- اللوج: `~/.local/share/zcode-rtl/inject.log`
- اتأكد من البورت: `curl -s http://127.0.0.1:9223/json/list`
  → دوّر على target نوعه `page` وفي الـ URL بتاعه `renderer/index.html`.

## استخدامه مع Electron app تاني

1. شغّل التطبيق بـ `--remote-debugging-port=9223`.
2. هات URL النافذة: `curl -s http://127.0.0.1:9223/json/list`.
3. شغّل الـ daemon: `RTL_TARGET='<url-regex>' node daemon/inject.mjs`
   متغيرات البيئة في `daemon/inject.mjs`: `RTL_PORT`، `RTL_TARGET`، `RTL_EXCLUDE`، `RTL_SCRIPT`.
4. عدّل الـ selectors في أول `daemon/rtl-inject.js` (`MESSAGE_ROOTS`،
   `PLAIN_SELECTOR`، `EDITOR_SELECTOR`، `INPUT_SELECTOR`، `CODE_ROOTS`).
5. اعمل launcher زي `~/.local/bin/zcode-rtl`.

بيشتغل بس مع تطبيقات Electron؛ التطبيقات اللي مش Electron مش مدعومة.

## الأمان

طول ما التطبيق شغال بالـ launcher، Chromium بيسمع على `127.0.0.1:9223`.
أي برنامج على جهازك يقدر يتحكم في الـ renderer طول ما التطبيق مفتوح.
