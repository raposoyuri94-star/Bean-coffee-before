/* Capture the existing Bean website without changing its source. */
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '../..');
const app = path.join(root, 'my-react-app');
const out = path.join(__dirname, 'images');
const { chromium } = require(path.join(app, 'node_modules/playwright'));
const executablePath = process.env.BEAN_CHROME;

async function ready(page) {
  await page.evaluate(async () => {
    await Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 10000))]);
    await Promise.all(Array.from(document.images).map(img => {
      img.loading = 'eager';
      return img.decode().catch(() => {});
    }));
  });
  await page.waitForTimeout(500);
}

async function main() {
  await fs.mkdir(out, { recursive: true });
  const { createServer } = await import(pathToFileURL(path.join(app, 'node_modules/vite/dist/node/index.js')).href);
  const server = await createServer({ root: app, server: { host: '127.0.0.1', port: 5186, strictPort: true } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), headless: true });
    const context = await browser.newContext({ viewport: { width: 1126, height: 900 }, deviceScaleFactor: 1.5, locale: 'pt-PT', reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('http://127.0.0.1:5186/', { waitUntil: 'domcontentloaded' });
    await ready(page);
    async function shot(name, locator, extra = {}) {
      const target = locator || page;
      await target.screenshot({ path: path.join(out, name + '.jpg'), type: 'jpeg', quality: 91, animations: 'disabled', ...extra });
      console.log('Captured ' + name);
    }
    async function viewportAt(selector, name, height = 1000, offset = 0) {
      await page.setViewportSize({ width: 1126, height });
      await page.waitForTimeout(300);
      await page.locator(selector).evaluate((el, offset) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: 'instant' }), offset);
      await page.waitForTimeout(250);
      await shot(name);
    }

    await page.setViewportSize({ width: 1126, height: 960 });
    await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
    await shot('home-desktop');
    await viewportAt('.menu-category-controls', 'menu-breakfast', 950, -110);
    await page.getByRole('button', {name: 'Bebidas', exact: true}).click();
    await page.getByRole('button', { name: 'Adicionar Cappuccino ao pedido', exact: true }).click();
    await page.getByRole('button', { name: 'Pequeno-almoço', exact: true }).click();
    await page.getByRole('button', { name: 'Adicionar Tostas de abacate ao pedido', exact: true }).click();
    await page.locator('.order-cart-bar').click();
    await ready(page);
    await shot('order', page.locator('#order-dialog'));
    await page.getByRole('button', {name: 'Fechar pedido', exact:true}).click();
    await page.evaluate(() => sessionStorage.clear());
    await page.reload({waitUntil: 'domcontentloaded'});
    await ready(page);
    await page.locator('.visit-section').scrollIntoViewIfNeeded();
    await page.locator('.visit-map iframe').evaluate(el => { el.loading = 'eager'; });
    await page.waitForTimeout(3000);
    await shot('visit-details', page.locator('.visit-details'));

    await page.goto('http://127.0.0.1:5186/galeria', {waitUntil: 'domcontentloaded'});
    await ready(page);
    await page.setViewportSize({width:1126, height:1250});
    await page.evaluate(() => window.scrollTo({top:0,behavior:'instant'}));
    await shot('gallery-desktop');
    const mobile = await context.newPage();
    mobile.on('pageerror', error => errors.push(error.message));
    await mobile.setViewportSize({width:390,height:844});
    await mobile.goto('http://127.0.0.1:5186/galeria', {waitUntil:'domcontentloaded'});
    await ready(mobile);
    await mobile.screenshot({path:path.join(out,'mobile-gallery.jpg'),type:'jpeg',quality:93,animations:'disabled'});
    if(errors.length) throw new Error(errors.join('\n'));
    console.log('Captured the six images used by the four-page presentation.');
  } finally {
    if(browser) await browser.close();
    await server.close();
  }
}
main().catch(error => {console.error(error);process.exitCode=1;});
