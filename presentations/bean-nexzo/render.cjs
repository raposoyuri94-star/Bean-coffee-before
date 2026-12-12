/* Rebuild with: node presentations/bean-nexzo/render.cjs [--preview] */
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL, fileURLToPath } = require('node:url');
const { chromium } = require(path.resolve(__dirname, '../../my-react-app/node_modules/playwright'));

async function main() {
  const browser = await chromium.launch({ headless: true, ...(process.env.BEAN_CHROME ? { executablePath: process.env.BEAN_CHROME } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 1.5 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(pathToFileURL(path.join(__dirname, 'presentation-source.html')).href, { waitUntil: 'load' });
    await page.emulateMedia({ media: 'print' });
    const webpSources = await page.locator('img').evaluateAll(images => [...new Set(images.map(img => img.src).filter(src => new URL(src).pathname.endsWith('.webp')))]);
    const webpImages = Object.fromEntries(await Promise.all(webpSources.map(async src => [src, 'data:image/webp;base64,' + (await fs.readFile(fileURLToPath(src))).toString('base64')])));
    await page.evaluate(async webpImages => {
      await document.fonts.ready;
      await Promise.all([...document.images].map(img => img.decode()));
      // Re-encode the single WebP photo to avoid a lossless PDF image stream.
      for (const img of document.images) {
        if (!new URL(img.src).pathname.endsWith('.webp')) continue;
        img.src = webpImages[img.src];
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 900;
        canvas.height = Math.round(900 * img.naturalHeight / img.naturalWidth);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        img.src = canvas.toDataURL('image/jpeg', 0.92);
        await img.decode();
      }
    }, webpImages);
    const validation = await page.locator('.report-page').evaluateAll(pages => ({
      pages: pages.length,
      brokenImages: [...document.images].filter(img => !img.complete || !img.naturalWidth).length,
      fonts: ['400 13px DM', '600 13px DM', '400 37px Manrope'].map(font => ({ font, loaded: document.fonts.check(font) })),
      layout: pages.map((page, index) => {
        const bounds = page.getBoundingClientRect();
        const footer = page.querySelector('footer').getBoundingClientRect();
        const overflow = [...page.querySelectorAll('h1,h2,h3,p,figure,img,table,.feature,.services,.links,.demo-note')]
          .filter(el => !el.closest('footer'))
          .map(el => ({ el, box: el.getBoundingClientRect() }))
          .filter(({ box }) => box.left < bounds.left - 1 || box.right > bounds.right + 1 || box.bottom > footer.top - 8)
          .map(({ el }) => ({ element: el.tagName, text: (el.textContent || el.getAttribute('alt') || '').slice(0, 80) }));
        return { page: index + 1, height: page.clientHeight, contentHeight: page.scrollHeight, footerTop: Math.round(footer.top - bounds.top), overflow };
      }),
    }));
    console.log(JSON.stringify(validation, null, 2));
    if (errors.length || validation.pages !== 4 || validation.brokenImages || validation.fonts.some(font => !font.loaded) || validation.layout.some(page => page.contentHeight > page.height + 1 || page.overflow.length)) {
      throw new Error('PDF layout validation failed. ' + errors.join('\n'));
    }
    const pdfPath = path.join(__dirname, 'Bean-Maputo_Yuri-Raposo_Nexzo-Agency.pdf');
    const pdf = await page.pdf({ path: pdfPath, preferCSSPageSize: true, printBackground: true, displayHeaderFooter: false, tagged: true, outline: true });
    const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length;
    if (pages !== 4) throw new Error('Expected four PDF pages, received ' + pages);
    if (process.argv.includes('--preview')) {
      const previews = path.join(__dirname, 'previews');
      await fs.mkdir(previews, { recursive: true });
      for (let i = 0; i < 4; i++) {
        await page.locator('.report-page').nth(i).screenshot({ path: path.join(previews, String(i + 1).padStart(2, '0') + '.png') });
      }
      await fs.writeFile(path.join(__dirname, 'validation-report.json'), JSON.stringify({ ...validation, pdfPages: pages, bytes: pdf.length }, null, 2) + '\n');
    }
    console.log(JSON.stringify({ pdf: pdfPath, pages, bytes: pdf.length }));
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
