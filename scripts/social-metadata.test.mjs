import assert from 'node:assert/strict';
import test from 'node:test';
import { syncMetadata } from './social-metadata.mjs';

const page = `<html><head><title>A &amp; B</title><meta name="description" content="Fish &quot;cool&quot; water &amp; compare."><link rel="canonical" href="https://example.com/guide/"></head><body>Original body</body></html>`;
test('fallbacks preserve escaped editorial values, canonical and body, then remain idempotent', () => {
  const result = syncMetadata(page);
  assert.ok(result.includes('property="og:title" content="A &amp; B"'));
  assert.ok(result.includes('name="twitter:description" content="Fish &quot;cool&quot; water &amp; compare."'));
  assert.ok(result.includes('property="og:url" content="https://example.com/guide/"'));
  assert.ok(result.includes('<body>Original body</body>'));
  assert.equal(syncMetadata(result), result);
  assert.ok(!result.includes('og:image'), 'no invented image');
});
test('explicit article type, social titles and card image retain their editorial ownership', () => {
  const result = syncMetadata(page.replace('</head>', '<meta property="og:type" content="article"><meta property="og:title" content="Specific social title"><meta property="og:image" content="https://example.com/real.png"></head>'));
  assert.ok(result.includes('property="og:type" content="article"'));
  assert.ok(result.includes('name="twitter:title" content="Specific social title"'));
  assert.ok(result.includes('name="twitter:card" content="summary_large_image"'));
  assert.ok(result.includes('name="twitter:image" content="https://example.com/real.png"'));
});
test('missing canonical, divergent social URLs, blank or duplicate social tags fail', () => {
  assert.throws(() => syncMetadata(page.replace(/<link[^>]+>/, '')), /canonical/);
  assert.throws(() => syncMetadata(page.replace('</head>', '<meta property="og:url" content="https://example.com/other/"></head>')), /canonical/);
  assert.throws(() => syncMetadata(page.replace('</head>', '<meta name="twitter:title" content=""></head>')), /empty/);
  assert.throws(() => syncMetadata(page.replace('</head>', '<meta property="og:type" content="article"><meta property="og:type" content="website"></head>')), /Duplicate/);
});
test('intentional noindex document is unchanged', () => {
  const html = page.replace(/<link[^>]+>/, '').replace('</head>', '<meta name="robots" content="noindex, follow"></head>');
  assert.equal(syncMetadata(html), html);
});

test('career record and fictional handoff link to distinct, visible sections', async () => {
  const {readFileSync} = await import('node:fs');
  const get = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const career = get('about/index.html');
  const dispatch = get('911/index.html');
  const sitemap = get('sitemap.xml');
  assert.ok(career.includes('href="/911/#dispatcher-handoff"'));
  assert.ok(dispatch.includes('href="/about/#career-timeline"'));
  assert.equal(career.match(/id="career-timeline"/g)?.length, 1);
  assert.equal(dispatch.match(/id="dispatcher-handoff"/g)?.length, 1);
  const exercise = dispatch.split('<section class="exercise"')[1]?.split('</section>')[0];
  assert.match(exercise, /FICTIONAL EXERCISE/);
  assert.match(exercise, /<details>\s*<summary>[^<]+<\/summary>/);
  assert.ok(dispatch.includes('src="https://chrisizworski.com/assets/portraits/chris-izworski.webp"'));
  for (const [path, html] of [['about', career], ['911', dispatch]]) {
    const address = 'https://izworskic.github.io/' + path + '/';
    const nodes = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .flatMap(m => JSON.parse(m[1])['@graph']);
    const page = nodes.find(n => n.url === address);
    assert.equal(page.about['@id'], 'https://chrisizworski.com/#person');
    assert.ok(sitemap.includes('<loc>' + address + '</loc><lastmod>' + page.dateModified + '</lastmod>'));
    const source = path === 'about' ? 'next_bay_county_911_director_p.html' : 'bay_midland_and_tuscola_county.html';
    assert.ok(html.split('<body')[1].includes(source));
    assert.equal(syncMetadata(html), html);
  }
});

