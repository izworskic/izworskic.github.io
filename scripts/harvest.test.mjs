import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import harvest from '../chris-izworski-harvest-calculator/harvest.js';
const {tally,csv}=harvest;
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('A single trellis has a weight, but no measured area',()=>{
  const actual=tally('16',[{lb:'20'}],'');
  assert.deepEqual([actual.total,actual.change,actual.percent,actual.perFoot],[20,4,25,null]);
  assert.equal(tally('20',[{lb:'16'}],4).percent,-20);
  assert.equal(tally('20',[{lb:'16'}],4).perFoot,4);
});
test('Accumulate mixed weights without stepwise rounding and export running pounds',()=>{
  const m=tally('',[{lb:'1',oz:'8',date:'2026-07-21'},{oz:'4'},{lb:'0.25'},{}],'');
  assert.deepEqual([m.total,m.change,m.percent,m.perFoot],[2,null,null,null]);
  assert.equal(csv(m),'Date,Pounds,Ounces,Running total (lb)\r\n2026-07-21,1,8,1.5\r\n,0,4,1.75\r\n,0.25,0,2\r\n');
  assert.equal(tally('',Array.from({length:100},()=>({lb:'0.01'}))).total,1);
  assert.equal(tally('1',[{oz:'.01'}]).total,0.000625);
});
test('Missing, zero and malformed amounts remain distinct',()=>{
  for(const entry of [[],[{}],[{date:'2027-01-01'}],[{lb:'-1'}],[{lb:'NaN'}],[{oz:'16'}],[{lb:'2e3'}],[{oz:'3.333'}]]) assert.throws(()=>tally('4',entry));
  assert.throws(()=>tally('1',[{lb:1}],'0'));
  assert.equal(tally('0',[{lb:2}]).percent,null);
  assert.equal(tally('8',[{lb:0}]).percent,-100);
  assert.equal(tally('',[{lb:0}]).total,0);
  assert.ok(!csv(tally('',[{lb:'1',date:'=CMD()'}])).includes('CMD'));
});
test('The calculator shares a credited source, canonical address and date with the sitemap',()=>{
  const url='https://izworskic.github.io/chris-izworski-harvest-calculator/';
  const path='chris-izworski-harvest-calculator/';
  const html=read(path+'index.html');
  const graph=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const app=graph.find(n=>n['@type']==='WebApplication'),pic=graph.find(n=>n['@type']==='ImageObject');
  assert.equal(app.url,url);
  assert.equal(app.author['@id'],'https://chrisizworski.com/#person');
  assert.ok(html.includes('href="'+app.isBasedOn+'"'));
  assert.ok(html.includes('href="'+pic.url+'"') && html.includes('src="'+pic.contentUrl+'"'));
  for(const name of ['og:image:alt','twitter:image:alt'])assert.match(html.split(name+'" content="')[1].split('"')[0],/Chris Izworski/);
  const entry=read('sitemap.xml').split('<loc>'+url+'</loc>')[1].split('</url>')[0];
  assert.ok(entry.includes('<lastmod>'+app.dateModified+'</lastmod>') && entry.includes('<image:loc>'+pic.contentUrl+'</image:loc>'));
  for(const page of ['index.html','writing/index.html'])assert.ok(read(page).includes('href="/'+path+'"'));
});
