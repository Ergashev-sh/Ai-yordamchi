# Chibi Shaxsiy AI Yordamchi

Three.js + Gemini API asosidagi 3D AI yordamchi veb-ilova. Ilova GitHub ichidagi FBX qismlaridan bitta Anime Adventurer personajini avtomatik yig‘adi. Foydalanuvchidan alohida model yuklash talab qilinmaydi.

## Ishga tushirish

1. `Main/` papkasini loyiha sifatida oching.
2. `models/` papkasini o‘zgartirmang: personaj qismlari va ularga tegishli teksturalar shu yerda bo‘lishi kerak.
3. `index.html` faylini `file://` orqali emas, mahalliy HTTP server orqali oching:
   - VS Code'da Live Server kengaytmasidan foydalaning; yoki
   - terminalda `python -m http.server 8080` buyrug‘ini bajaring va `http://localhost:8080` manzilini oching.
4. ⚙️ sozlamalar bo‘limiga Gemini API kalitini kiriting. Kalit brauzer `localStorage`'ida saqlanadi.

## 3D personaj tuzilishi

`app.js` quyidagi FBX qismlarini bitta Three.js guruhiga yuklaydi:

- `SKM_M_BaseBody.fbx` — asosiy tana
- `SKM_M_AnimeAdventurer_Face.fbx` — yuz
- `SKM_M_AnimeAdventurer_Arms01.fbx` — qo‘llar
- `SKM_M_AnimeAdventurer_Chest01.fbx` — ko‘krak/tana kiyimi
- `SKM_M_AnimeAdventurer_Legs01.fbx` — oyoqlar
- `SKM_M_AnimeAdventurer_Scarf01.fbx` — sharf
- `SKM_M_AnimeAdventurer_Waist01.fbx` — bel qismi

`Chest02` va `Scarf02` fayllari alternativ variantlar bo‘lgani uchun bir vaqtda yuklanmaydi. Tashqi model faylini tanlash yoki yuklash interfeysi olib tashlangan.

FBX qismlari alohida armaturaga ega bo‘lsa, bir xil nomli suyaklar animatsiya vaqtida sinxronlashtiriladi. Yakuniy ko‘rinish FBX fayllaridagi geometriya, rig va teksturalarning o‘zaro mosligiga bog‘liq.

## Fayllar

- `index.html` — sahifa va Three.js import map
- `style.css` — interfeys dizayni
- `app.js` — 3D sahna, FBX personaj yig‘ilishi, animatsiya, Gemini chat va ovoz
- `models/` — FBX personaj qismlari va teksturalar

## Xususiyatlar

- `idle`, `walk`, `wave`, `happy`, `sleep` holatlari
- 45 soniya harakatsizlikdan keyin uyqu holati
- FBX armaturalaridagi mos suyaklarni sinxron animatsiya qilish
- Gemini javobidan animatsiya tegini aniqlash
- Brauzer TTS va mikrofon orqali nutqni aniqlash (brauzer qo‘llab-quvvatlashiga bog‘liq)