test('Dispatch service links the award, nomination, state committee and regional proposal to their sources', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../911/index.html', import.meta.url), 'utf8');
  const body = html.split('<body')[1];
  const page = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph']
    .find(n => n.url === 'https://izworskic.github.io/911/');
  assert.doesNotMatch(html, /02-12-13%20Results\.pdf/);
  for (const [suffix, text] of [
    ['past-award-winners.html', '2021 director award'],
    ['2022-ecc-award-winners/', '2022 nominees for Communications Center Director of the Year'],
    ['911committee/emerging-technology', 'Michigan State 911 Committee’s Emerging Technology Subcommittee'],
    ['bay_midland_and_tuscola_county.html', 'MLive’s 2014 report']
  ]) {
    const url = page.citation.find(item => typeof item === 'string' && item.endsWith(suffix));
    assert.ok(url && body.includes('<a href="' + url + '">' + text), suffix);
  }
  assert.ok(body.includes('proposed digital system'));
});

test('The 911 page and previews keep the examples general and the Bay County and Prepared roles clear', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../911/index.html', import.meta.url), 'utf8');
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const page = graph.find(n => n['@type'] === 'WebPage');
  const body = html.split('<body>')[1];
  // Keep the old fragment target for incoming links. The bay and university are unrelated.
  assert.doesNotMatch(html.replace('id="saginaw-county"', ''), /saginaw(?![- ]bay\b| valley state university\b)/i);
  for (const key of ['description', 'og:description', 'twitter:description']) {
    assert.ok(html.includes('="' + key + '" content="' + page.description + '"'), key);
  }
  for (const name of ['Chris Izworski', 'Bay County', 'Prepared']) {
    assert.ok(page.description.includes(name) && body.includes(name), name);
  }
  for (const url of page.citation) {
    assert.ok(body.includes('href="' + url.replaceAll('&', '&amp;') + '"'), url);
  }
  const timing = body.split('id="ten-minutes"')[1].split('</section>')[0];
  assert.match(timing, /Fictional example · 132 calls in 2 hours/);
  assert.doesNotMatch(timing, /county|newsletter|May 16/i);
});

test('About preserves the river, harvest and portrait images with their own sources', async () => {
  const { readFileSync } = await import('node:fs');
  const get = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const html = get('about/index.html');
  const nodes = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const page = nodes.find(n => n['@type'] === 'ProfilePage');
  const photo = page.primaryImageOfPage;
  const garden = page.image.find(n => n['@id'].endsWith('#photo'));
  const portrait = page.image.find(n => n['@id'].endsWith('#portrait'));
  assert.equal(photo.creditText, 'Chris Izworski collection');
  assert.equal(new Set([photo, garden, portrait].map(n => n.contentUrl)).size, 3);
  const entry = get('sitemap.xml').split('<loc>' + page.url + '</loc>')[1].split('</url>')[0];
  assert.equal(nodes.find(n => n['@type'] === 'Person').image, photo.contentUrl);
  assert.equal(page.image[0]['@id'], photo['@id']);
  assert.notEqual(photo.contentUrl, garden.contentUrl);
  assert.ok(html.includes('property="og:image" content="' + photo.contentUrl + '"'));
  assert.ok(html.includes('name="twitter:image" content="' + photo.contentUrl + '"'));
  const images = [...html.matchAll(/<img src="([^"]+)"[^>]*>/g)];
  const shore = page.image.find(n => n.contentUrl?.endsWith('mountain-lake-landing.webp'));
  assert.equal(shore.about['@id'], 'https://chrisizworski.com/#person');
  assert.equal(shore.creator, undefined);
  assert.equal(new Set([photo, garden, shore, portrait].map(i => i.contentUrl)).size, 4);
  assert.equal(images.length, 4);
  for (const [idx, image] of [photo, garden, shore, portrait].entries()) {
    const [tag, src] = images[idx];
    assert.equal(new URL(src, page.url).href, image.contentUrl);
    assert.ok(tag.includes('alt="' + (image === shore ? shore.name : image.caption) + '"'));
    assert.ok(tag.includes('width="' + image.width + '" height="' + image.height + '"'));
    assert.ok(entry.includes('<image:loc>' + image.contentUrl + '</image:loc>'));
  }
  assert.ok(html.includes('href="/911/#saginaw-county"'));
  assert.ok(get('911/index.html').includes('id="saginaw-county"'));
});

test('the two local profiles publish the same complete UTC timestamps as the sitemap', async () => {
  const { readFileSync } = await import('node:fs');
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const sitemap = read('sitemap.xml');
  for (const path of ['index.html', 'about/index.html']) {
    const source = read(path);
    const address = source.match(/<link rel="canonical" href="([^"]+)"/)[1];
    const graph = JSON.parse(source.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    const profile = graph.find(item => item['@type'] === 'ProfilePage' && item.url === address);
    assert.ok(profile, path);
    const stamp = profile.dateModified;
    assert.match(stamp, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/, path);
    assert.equal(new Date(stamp).toISOString(), stamp.slice(0, -1) + '.000Z', path);
    assert.ok(sitemap.includes('<loc>' + address + '</loc><lastmod>' + stamp + '</lastmod>'), path);
  }
});

