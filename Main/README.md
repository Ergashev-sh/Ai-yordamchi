# Chibi Shaxsiy AI Yordamchi

Three.js + Gemini API asosidagi 3D chibi AI yordamchi veb-ilova. Build qilish shart emas — to'g'ridan-to'g'ri brauzerda ishlaydi.

## Ishga tushirish

1. Bu papkani biror joyga ochib oling.
2. `models/` papkasiga o'zingizning `.glb` yoki `.vrm` faylingizni qo'yib, nomini `character.glb` yoki `character.vrm` qiling (ixtiyoriy — fayl bo'lmasa, ilova ochilganda yuklash tugmasini ko'rsatadi).
3. **Muhim:** fayllarni `file://` orqali to'g'ridan-to'g'ri ochib bo'lmaydi (CORS/module xatosi chiqadi). Mahalliy server kerak, masalan:
   - VS Code: "Live Server" kengaytmasi bilan `index.html`ni oching, yoki
   - Terminalda: `python3 -m http.server 8080` keyin brauzerda `http://localhost:8080` oching.
4. O'ng yuqoridagi ⚙️ sozlamalar tugmasini bosib, **Gemini API kalitingizni** kiriting (https://aistudio.google.com/apikey dan tekin olasiz). Kalit faqat brauzeringizning `localStorage`'ida saqlanadi.

## Chibi modelni qanday olish mumkin

Sizdagi rasmni (front/side/back reference sheet) quyidagi bepul xizmatlardan biriga yuklab, GLB formatda 3D modelga aylantiring:

- **Krea.ai** (krea.ai/apps/ai-3d-model-generator) — bepul akkaunt, kuniga ~4 ta generatsiya
- **Tripo3D** (tripo3d.ai) — bepul tarif bor, character sheet uchun yaxshi natija beradi, auto-rig imkoniyati ham bor
- **Meshy.ai** — bepul tarif bor

Yuklab olingan `.glb` faylni `models/character.glb` deb nomlab shu papkaga qo'ying, yoki ilovaning o'zidan "3D model yuklash" tugmasi orqali tanlang.

> Eslatma: agar model rigged (skeleton bilan) bo'lmasa, yurish/to'lqinlanish animatsiyalari ishlamasligi mumkin — ilova mavjud suyaklarni avtomatik qidiradi (Hips, Spine, Head, UpperArm, UpperLeg va h.k. nomlariga mos keladiganlarini), lekin topa olmasa faqat tana holati (pozitsiya/aylanish) bilan animatsiya qiladi.

## Fayllar

- `index.html` — asosiy sahifa
- `style.css` — qorong'u glassmorphism dizayn
- `app.js` — 3D sahna, animatsiya holat mashinasi, Gemini chat, TTS/STT
- `models/` — `.glb`/`.vrm` fayllaringiz shu yerga

## Xususiyatlar

- Holatlar: `idle`, `walk`, `wave`, `happy`, `sleep` (45 soniya harakatsizlikdan keyin avtomatik uxlab qoladi, Zzz effekti bilan)
- Har 3–5 soniyada avtomatik ko'z pirpiratish (VRM blendshape yoki GLB morph target orqali, topilsa)
- Gemini javobi oxiridagi `[tag]`ni frontend avtomatik o'qib, mos animatsiyani ishga tushiradi
- Brauzer TTS (`SpeechSynthesis`) orqali ovozli javob + taxminiy lip-sync (og'iz morph target/VRM "aa" ifodasi orqali)
- Mikrofon tugmasi (`SpeechRecognition`) orqali ovozli savol
- Xatoliklar (noto'g'ri API kalit, internet uzilishi, model topilmasligi) chiroyli toast bildirishnomalar bilan ko'rsatiladi
