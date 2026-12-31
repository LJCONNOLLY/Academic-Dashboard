// Redraws the PNG icons from icons/icon.svg.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const dir = path.join(__dirname, '../icons'); const svg = fs.readFileSync(dir + '/icon.svg', 'utf8');
  const b = await chromium.launch(); const p = await b.newPage();
  for (const n of [180, 192, 512]) {
    await p.setViewportSize({ width: n, height: n });
    await p.setContent(`<style>body{margin:0}svg{display:block;width:${n}px}</style>${svg}`);
    await p.screenshot({ path: `${dir}/icon-${n}.png` });
  }
  await b.close();
})();