test('home and writing show the credited originals used in previews and the sitemap', async () => {
  const { readFileSync } = await import('node:fs');
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const pics = new Set();
  for (const path of ['index.html', 'writing/index.html']) {
    const html = read(path);
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    const page = graph.find(node => node.primaryImageOfPage);
    const pic = page.primaryImageOfPage;
    const entry = read('sitemap.xml').split('<url>').find(e => e.includes('<loc>' + page.url + '</loc>')).split('</url>')[0];
    assert.ok(entry.includes('<image:loc>' + pic.contentUrl + '</image:loc>'));
    assert.ok(entry.includes('<lastmod>' + page.dateModified + '</lastmod>'));
    assert.ok(html.includes('property="og:image" content="' + pic.contentUrl + '"'));
    assert.ok(html.includes('name="twitter:image" content="' + pic.contentUrl + '"'));
    assert.ok(html.includes('<img src="' + pic.contentUrl + '" width="' + pic.width + '" height="' + pic.height + '" alt="' + pic.caption + '"'));
    assert.ok(html.includes('href="' + pic.url + '"'));
    assert.equal(pic.about['@id'], 'https://chrisizworski.com/#person');
    pics.add(pic.contentUrl);
  }
  assert.equal(pics.size, 2);
});

test('call exercise preserves 132 fictional calls in every distribution and links to the reading list', async () => {
  const { readFileSync } = await import('node:fs');
  const { runInNewContext } = await import('node:vm');
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const page = read('911/index.html');
  assert.match(page, /<div data-nosnippet>\s*<div id="call-pattern" hidden>/);
  assert.ok(page.includes('Fictional example') && page.includes('Imagine 132 calls.'));
  assert.ok(page.includes('id="ten-minutes"') && page.includes('href="/writing/#dispatch"'));
  assert.ok(read('writing/index.html').includes('id="dispatch"'));
  for (const src of ['index.html','writing/index.html']) assert.ok(read(src).includes('href="/911/#ten-minutes"'));
  const bars = Array.from(page.matchAll(/<span><\/span>/g), () => ({ dataset:{}, style:{setProperty(){}} }));
  assert.equal(bars.length, 12);
  let update;
  const slider = { value:'2', setAttribute(){}, addEventListener:(_, fn) => {update = fn;} };
  const demo = { querySelector: s => s === 'input' ? slider : {}, querySelectorAll: s => s === 'button' ? [] : bars };
  runInNewContext(read('911/ten-minutes.js'), {document:{getElementById:() => demo}});
  for (let i=0; i<=5; i++) {
    slider.value = String(i);
    update();
    const counts = bars.map(bar => Number(bar.dataset.count));
    assert.equal(counts.reduce((a,b) => a+b,0),132);
    assert.equal(Math.max(...counts),11*(i+1));
  }
});

test('the site icon contains the advertised square images and resolves from every page', async () => {
  const { readFileSync } = await import('node:fs');
  const root = new URL('../', import.meta.url);
  const ico = readFileSync(new URL('favicon.ico', root));
  assert.equal(ico.readUInt32LE(0), 0x00010000, 'expected an ICO directory');
  const count = ico.readUInt16LE(4);
  const sizes = [];
  for (let i = 0; i < count; i++) {
    const entry = 6 + 16 * i;
    const width = ico[entry] || 256;
    const height = ico[entry + 1] || 256;
    const length = ico.readUInt32LE(entry + 8);
    const start = ico.readUInt32LE(entry + 12);
    assert.ok(start >= 6 + count * 16 && length > 24 && start + length <= ico.length);
    assert.equal(width, height);
    sizes.push(width + 'x' + height);
  }
  assert.ok(sizes.some(size => parseInt(size, 10) > 48));
  const origin = 'https://izworskic.github.io/';
  const sitemap = readFileSync(new URL('sitemap.xml', root), 'utf8');
  const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.ok(pages.includes(origin));
  assert.equal(new Set(pages).size, pages.length, 'Duplicate page in sitemap');
  for (const address of pages) {
    assert.ok(address.startsWith(origin) && address.endsWith('/'), address);
    const file = address.slice(origin.length) + 'index.html';
    const head = readFileSync(new URL(file, root), 'utf8').split('</head>')[0];
    assert.ok(head.includes('<link rel="canonical" href="' + address + '"'), file);
    const links = head.match(/<link\b[^>]*\brel="icon"[^>]*>/gi) ?? [];
    assert.equal(links.length, 1, file);
    assert.ok(links[0].includes('href="/favicon.ico"'), file);
    assert.ok(links[0].includes('sizes="' + sizes.join(' ') + '"'), file);
  }
});

