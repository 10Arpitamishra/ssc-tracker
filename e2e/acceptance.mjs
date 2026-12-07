/**
 * End-to-end acceptance tests (section 16 of the spec) against the production build.
 *
 *   npm run build && npm run test:e2e
 *
 * Needs Chrome/Chromium. Set CHROME_PATH if it isn't at /usr/bin/google-chrome.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const PORT = 4179;
const BASE = `http://localhost:${PORT}/`;
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
mkdirSync('e2e/screenshots', { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => setTimeout(r, 2500));

const results = [];
const check = (n, name, ok, detail = '') => {
  results.push({ n, name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${String(n).padStart(2)}. ${name}${detail ? ` — ${detail}` : ''}`);
};
const pad = (x) => String(x).padStart(2, '0');
const ds = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const plus = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
const short = (d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const errors = [];
let failed = false;
try {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  const go = async (path) => { await page.goto(BASE + '#' + path); await page.waitForTimeout(400); };
  const text = async (sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ');

  // ── Schedule (1–5)
  await go('/');
  check(1, 'Dashboard shows 3 AM–12 PM morning block', (await text('[data-testid=sched-morning]')).includes('3 AM – 12 PM'));
  check(2, 'Dashboard shows 12 PM–4 PM rest block', (await text('[data-testid=sched-rest]')).includes('12 PM – 4 PM'));
  check(3, 'Dashboard shows 4 PM–11 PM evening block', (await text('[data-testid=sched-evening]')).includes('4 PM – 11 PM'));
  check(4, 'Morning work allocation is 2 hours', /2h job\/class\/work/.test(await text('[data-testid=sched-morning]')) && (await text('[data-testid=sched-morning]')).includes('7h SSC study'));
  check(5, 'Evening work allocation is 2 hours', /2h job\/class\/work/.test(await text('[data-testid=sched-evening]')) && (await text('[data-testid=sched-evening]')).includes('5h SSC study'));
  check(6, 'SSC study target is 12 hours', (await text('[data-testid=stat-study]')).includes('of 12h target'));

  // ── Targets (8–13)
  const tv = (id) => text(`[data-testid=${id}]`);
  check(8, 'Mathematics: 1 topic and 100 questions', (await tv('target-quant-topics')) === '0/1' && (await tv('target-quant-questions')) === '0/100');
  check(9, 'Reasoning: 1 topic and 50 questions', (await tv('target-reasoning-topics')) === '0/1' && (await tv('target-reasoning-questions')) === '0/50');
  check(10, 'English: 25 vocab, 25 idioms, 25 phrasal verbs, 100 PYQs',
    (await tv('target-english-vocabulary')) === '0/25' && (await tv('target-english-idioms')) === '0/25' && (await tv('target-english-phrasal-verbs')) === '0/25' && (await tv('target-english-pyqs')) === '0/100');
  check(11, 'General Studies: 1 topic and 100 questions', (await tv('target-gs-topics')) === '0/1' && (await tv('target-gs-questions')) === '0/100');
  check(12, 'Static GK: 1 topic and 50 questions', (await tv('target-staticgk-topics')) === '0/1' && (await tv('target-staticgk-questions')) === '0/50');
  await go('/targets');
  check(13, 'Total practice question target is 400', (await text('[data-testid=q-total-target]')).includes('400'));

  // ── Work time does not count as study (7)
  await go('/calendar');
  await page.locator('.cal-cell.today').click();
  await page.getByRole('button', { name: 'Add session manually' }).click();
  await page.locator('.modal select').first().selectOption('work');
  await page.locator('.modal').getByLabel('Minutes').fill('120');
  await page.locator('.modal').getByRole('button', { name: 'Save session' }).click();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: 'Add session manually' }).click();
  await page.locator('.modal select').first().selectOption('study');
  await page.locator('.modal').getByLabel('Minutes').fill('90');
  await page.locator('.modal').getByRole('button', { name: 'Save session' }).click();
  await page.keyboard.press('Escape');
  await go('/');
  const study = await text('[data-testid=stat-study]');
  const remaining = await text('[data-testid=stat-remaining]');
  check(7, 'Work time does not count as study time', study.includes('1h 30m') && remaining.includes('Work logged: 2h'), `${study} | ${remaining}`);

  // ── Log real progress: Maths topic + 100 questions, 25 words
  await page.locator('[data-testid=target-quant]').getByRole('button', { name: 'Mark complete' }).click();
  await page.locator('[data-testid=complete-topic]').click();
  await page.waitForTimeout(200);
  await page.locator('[data-testid=target-quant]').getByRole('button', { name: 'Mark complete' }).click();
  await page.getByRole('tab', { name: 'Log questions' }).click();
  await page.locator('.modal input[name=attempted]').fill('100');
  await page.locator('.modal input[name=correct]').fill('82');
  await page.locator('.modal input[name=incorrect]').fill('18');
  await page.locator('.modal [data-testid=log-questions]').click();
  await page.waitForTimeout(200);
  const mathDone = (await tv('target-quant-topics')) === '1/1' && (await tv('target-quant-questions')) === '100/100';
  await page.locator('[data-testid=target-english]').getByRole('button', { name: 'Mark complete' }).click();
  await page.locator('[data-testid=bulk-vocab]').fill(Array.from({ length: 25 }, (_, i) => `word${i} - meaning ${i}`).join('\n'));
  await page.locator('[data-testid=bulk-vocab-save]').click();
  await page.waitForTimeout(200);
  const vocabDone = (await tv('target-english-vocabulary')) === '25/25';
  check('8b', 'Target cards update automatically from logged progress', mathDone && vocabDone);

  // ── Exactly one mock per day + scoring (14, 15)
  await go('/planner');
  const mockBlocks = await page.locator('[data-testid=timeline] .tl-item', { hasText: 'Full-length mock' }).allInnerTexts();
  const mockOnce = mockBlocks.length === 1 || mockBlocks.every((b) => /part \d\/\d/.test(b));
  check('14a', 'Planner schedules exactly one full-length mock', mockOnce && mockBlocks.length >= 1, `${mockBlocks.length} block(s)`);
  check('14b', 'Planner capacity is 12h', (await text('[data-testid=plan-capacity]')).includes('12h'));
  await go('/mocks');
  await page.locator('[data-testid=log-mock]').click();
  const fill = async (label, v) => page.getByLabel(label, { exact: true }).fill(String(v));
  await fill('Reasoning correct', 20); await fill('Reasoning incorrect', 3);
  await fill('General Awareness correct', 15); await fill('General Awareness incorrect', 6);
  await fill('Quantitative Aptitude correct', 18); await fill('Quantitative Aptitude incorrect', 4);
  await fill('English correct', 21); await fill('English incorrect', 2);
  const preview = await text('[data-testid=mock-score-preview]');
  await page.locator('[data-testid=save-mock]').click();
  await page.waitForTimeout(300);
  const row = await text('[data-testid=mock-table] tbody tr');
  // 74 correct × 2 − 15 wrong × 0.5 = 140.5
  check(15, 'Mock score calculates correctly (74✓ 15✗ → 140.5)', preview.includes('140.5') && row.includes('140.5'), row);
  const disabled = await page.locator('[data-testid=log-mock]').isDisabled();
  check('14c', 'A second mock on the same day is blocked by default', disabled);

  // ── Revision dates (16)
  await go('/revision');
  const dueCount = await text('[data-testid=rev-due]');
  const upcoming = await page.locator('.card', { hasText: 'Upcoming (30 days)' }).innerText();
  const wantDates = [1, 3, 7, 15, 30].map((n) => plus(n).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }));
  const allDates = wantDates.every((d) => upcoming.includes(d));
  check(16, 'Revisions generated for same day, +1, +3, +7, +15, +30', dueCount.includes('1') && allDates, `${wantDates.filter((d) => !upcoming.includes(d)).join(', ') || 'all present'}`);

  // ── Syllabus progress (17)
  await go('/syllabus');
  const overall = await text('[data-testid=syllabus-overall]');
  check(17, 'Topic completion updates overall syllabus progress', /Overall syllabus [1-9]?\d?\.\d%/.test(overall) && !overall.includes(' 0.0%') && overall.includes('1/'), overall);

  // ── Timer survives refresh + records survive refresh (18)
  await page.locator('.fab').click();
  await page.locator('[data-testid=timer-start]').click();
  await page.waitForTimeout(1500);
  await page.keyboard.press('Escape');
  await page.reload();
  await page.waitForTimeout(1800);
  const dockAfter = await page.locator('[data-testid=timer-dock]').count();
  await go('/');
  const persisted = (await tv('target-quant-questions')) === '100/100' && (await tv('target-english-vocabulary')) === '25/25' && (await text('[data-testid=stat-mock]')).includes('140.5');
  check(18, 'Records and running timer remain after refresh', dockAfter === 1 && persisted);
  // stop and save the timer
  await page.locator('[data-testid=timer-dock] button').first().click();
  await page.locator('[data-testid=timer-stop]').click();
  await page.locator('[data-testid=timer-save]').click();
  await page.waitForTimeout(300);
  check('18b', 'Timer stops and saves a session', (await page.locator('[data-testid=timer-dock]').count()) === 0);

  // ── All pages work on desktop and mobile (19, 20)
  const routes = ['/', '/targets', '/planner', '/syllabus', '/questions', '/vocabulary', '/static-gk', '/mocks', '/revision', '/notes', '/analytics', '/calendar', '/settings'];
  const before = errors.length;
  for (const r of routes) {
    await go(r);
    await page.screenshot({ path: `e2e/screenshots/desktop${r === '/' ? '-dashboard' : r.replace('/', '-')}.png`, fullPage: true });
  }
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  // carry data over by reusing the same origin storage: export + import via IndexedDB is per-context, so log in fresh
  const m = await mobile.newPage();
  m.on('pageerror', (e) => errors.push(e.message));
  const overflow = [];
  for (const r of routes) {
    await m.goto(BASE + '#' + r);
    await m.waitForTimeout(350);
    const o = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (o > 1) overflow.push(`${r} (+${o}px)`);
    await m.screenshot({ path: `e2e/screenshots/mobile${r === '/' ? '-dashboard' : r.replace('/', '-')}.png`, fullPage: true });
  }
  const bottomNav = await m.locator('.bottom-nav').isVisible();
  await m.locator('.bottom-nav').getByRole('button', { name: 'Study timer' }).click();
  const timerOpens = await m.locator('[data-testid=timer-start]').isVisible();
  check(19, 'Works on mobile (bottom nav, quick timer, no horizontal scroll) and desktop', bottomNav && timerOpens && overflow.length === 0, overflow.join(', ') || 'no overflow');
  check(20, 'All 13 sections open with no runtime errors', errors.length === before && errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  failed = true;
  console.error(e);
} finally {
  await browser.close();
  server.kill();
}
const bad = results.filter((r) => !r.ok);
console.log(`\n${results.length - bad.length}/${results.length} checks passed`);
process.exit(failed || bad.length ? 1 : 0);
