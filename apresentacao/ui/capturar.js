// Captura as telas-conceito em PNG e salva a posição dos elementos que o vídeo anima.
// uso: node capturar.js PASTA_HTML
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const telas = [
  ['dashboard', 1080], ['stems', 1080], ['geracao', 1080], ['pagina', 2160],
];

// elementos cujas caixas o compositor usa (menu, controles das faixas, painéis da página)
const seletores = ['.mi', '.ph', '.tm', '.mix', '.wv', '.ms', '.vol', '.dl', '.play', '.pane', '.badge'];

async function caixas(page) {
  return page.evaluate((sels) => {
    const out = {};
    for (const s of sels) {
      out[s] = [...document.querySelectorAll(s)].map((el) => {
        const r = el.getBoundingClientRect();
        const h2 = el.querySelector('h2');
        const txt = (h2 ? h2.childNodes[0].textContent : el.textContent).trim().slice(0, 60);
        return { x: r.x, y: r.y + window.scrollY, w: r.width, h: r.height, txt };
      });
    }
    return out;
  }, seletores);
}

(async () => {
  const dir = path.resolve(process.argv[2]);
  const browser = await chromium.launch();
  const layout = {};
  for (const [nome, altura] of telas) {
    const page = await browser.newPage({ viewport: { width: 1920, height: altura }, deviceScaleFactor: 1 });
    await page.goto('file://' + path.join(dir, nome + '.html'));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(dir, nome + '.png'), fullPage: false });
    layout[nome] = await caixas(page);
    if (nome === 'stems') {
      // versão sem cursor e sem tempo: o vídeo desenha os dois em movimento
      await page.addStyleTag({ content: '.ph{display:none}.tm{visibility:hidden}' });
      await page.waitForTimeout(100);
      await page.screenshot({ path: path.join(dir, 'stems_limpo.png'), fullPage: false });
    }
    if (nome === 'dashboard') {
      // versão sem item ativo no menu: o vídeo destaca cada módulo
      await page.addStyleTag({ content: '.mi.on{background:none;color:var(--mu);box-shadow:none}' });
      await page.waitForTimeout(100);
      await page.screenshot({ path: path.join(dir, 'dashboard_limpo.png'), fullPage: false });
      // menu lateral com cada módulo ativo (o vídeo passa o cursor por eles)
      const n = await page.$$eval('.mi', (els) => els.length);
      for (let i = 0; i < n; i++) {
        await page.$$eval('.mi', (els, k) => els.forEach((el, j) => el.classList.toggle('on', j === k)), i);
        await page.addStyleTag({ content: '.mi.on{background:linear-gradient(90deg,rgba(34,184,255,.16),rgba(34,184,255,.02));color:#fff;box-shadow:inset 3px 0 0 var(--cy)}' });
        await page.screenshot({ path: path.join(dir, `menu_${i}.png`), clip: { x: 0, y: 0, width: 264, height: 1080 } });
      }
    }
    console.log('ok', nome);
    await page.close();
  }
  fs.writeFileSync(path.join(dir, 'layout.json'), JSON.stringify(layout, null, 1));
  await browser.close();
})();
