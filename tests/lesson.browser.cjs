// Run against the public static lesson served on loopback. No external pages or services.
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

async function journey(browser, width) {
  const page = await browser.newPage({viewport: {width, height: 900}, reducedMotion: 'reduce'});
  const url = 'http://127.0.0.1:8769/';
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.route('**/*', route => route.request().url().startsWith(url) ? route.continue() : route.abort());
  page.setDefaultTimeout(10_000);
  const field = id => page.locator('#' + id);
  const text = id => field(id).innerText();
  const focused = () => page.evaluate(() => document.activeElement.id);
  const key = (id, name = 'Enter') => field(id).press(name);
  const checkWidth = async () => {
    const issues = await page.evaluate(() => {
      const clipped = [...document.querySelectorAll('.model, .strip, .table-wrap, .actions, dd, input')]
        .filter(node => node.clientWidth && node.scrollWidth > node.clientWidth + 1)
        .map(node => node.id || node.className || node.tagName);
      if (document.documentElement.scrollWidth > innerWidth + 1) clipped.push('document');
      return clipped;
    });
    assert.deepEqual(issues, [], 'unexpected overflow at ' + width);
  };

  await page.goto(url);
  await page.locator('.experiment[aria-busy=false]').waitFor();
  assert.equal(await text('call-count'), 'Call 1');
  assert.equal((await text('original-return')).toLowerCase(), '0x152ca78d');
  assert.equal(await text('original-return'), await text('edited-return'));
  assert.equal(await text('first-state'), 'Call 1');
  assert.equal(await text('first-output'), 'None yet');
  await checkWidth();
  await field('base').focus();
  await page.keyboard.press('Tab');
  assert.equal(await focused(), 'next');
  assert.equal(await field('next').evaluate(n => getComputedStyle(n).outlineStyle), 'solid');
  await page.keyboard.press('Enter');
  assert.equal(await text('first-output'), 'Call 2');
  assert.equal((await text('original-return')).toLowerCase(), '0x027c6003');
  await field('base').selectOption('10');
  assert.equal(await text('original-before'), '14425053563923168794');
  assert.equal(await text('original-return'), '41705475');
  await key('small');
  assert.equal(await focused(), 'call-count');
  await key('next');
  assert.equal(await text('original-before'), '1');
  assert.equal(await text('original-return'), '0');
  assert.equal(await text('edited-return'), '0');
  assert.equal(await text('original-state'), '6364136223846793006');
  await key('next');
  assert.equal(await text('first-output'), 'Call 3');
  assert.equal(await text('original-return'), '3837872008');
  assert.equal(await text('edited-return'), '0');
  assert.equal(await field('previous').isEnabled(), true);
  if (width > 640) {
    for (const field of ['before','return','state','increment']) {
      const top = id => page.locator('#'+id+'-'+field).evaluate(el => el.getBoundingClientRect().top);
      assert.ok(Math.abs(await top('original') - await top('edited')) < 1, field+' alignment');
    }
  }
  await field('base').selectOption('16');
  assert.equal((await text('original-return')).toLowerCase(), '0xe4c14788');
  await page.locator('.history > summary').press('Enter');
  await page.getByRole('button', {name: 'Review call 1', exact: true}).press('Enter');
  assert.equal(await text('call-count'), 'Call 1');
  assert.equal(await page.locator('#history tr').count(), 3);
  assert.equal(await text('first-output'), 'Call 3');
  for (let i = 1; i < 16; i++) await key('next');
  assert.equal(await field('next').isDisabled(), true);
  assert.equal(await focused(), 'call-count');
  assert.equal(await page.locator('#history tr').count(), 16);
  await key('previous');
  assert.equal(await text('call-count'), 'Call 15');
  await page.locator('.custom-inputs > summary').press('Enter');
  await field('state-input').fill('18446744073709551616');
  await key('apply');
  assert.equal(await focused(), 'state-input');
  assert.equal(await field('state-input').getAttribute('aria-invalid'), 'true');
  assert.equal(await text('call-count'), 'Call 15');
  await checkWidth();
  await field('state-input').fill('18446744073709551615');
  await field('increment-input').fill('0x1');
  await key('increment-input');
  await field('base').selectOption('10');
  assert.equal(await text('original-before'), '18446744073709551615');
  assert.equal(await field('increment-input').inputValue(), '0x1');
  assert.equal(await page.locator('#history tr').count(), 1);
  assert.equal(await field('input-error').isHidden(), true);
  await checkWidth();
  await key('reset');
  assert.equal(await text('first-output'), 'None yet');
  assert.equal(await field('previous').isDisabled(), true);
  assert.equal(await page.getByRole('status').count(), 1);
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), 'auto');
  assert.deepEqual(errors, []);
  console.log(width + 'px · both sequences, keyboard, history, errors and layout passed');
  await page.close();
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME_BIN});
  try {
    for (const width of [320, 390, 768, 1280]) await journey(browser, width);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
