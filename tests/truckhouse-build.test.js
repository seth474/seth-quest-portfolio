const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'truckhouse/67/index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'truckhouse/67/build.css'), 'utf8');
const js = fs.readFileSync(path.join(root, 'truckhouse/67/build.js'), 'utf8');
const vercel = fs.readFileSync(path.join(root, 'vercel.json'), 'utf8');

const headings = Array.from(html.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)).map(function (match) {
  return match[1].trim();
});

describe('truck 67 build page', () => {
  test('lists the 11 stages in order, with check-ins between them', () => {
    assert.deepEqual(headings, [
      'Deposit received / order confirmed',
      'Living layout',
      'Truck sourced',
      'Off-road package',
      'Off-road retrofit',
      'CNC milling of body panels',
      'Epoxy shop',
      'Monocoque assembly',
      'Cabinet finish selection',
      'Interior fit-out',
      'Wiring and systems',
      'Exterior color',
      'Paint',
      'Final inspection',
      'Handoff'
    ]);
    for (var n = 1; n <= 11; n++) {
      assert.equal(html.includes('data-stage="' + n + '"'), true);
    }
    assert.equal((html.match(/class="stage /g) || []).length, 11);
  });

  test('shows a fake VIN, placeholder proof, and a mill slot that is not footage', () => {
    assert.match(html, /NOTAREALVIN000067/);
    assert.match(html, /Sample VIN/);
    assert.match(html, /Not a real vehicle/);
    assert.equal((html.match(/Placeholder/g) || []).length >= 10, true);
    const cnc = html.slice(html.indexOf('id="stage-4"'), html.indexOf('id="stage-5"'));
    assert.match(cnc, /customer number etched in/);
    assert.match(cnc, /It is not footage/);
    assert.match(cnc, /No shop clip attached/);
    assert.equal(cnc.includes('<video'), false);
    assert.equal(html.includes('<video'), false);
  });

  test('puts the month 18 cabinet choice on the timeline', () => {
    const cabinet = html.slice(html.indexOf('id="checkin-cabinets"'), html.indexOf('id="stage-7"'));
    assert.match(cabinet, /Month 18/);
    assert.match(cabinet, /Tan interior with light oak/);
    assert.match(cabinet, /Tan interior with light walnut/);
    assert.match(cabinet, /data-choice="cabinets"/);
    assert.match(html, /Truck 67/);
    assert.match(html, /Your build/);
    assert.match(html, /Prepared by Seth Quest/);
  });

  test('stores choices only in this browser', () => {
    assert.match(js, /truckhouse-67-choices/);
    assert.match(js, /localStorage/);
    assert.equal(js.includes('fetch('), false);
    assert.match(html, /data-choice="layout"/);
    assert.match(html, /data-choice="offroad"/);
    assert.match(html, /data-choice="color"/);
    assert.match(html, /\/truckhouse\/67\/build\.js/);
    assert.match(css, /#FFCF01/);
    assert.match(css, /#2C292F/);
  });

  test('keeps dashes, the name Nat, and existing routes out of the page', () => {
    const blob = html + '\n' + css + '\n' + js;
    ['\u2014', '\u2013', '\u2015', '&mdash;', '&ndash;', '&#8212;', '&#8211;'].forEach(function (mark) {
      assert.equal(blob.includes(mark), false, mark);
    });
    assert.equal(/\bNat\b/.test(blob), false);
    assert.equal(/Nathan/i.test(blob), false);
    ['index.html', 'trade-workshop/landing.html', 'make-more-money/index.html', 'dashboard/index.html'].forEach(function (file) {
      const text = fs.readFileSync(path.join(root, file), 'utf8');
      assert.equal(text.includes('/truckhouse'), false, file);
      assert.equal(text.includes('truckhouse'), false, file);
    });
    assert.equal(vercel.includes('truckhouse'), false);
  });
});
