// Takes the handbook screenshots of public pages in an own headless browser (never a personal profile).
// node tools/shots.mjs  ->  bilder/github-repo.png, bilder/github-install-<lang>.png
import { launch, sleep } from './cdp.mjs';

const REPO = 'https://github.com/backsAIde/token-sparer';
const page = await launch(9500 + Math.floor(Math.random() * 300));
try {
  await page.viewport(1280, 860, false, 1.5);
  await page.goto(REPO, 3500);
  // hide the cookie banner and sign-up prompts if any, without accepting anything
  await page.eval(`document.querySelectorAll('[class*=cookie], .js-header-wrapper ~ .flash, .signup-prompt').forEach(e => e.remove())`);
  await sleep(500);
  await page.shot('bilder/github-repo.png');
  for (const [lang, anker] of [['de', 'installation'], ['en', 'english']]) {
    await page.goto(`${REPO}#${anker}`, 2500);
    const y = await page.eval(`(() => { const h = [...document.querySelectorAll('article h2')].find(e => e.textContent.trim().toLowerCase() === '${anker}'); if (!h) return -1; h.scrollIntoView(); window.scrollBy(0, -20); return Math.round(window.scrollY); })()`);
    if (y < 0) throw new Error('heading not found: ' + anker);
    await sleep(600);
    await page.shot(`bilder/github-install-${lang}.png`);
  }
} finally {
  await page.close();
}
console.log('shots done');