test('the Saginaw Bay page keeps its shoreline preview and shows the named gardener in the harvest notes', async () => {
  const {readFileSync} = await import('node:fs');
  const get = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const html = get('saginaw-bay/index.html');
  const address = 'https://izworskic.github.io/saginaw-bay/';
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const page = graph.find(n => n.url === address);
  const person = graph.find(n => n['@id'] === 'https://chrisizworski.com/#person');
  const shore = page.primaryImageOfPage;
  const harvest = page.image.find(n => n['@type'] === 'ImageObject');
  assert.ok(page.image.some(n => n['@id'] === shore['@id']));
  assert.equal(shore.contentUrl, 'https://chrisizworski.com/assets/garden/chris-izworski-garden-photograph-bay-city-michigan.jpg');
  assert.ok(html.includes('property="og:image" content="' + shore.contentUrl + '"'));
  assert.equal(person.image, harvest.contentUrl);
  assert.equal(harvest.about['@id'], person['@id']);
  assert.equal(harvest.creator['@id'], person['@id']);
  assert.equal(harvest.url, 'https://chrisizworski.com/chris-izworski-photos/#frame-142');
  const section = html.split('<h2 id="garden">')[1].split('<h2>')[0];
  assert.ok(section.includes(harvest.caption) && section.includes('href="' + harvest.url + '"'));
  assert.match(section, /alt="Chris Izworski holding [^"]+tomato[^"]*"/);
  const entry = get('sitemap.xml').split('<loc>' + address + '</loc>')[1].split('</url>')[0];
  assert.ok(Number.isFinite(Date.parse(page.dateModified)));
  assert.ok(entry.includes('<lastmod>' + page.dateModified + '</lastmod>'));
  for (const {contentUrl, width, height} of [shore,harvest]) {
    assert.ok(html.includes('<a href="' + contentUrl + '"><img src="' + contentUrl + '" width="' + width + '" height="' + height + '"'));
    assert.ok(entry.includes('<image:loc>' + contentUrl + '</image:loc>'));
  }
});

test('The Michigan comparison matches all six state totals and retains every source marker', async () => {
  const { readFileSync } = await import('node:fs');
  const get = path => readFileSync(new URL('../' + path, import.meta.url),'utf8');
  const dir = '911/michigan-calls/';
  const html = get(dir+'index.html');
  const table = html.split('<table id="directory">')[1].split('<tbody>')[1].split('</tbody>')[0];
  const rows = [...table.matchAll(/<tr>(.*?)<\/tr>/g)].map(m => [...m[1].matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/g)].map(v=>v[1]));
  assert.equal(rows.length,141);
  const csv = get(dir+'michigan-911-2025.csv').trim().split('\n').slice(1);
  assert.deepEqual(csv,rows.map(row=>row.map(s=>s.includes(',')?'"'+s+'"':s).join(',')));
  const sums=Array(6).fill(0);
  const {voice,share,explain,format} = (await import('../911/michigan-calls/compare.js')).default;
  for(const [i,row] of rows.entries()) {
    assert.equal(row.length,11);
    assert.equal(row[0],String(i+1).padStart(3,'0'));
    assert.equal(+row[1],i<41?21:i<91?22:i<126?23:24);
    for (const [j,v] of row.slice(4,10).entries()) {
      if (/^\d+$/.test(v)) sums[j]+=Number(v);
      else assert.match(v,/^(?:-|---|\*{1,3})$/);
    }
    if(row[10]==='reported') assert.ok(Number.isFinite(share(row)) && share(row)>=0 && share(row)<=100);
    else assert.equal(share(row),null);
  }
  assert.deepEqual(sums,[303580,4921799,466928,47176,124750,6653312]);
  assert.equal(rows.filter(r=>share(r)!==null).length,121);
  assert.equal(format('0'),'0');
  assert.equal(format('---'),'Unreported');
  assert.equal(format('**'),'Shared');
  assert.equal(voice(rows[62]),null);
  assert.deepEqual(rows[94].slice(7,10),rows[95].slice(7,10));
  assert.equal(rows[95][10],'verify');
  assert.equal(voice(rows[8]),70531);
  assert.equal(voice(rows[98]),139903);
  assert.match(explain(rows[8],rows[98]),/29.8 percentage points higher in A/);
  assert.match(explain(rows[8],rows[8]),/same row/);
  assert.match(explain(rows[8],rows[95]),/cannot support/);
  const graph=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1])['@graph'];
  const dataset=graph.find(n=>n['@type']==='Dataset');
  const page=graph.find(n=>n['@type']==='WebPage');
  assert.equal(dataset.creator['@id'],'https://chrisizworski.com/#person');
  assert.equal(dataset.distribution.contentUrl,page.url+'michigan-911-2025.csv');
  assert.ok(get('sitemap.xml').includes('<loc>'+page.url+'</loc><lastmod>'+page.dateModified+'</lastmod>'));
  for(const ref of ['911','projects']) assert.ok(get(ref+'/index.html').includes('href="/'+dir+'"'));
  const png=readFileSync(new URL('../'+dir+'michigan-911-call-mix.png',import.meta.url));
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1200,630]);
  assert.equal(syncMetadata(html),html);
});

