/* Capture the current Bean project for the A4 Nexzo presentation. */
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const app = path.resolve(__dirname, '../../my-react-app');
const { chromium } = require(path.join(app, 'node_modules/playwright'));

async function main() {
  const { createServer } = await import(pathToFileURL(path.join(app, 'node_modules/vite/dist/node/index.js')).href);
  const server = await createServer({ root: app, server: { host: '127.0.0.1', port: 5187, strictPort: true } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ headless: true, ...(process.env.BEAN_CHROME ? { executablePath: process.env.BEAN_CHROME } : {}) });
    const errors = [];
    for (const [name, viewport] of [
      ['home-desktop', { width: 1126, height: 780 }],
      ['home-mobile', { width: 390, height: 844 }],
    ]) {
      const page = await browser.newPage({ viewport, deviceScaleFactor: 2, locale: 'pt-PT', reducedMotion: 'reduce' });
      page.on('pageerror', error => errors.push(error.message));
      await page.goto('http://127.0.0.1:5187/', { waitUntil: 'load' });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].filter(img => img.loading !== 'lazy').map(img => img.decode()));
      });
      await page.screenshot({ path: path.join(__dirname, 'images', name + '.jpg'), type: 'jpeg', quality: 92, animations: 'disabled' });
      console.log('Captured ' + name);
      await page.close();
    }
    if (errors.length) throw new Error(errors.join('\n'));
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
