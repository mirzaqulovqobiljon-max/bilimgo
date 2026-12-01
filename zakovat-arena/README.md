 # Zakovat Arena v0.2.0

7 arcade o‘yini va matematik arena. Node.js 22+. `npm run check`, `npm test`, `npm start`. Render uchun HOST=0.0.0.0. Sinov relizi: sessiyalar server xotirasida, akkaunt va multiplayer hali yo‘q. BilimGo main tarmog‘iga ta’sir qilmaydi.


## v0.8 — 3D o‘yinlarning mahalliy sinovi (deploy qilinmaydi)

Git va Node.js 24 LTS (kamida 24.15.0) kerak. Windows PowerShell / terminalda `zakovat-arena` papkasidan:

```powershell
npm run prepare:3d
npm run preview:3d
```

http://127.0.0.1:3080/ manzilini oching. Birinchi buyruq aniq commitlardagi 4 o‘yinni yuklaydi, o‘zbekcha matnlarni qo‘llaydi va lockfile bilan yig‘adi. Ikkinchi buyruq faqat mahalliy sinov serverini ishga tushiradi. Internet birinchi yig‘ish uchun kerak; tayyor o‘yinlar internetdan resurs yuklamasdan ishlashi uchun alohida mahalliy papka va CSP ishlatiladi. Netlify bilan hech qanday aloqa yo‘q.

Bitta o‘yinni yig‘ish: `npm run prepare:3d -- sky-isles` (yoki pocket-peak, domino-topple, tilt-maze). Telefonda LAN sinovi uchun `npm run preview:3d -- --lan` va kompyuter IP manzilining 3080-porti; HTTP orqali harakat sensori cheklanishi mumkin, Tilt Maze sensor ishlamasa ekran orqali boshqariladi.

`npm start` orqali asosiy saytni boshqa terminalda ishga tushirish mumkin (3000-port). 3D bo‘lim havolasi faqat mahalliy HTTP manzillarda chiqadi. 3080-port alohida origin: mavjud sessiya tokenlari uzatilmaydi. O‘yinlarning ichki natijalari faqat mashq uchun; XP, tanga va multiplayerga ulanmagan. Asl manbalar va litsenziyalar `preview-3d/games.json` va `third-party-licenses/` da. O‘zbekcha matnlar qisman tarjima qilingan, qolgan menyu matnlari keyingi ishda.

Yig‘ilmalar `.arena-3d/` ichida, Git va `public/` tashqarisida. Netlify ishlab turgan tarmoqqa merge qilinmaydi; avtomatik nashr yo‘q.