test('the 100-call example stays fictional, credited and consistent across the page, chart and sitemap', async () => {
  const { readFileSync } = await import('node:fs');
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const html = read('911/index.html');
  const nodes = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const page = nodes.find(n => n.url === 'https://izworskic.github.io/911/');
  const figure = page.image;
  assert.equal(figure.creator['@id'], page.author['@id']);
  assert.equal(figure.url, page.url + '#call-review');
  assert.equal(figure.creditText, 'Chris Izworski');
  const section = html.split('id="call-review"')[1].split('</section>')[0];
  assert.ok(section.includes('src="' + figure.contentUrl + '"'));
  assert.ok(section.includes('fictional training counts'));
  assert.ok(section.includes('44 completed, 42 transferred, 12 disconnected and 2 unknown'));
  assert.ok(section.includes('https://github.com/izworskic/911-ai-resources'));
  const chart = read(new URL(figure.contentUrl).pathname.slice(1));
  assert.ok(chart.includes('width="' + figure.width + '" height="' + figure.height + '"'));
  assert.ok(chart.includes(figure.caption));
  const labels = [...chart.matchAll(/<text [^>]+>([0-9]+)<\/text>/g)].map(m => Number(m[1]));
  assert.deepEqual(labels,[40,40,12,8]);
  assert.deepEqual([...chart.matchAll(/height="72" width="(\d+)"/g)].map(m => Number(m[1])/12.5),labels);
  assert.ok(read('sitemap.xml').split('<loc>'+page.url+'</loc>')[1].split('</url>')[0].includes('<image:loc>'+figure.contentUrl+'</image:loc>'));
  for(const domain of ['www.apcointl.org','www.michigan.gov','www.wcmu.org']) {
    assert.ok(page.citation.some(url => new URL(url).hostname === domain && html.includes('href="' + url + '"')));
  }
  assert.equal(syncMetadata(html),html);
});

test('field notebook keeps three credited examples, a local comparison and working paths from the profiles', async () => {
  const { readFileSync } = await import('node:fs');
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const path = 'saginaw-bay/notebook/';
  const html = read(path+'index.html');
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const examples = graph.filter(n => n['@type'] === 'ImageObject');
  const app = graph.find(n => n['@type'] === 'WebApplication');
  const listing = read('sitemap.xml').split('<loc>'+app.url+'</loc>')[1].split('</url>')[0];
  assert.equal(examples.length,3);
  for (const photo of examples) {
    assert.ok(html.includes('src="'+photo.contentUrl+'"'));
    assert.ok(listing.includes('<image:loc>'+photo.contentUrl+'</image:loc>'));
    assert.ok(photo.creditText.includes('Chris Izworski'));
  }
  for (const source of ['index.html','about/index.html','saginaw-bay/index.html']) {
    assert.ok(read(source).includes('href="/'+path+'"'));
  }
  assert.equal((html.match(/type="file"/g)||[]).length,2);
  const js = read(path+'notebook.js');
  assert.match(js,/URL\.createObjectURL/);
  assert.match(js,/URL\.revokeObjectURL/);
  assert.doesNotMatch(js,/\b(fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|WebSocket)\b/);
  assert.equal(syncMetadata(html),html);
});

