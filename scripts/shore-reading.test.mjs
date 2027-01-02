import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const notebook = 'saginaw-bay/notebook/';
const page = path => readFileSync(path + 'index.html', 'utf8');
const site = 'https://izworskic.github.io/';

test('One hour at Essexville can be checked from the four observed meter readings', () => {
  const body = page(notebook).split('id="one-hour"')[1].split('</aside>')[0];
  assert.match(body, /7 a\.m\. to 8 a\.m\./);
  assert.match(body, /9075035/);
  assert.match(body, /chris-izworski-essexville\.csv/);
  for (const [start, end] of [[176.470,176.355],[176.580,176.582]]) {
    const inches = (Math.abs(end - start)/0.0254).toFixed(1);
    assert.ok(body.includes(start.toFixed(3) + ' to ' + end.toFixed(3)));
    assert.ok(body.includes((end > start ? 'rose ' : 'fell ') + inches + ' inch'));
  }
  assert.ok(body.includes('href="https://chrisizworski.com/chris-izworski-save-our-shoreline/#essexville"'));
  assert.ok(page('writing/').includes('href="' + site + notebook + '#one-hour"'));
});

test('The reporting is separate from the essays and dates match the sitemap', () => {
  const part = page('writing/').split('id="along-the-shore"')[1].split('<h2')[0];
  assert.match(part, /www\.mlive\.com\/news\/bay-city\/2011\/04\/flood_waters_causing_road_clos\.html/);
  assert.match(part, /www\.saveourshoreline\.org\/christopherizworski/);
  assert.doesNotMatch(part, /medium\.com/);
  const map = readFileSync('sitemap.xml','utf8');
  for (const path of ['writing/',notebook]) {
    const src = page(path);
    const url = site + path;
    assert.ok(src.includes('rel="canonical" href="' + url + '"'));
    const nodes = JSON.parse(src.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    const record = nodes.find(n => n.url === url && n.dateModified);
    assert.ok(record);
    assert.ok(map.includes('<loc>' + url + '</loc><lastmod>' + record.dateModified + '</lastmod>'));
  }
});
