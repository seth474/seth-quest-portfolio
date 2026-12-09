const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'demos/expattax/index.html'), 'utf8');
const vercel = fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8');

test('expattax concept is a noindex page with one offer and one button label', () => {
  assert.match(html, /<meta name="robots" content="noindex">/);
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(text, /Live abroad\? We'll file your US taxes\./);
  assert.match(html, /We specialize in US taxes for Americans abroad/);
  assert.match(html, /\$249/);
  assert.match(html, /\$199/);
  assert.match(html, /Form 2555/);
  assert.match(html, /FBAR filing is \$49, plus \$10 per account/);
  assert.match(html, /https:\/\/expattax\.pro\/sign-up/g);
  const labels = html.match(/class="btn"[^>]*>Start free/g) || [];
  assert.equal(labels.length, 3);
  assert.match(html, /Placeholder/);
  assert.match(html, /Real client reviews will go here/);
  assert.match(vercel, /\/demos\/expattax/);
  assert.equal(html.includes('SOC 2'), false);
  assert.equal(html.includes('PCI'), false);
  assert.equal(/[\u2014\u2013]/.test(html), false);
  assert.equal(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html), false);
  assert.match(html, /input, textarea, select \{\s*color: #1c1e21;/);
  assert.match(html, /src="\/demos\/expattax\/img\/hero-760\.webp"/);
  assert.match(html, /srcset="\/demos\/expattax\/img\/hero-760\.webp 760w, \/demos\/expattax\/img\/hero-1100\.webp 1100w"/);
  assert.match(html, /url\("\/demos\/expattax\/fonts\/instrument-serif-latin\.woff2"\)/);
  assert.match(html, /url\("\/demos\/expattax\/fonts\/instrument-serif-latin-italic\.woff2"\)/);
  assert.match(html, /property="og:image" content="https:\/\/sethquest\.com\/demos\/expattax\/img\/hero-1100\.webp"/);
  assert.equal(/["'(](?:img|fonts)\//.test(html), false);
});