test('About keeps documentary sources separate from personal identifiers', async () => {
  const {readFileSync} = await import('node:fs');
  const html = readFileSync(new URL('../about/index.html', import.meta.url), 'utf8');
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const person = graph.find(n => n['@type'] === 'Person');
  const page = graph.find(n => n['@type'] === 'ProfilePage');
  const body = html.split('<body>')[1];
  assert.equal(person.alternateName, 'Christopher Izworski');
  assert.equal(person.award, 'Michigan APCO Director of the Year (2021)');
  assert.ok(body.includes('2022 nominations'));
  assert.ok(body.indexOf('id="riverbank"') < body.indexOf('id="career-timeline"'));
  assert.equal(page.citation.length, new Set(page.citation).size);
  for (const link of page.citation) {
    assert.ok(body.includes('href="'+link+'"'),link);
    assert.ok(!person.sameAs.includes(link),link);
  }
  assert.doesNotMatch(html, /baycountymi\.gov\/Docs\//i);
  for (const part of ['2009%20Annual%20Report%20Final.pdf', 'Legislature.pdf#page=14',
      'past-award-winners.html', '/2022-ecc-award-winners/', 'webinar-78131/', '/christopherizworski',
      '911-directors-9213809.php', 'bay_county_emergency_authoriti_1.html', 'it_has_the_potential_to_save_l.html',
      '/2023/07/07/', '/2024/08/23/', '/2025/05/21/', 'new-director.html']) {
    assert.ok(page.citation.some(s => s.includes(part)),part);
  }
});

test('Source links match the published accounts and the Bay County text counts match the comparison', async () => {
  const { readFileSync } = await import('node:fs');
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const urls = {
    about: ['how_911_changed_bay_countys_em_1.html', 'saginaw-county-central-dispatch-gets-new-director.html'],
    '911': ['next_bay_county_911_director_p.html', 'Legislature.pdf#page=21'],
    'saginaw-bay': ['saveourshoreline.org/board-of-directors', 'saveourshoreline.org/christopherizworski']
  };
  for (const [slug, suffixes] of Object.entries(urls)) {
    const html = read(slug + '/index.html');
    const body = html.split('<body')[1];
    const nodes = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .flatMap(match => JSON.parse(match[1])['@graph']);
    const page = nodes.find(n => n.url === 'https://izworskic.github.io/' + slug + '/');
    for (const suffix of suffixes) {
      const source = page.citation.find(url => url.endsWith(suffix));
      assert.ok(source && body.includes('href="' + source + '"'), slug + ' missing ' + suffix);
    }
  }
  const data = read('911/michigan-calls/michigan-911-2025.csv').trim().split('\n');
  const bay = data.find(row => row.includes(',Bay County Central Dispatch,')).split(',');
  const note = read('911/index.html').split('id="bay-county-texts"')[1].split('<h3>')[0];
  assert.ok(note.includes(bay[7] + ' texts to 911 and ' + bay[8] + ' texts from 911'));
  assert.ok(note.includes('href="/911/michigan-calls/#breakdown"'));
  assert.ok(read('911/michigan-calls/index.html').includes('id="breakdown"'));
});

test('the civic profile and reporting link to the same publishers in the page and its metadata', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const nodes = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const person = nodes.find(n => n['@type'] === 'Person');
  const section = html.split('id="coverage"')[1].split('<h2')[0];
  const links = [...section.matchAll(/<a href="([^"]+)"/g)].map(m => m[1]);
  assert.equal(links[0], 'https://www.saveourshoreline.org/christopherizworski');
  assert.equal(new Set(links).size, links.length);
  const stories = person.subjectOf.filter(n => n['@type'] === 'NewsArticle').map(n => n.url);
  assert.deepEqual(links.slice(1), stories);
  const early = section.split('<h3>')[0];
  assert.ok(early.includes('911-directors-9213809.php'));
  assert.doesNotMatch(early, /new-director\.html|cold-air-funnel/);
  for (const u of links) assert.ok(!person.sameAs.includes(u), u);
  for (const suffix of ['911-directors-9213809.php', 'bay_midland_and_tuscola_county.html',
      'cold-air-funnel/', 'flood_waters_causing_road_clos.html', 'in-grand-traverse-county']) {
    assert.ok(stories.some(u => u.endsWith(suffix)), suffix);
  }
  assert.doesNotMatch(html, /www\.wsgw\.com|radio\.wcmu\.org|bridgemi\.com\/michigan-government\//);
});
