# PDF Suite — All Solutions at One Place
**Developed by Jatin Mathur**

A complete, production-ready PDF toolkit that works 100% in the browser. No server uploads, no sign-ups, no fees.

---

## 📦 Project Structure

```
pdf-solution/
├── index.html          ← Main app (single-page)
├── css/
│   └── style.css       ← All styles (mobile-first)
├── js/
│   └── script.js       ← All tool logic (pdf-lib + jsPDF)
├── icons/
│   ├── icon-192.png    ← PWA icon (192×192)
│   └── icon-512.png    ← PWA icon (512×512)
├── manifest.json       ← PWA manifest
├── sw.js               ← Service Worker (offline support)
└── README.md           ← This file
```

---

## 🛠️ Features

| # | Tool | Description |
|---|------|-------------|
| 1 | **PDF Scanner** | Upload images → convert to PDF |
| 2 | **Merge PDFs** | Combine multiple PDFs into one |
| 3 | **Split PDF** | Split by pages or custom ranges |
| 4 | **Extract Pages** | Pick specific pages from a PDF |
| 5 | **Photos → PDF** | Multiple images to single PDF |
| 6 | **Compress PDF** | Reduce file size via re-encoding |
| 7 | **Rotate PDF** | Rotate pages 90°/180°/270° |
| 8 | **Add Watermark** | Stamp text on every page |
| 9 | **Protect PDF** | Add access notice with password |
| 10 | **Unlock PDF** | Remove owner-level restrictions |

---

## 🚀 Run Locally

### Option 1: Direct Open
Just open `index.html` in any modern browser.
> ⚠️ Service Worker (PWA) won't work with `file://` — use a local server for full PWA.

### Option 2: Python HTTP Server
```bash
cd pdf-solution
python3 -m http.server 8080
# Open http://localhost:8080
```

### Option 3: Node.js (npx serve)
```bash
cd pdf-solution
npx serve .
# Open the URL shown in terminal
```

### Option 4: VS Code Live Server
Install the **Live Server** extension → right-click `index.html` → "Open with Live Server"

---

## 🌐 Deploy to Web

### Netlify (Recommended)
1. Go to [netlify.com](https://netlify.com) → Login
2. Drag & drop the `pdf-solution/` folder onto the dashboard
3. Done — your app is live in seconds!

### GitHub Pages
1. Push the folder to a GitHub repo
2. Go to **Settings → Pages**
3. Set source to `main` branch, root `/`
4. Access at `https://yourusername.github.io/your-repo/`

### Vercel
```bash
npm install -g vercel
cd pdf-solution
vercel
```

---

## 📱 Android App (WebIntoApp)

1. Deploy the app to Netlify/GitHub Pages first
2. Visit [webintoapp.com](https://webintoapp.com)
3. Enter your hosted URL
4. Configure:
   - App Name: PDF Suite
   - Package: com.jatinmathur.pdfsuite
   - Enable: Fullscreen, Hardware Back Button
   - Permissions: Storage Read/Write
5. Generate & download APK

### WebView Tips for Android
- All features work in WebView (no server calls needed)
- Drag & drop is replaced by file picker on Android (works natively)
- Dark mode follows system preference automatically
- PWA install banner may appear on supported devices

---

## 🔧 Technical Notes

### Libraries Used
- **[pdf-lib](https://pdf-lib.js.org/)** v1.17.1 — Core PDF manipulation (merge, split, rotate, watermark)
- **[jsPDF](https://github.com/parallax/jsPDF)** v2.5.1 — Image/photo to PDF conversion
- **Google Fonts** — Syne (headings) + DM Sans (body)

### Browser Support
- Chrome 80+ ✅
- Firefox 75+ ✅
- Safari 14+ ✅
- Samsung Internet ✅
- WebView Android ✅

### Privacy
- **Zero server uploads** — all processing is local
- No cookies, no tracking, no analytics
- Files are created in-memory and downloaded directly

---

## 📝 License
MIT — Free to use, modify and distribute.

---

*PDF Suite — Developed with ❤️ by Jatin Mathur*