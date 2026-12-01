<div align="center">

<img src="https://2clickconvert.pages.dev/2ClickConvert-logo.webp" alt="2 Click Convert logo" width="110" height="110">

# 2 Click Convert

**Free image converter. No ads. No sign up. Files never leave your browser.**

Convert WebP, PNG, JPG, AVIF, SVG, ICO and more in 2 clicks. Pick a format, select your images and download.

![Demo](https://img.shields.io/badge/DEMO-LIVE-ff8a00?style=for-the-badge)
![License](https://img.shields.io/badge/LICENSE-MIT-000000?style=for-the-badge)
![Dependencies](https://img.shields.io/badge/DEPENDENCIES-NONE-ff8a00?style=for-the-badge)
![Ads](https://img.shields.io/badge/ADS-ZERO-000000?style=for-the-badge)

[Live demo](https://2clickconvert.pages.dev/) · [Features](#features) · [Formats](#supported-formats) · [How it works](#how-it-works) · [Run locally](#run-locally) · [Deploy](#deploy) · [Contribute](#contribute)

</div>

---

## What is 2 Click Convert?

A free, static web app that converts images between popular formats directly in your browser. Nothing is uploaded, nothing is stored and there is no server involved.

Switch a WebP to PNG so it opens everywhere, turn a PNG into a lighter WebP for your website, or save an SVG logo as a PNG for a slide deck.

- **Live:** https://2clickconvert.pages.dev/
- **Developer:** [Azsolutionspro](https://azsolutionspro.pages.dev)

## Features

- Convert in 2 clicks: pick a format, select images, download
- Batch conversion of up to **100 images** at a time
- Drag and drop, file picker, or paste from the clipboard with `Ctrl + V`
- Quality slider (10% to 100%) for lossy formats
- ICO icon sizes: 16, 32, 48, 64, 128 and 256 px
- Download files one by one or everything as a single **ZIP**
- Works on phone, tablet and desktop
- 100% private: images never leave your device
- No ads, no sign up, no tracking of your files
- Zero dependencies and no build step needed to run the site

## Supported formats

**You can open:** 3FR, ARW, AVIF, BMP, CR2, CR3, CRW, DCR, DNG, EPS, ERF, FFF, GIF, HEIC, ICO, JFIF, JPG, MRW, NEF, ORF, PEF, PNG, PSD, RAF, RAW, RW2, SVG, TIFF, WEBP, X3F

**You can save as:** PNG, JPG, JFIF, WEBP, AVIF, GIF, BMP, TIFF, ICO, SVG, PSD, EPS

> **Good to know**
> - AVIF and ICO output depend on your browser support.
> - SVG output wraps your image inside an SVG file. It does not trace it into vector shapes.
> - JPG and BMP have no transparency, so transparent areas become white.
> - Animated GIFs are converted as a still image (first frame only).

## How it works

1. **Pick a format.** Choose PNG, JPG, WebP and so on, then adjust quality if the format allows it.
2. **Select your images.** Tap Select Images, drop files on the box, or paste a screenshot. Conversion starts straight away.
3. **Download.** Save each converted image, or grab everything in one ZIP.

The conversion runs entirely in your browser, so it is fast and your files stay private.

## Project structure

```
.
├── index.html          Home page with the converter
├── script.js           Converter logic
├── style.css           Styles
├── about/              About page
├── privacy/            Privacy policy
├── terms/              Terms of use
├── contact/            Contact page
├── webp-to-png/        Conversion landing pages (and more)
├── favicon.ico
├── og-image.png
├── site.webmanifest
├── LICENSE
└── README.md
```

## Run locally

No install needed. Any static server works:

```bash
git clone https://github.com/azsolutionspro/2clickconvert.git
cd 2clickconvert

# Option 1: Python
python -m http.server 8000

# Option 2: Node
npx serve .
```

Then open http://localhost:8000 in your browser.

## Deploy

The site is fully static, so it can be hosted anywhere. To deploy on **Cloudflare Pages**:

1. Push this repository to GitHub.
2. In Cloudflare, go to **Workers & Pages > Create > Pages > Connect to Git**.
3. Select the repository.
4. Set **Framework preset** to `None`, leave **Build command** empty and set **Build output directory** to `/` (or your site folder).
5. Click **Save and Deploy**.

## Contribute

Issues and pull requests are welcome.

1. Fork the repository
2. Create a branch: `git checkout -b my-feature`
3. Commit your changes: `git commit -m "Add my feature"`
4. Push and open a pull request

## License

Released under the [MIT License](LICENSE). Free to use, modify and distribute.

## Disclaimer

Conversion uses your browser, so results can differ slightly between browsers and devices. Very large images may fail on phones with limited memory. Please check your converted files before you use them.

---

<div align="center">

Made by [Azsolutionspro](https://azsolutionspro.pages.dev) · [2clickconvert.pages.dev](https://2clickconvert.pages.dev/)

</div>
