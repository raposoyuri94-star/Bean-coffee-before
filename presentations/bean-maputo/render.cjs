/* Build the PDF. Use --html or --preview for optional review artifacts. */
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(path.resolve(__dirname, '../../my-react-app/node_modules/playwright'));
const expectedPages = 4;
const exportHtml = process.argv.includes('--html');
const exportPreviews = process.argv.includes('--preview');

async function main() {
  const source = await fs.readFile(path.join(__dirname, 'presentation-source.html'), 'utf8');
  const references = [...new Set([...source.matchAll(/src="([^"]+)"/g)].map(match => match[1]))];
  let html = source;
  for (const reference of references) {
    const bytes = await fs.readFile(path.resolve(__dirname, reference));
    const type = reference.endsWith('.webp') ? 'image/webp' : reference.endsWith('.png') ? 'image/png' : 'image/jpeg';
    html = html.split('src="' + reference + '"').join('src="data:' + type + ';base64,' + bytes.toString('base64') + '"');
  }
  const htmlPath = path.join(__dirname, 'Bean-Maputo-Apresentacao.html');
  const pdfPath = path.join(__dirname, 'Bean-Maputo-Apresentacao.pdf');
  const executablePath = process.env.BEAN_CHROME;
  const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), headless:true });
  try {
    const page = await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1});
    await page.setContent(html, {waitUntil:'load'});
    await page.emulateMedia({media:'print'});
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map(img => img.decode()));
      // Chrome embeds WebP photographs losslessly in PDFs. JPEG keeps the
      // presentation practical to share while preserving the original visuals.
      const optimized = new Map();
      for (const img of document.images) {
        if (!img.src.startsWith('data:image/webp;')) continue;
        const original = img.src;
        if (!optimized.has(original)) {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          canvas.getContext('2d').drawImage(img, 0, 0);
          optimized.set(original, canvas.toDataURL('image/jpeg', 0.9));
        }
        img.src = optimized.get(original);
        await img.decode();
      }
    });
    if(exportHtml) await fs.writeFile(htmlPath, await page.content(), 'utf8');
    const checks = await page.evaluate(() => {
      const slides=[...document.querySelectorAll('.slide')];
      const overflow=[];
      for (let i=0;i<slides.length;i++) {
        const slide=slides[i], bounds=slide.getBoundingClientRect();
        for(const el of slide.querySelectorAll('h1,h2,h3,p,td,th,.value,.journey,.measurement,.phones,.screen,.order-capture,.footer,.caption,.phone-label,.menu-bottom,.gallery-note,.next')) {
          const box=el.getBoundingClientRect();
          if(box.right>bounds.right+1 || box.left<bounds.left-1 || box.bottom>bounds.bottom+1) overflow.push({slide:i+1,element:el.className||el.tagName,text:el.textContent.slice(0,90),right:box.right-bounds.right,bottom:box.bottom-bounds.bottom});
          if(!el.closest('.footer') && box.bottom>bounds.bottom-62 && !el.closest('.cover') && !el.closest('.closing')) overflow.push({slide:i+1,element:el.className||el.tagName,text:el.textContent.slice(0,90),footerOverlap:Math.round(box.bottom-(bounds.bottom-62))});
        }
      }
      return {slides:slides.length,brokenImages:[...document.images].filter(img=>!img.complete || img.naturalWidth===0).length,overflow,titles:slides.map(s=>s.querySelector('h1,h2').textContent)};
    });
    console.log(JSON.stringify(checks,null,2));
    if(checks.brokenImages || checks.overflow.length || checks.slides!==expectedPages) throw new Error('Presentation layout validation failed.');
    await page.pdf({path:pdfPath,preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false,tagged:true,outline:true});
    if(exportPreviews) {
      const previewDir=path.join(__dirname,'previews');
      await fs.mkdir(previewDir,{recursive:true});
      for(const name of await fs.readdir(previewDir)) {
        if(/^\d{2}\.png$/.test(name) && Number.parseInt(name,10)>checks.slides) await fs.unlink(path.join(previewDir,name));
      }
      for(let i=0;i<checks.slides;i++) await page.locator('.slide').nth(i).screenshot({path:path.join(previewDir,String(i+1).padStart(2,'0')+'.png')});
      await fs.writeFile(path.join(__dirname,'validation-report.json'),JSON.stringify(checks,null,2)+'\n');
    }
    const pdf=await fs.readFile(pdfPath);
    const raw=pdf.toString('latin1');
    const pageCount=(raw.match(/\/Type\s*\/Page\b/g)||[]).length;
    console.log(JSON.stringify({pdf:pdfPath,bytes:pdf.length,pages:pageCount,...(exportHtml ? {portableHtml:htmlPath} : {})}));
    if(pageCount!==expectedPages) throw new Error('PDF page count mismatch: '+pageCount);
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
