/* Shared by the static page generator, tests and the browser. */
(function(){
  'use strict';
  function voice(row) {
    const fields = row.slice(4,7);
    return fields.every(x => /^\d+$/.test(x)) ? fields.reduce((n,x) => n + Number(x),0) : null;
  }
  const labels = ['Wireline','Wireless','Voice over IP','Texts to 911','Texts from 911','Administrative'];
  function share(row) {
    const total = voice(row);
    if(row[10] !== 'reported' || total === null || !/^\d+$/.test(row[9]) || total + Number(row[9]) === 0) return null;
    return 100 * Number(row[9]) / (total + Number(row[9]));
  }
  function format(value) {
    if(value === null || /^-+$/.test(value)) return 'Unreported';
    if(/^\*+$/.test(value)) return 'Shared';
    return Number(value).toLocaleString('en-US');
  }
  const notes = {
    verify:'Three counts match the Otsego entry on page 23. Check with the reporting center before using this share.',
    regional:'Regional center. Some counts span multiple counties. See the notes on page 24. A local share would be misleading.',
    incomplete:'At least one category is missing. The comparison uses only complete reporting rows.',
    zero:'All six counts are zero in this row. There is no denominator for a percentage.'
  };
  function explain(a,b) {
    const x = share(a), y = share(b);
    if(a[0] === b[0]) return 'You picked the same row twice. Choose a different row to compare.';
    if(x === null || y === null) return 'Read the individual counts below. At least one row cannot support a percentage comparison.';
    const diff = Math.abs(x-y);
    if(diff < 0.05) return 'The administrative shares are less than 0.05 percentage points apart.';
    return 'The administrative share is ' + diff.toFixed(1)+' percentage points higher in '+(x>y?'A':'B')+'.';
  }
  if(typeof module !== 'undefined') { module.exports = {voice,share,format,explain,notes,labels}; return; }
  const $=id=>document.getElementById(id);
  const records=Array.from($('directory').tBodies[0].rows,r=>Array.from(r.cells,cell=>cell.textContent));
  const byId = new Map(records.map(row=>[row[0],row]));
  const selectors=[$('left'),$('right')];
  for(const select of selectors) {
    for(const row of records) {
      const area=row[2].split(' - ')[0];
      const label=row[3].startsWith(area+' ')?row[3]:area+' · '+row[3];
      select.add(new Option(label,row[0]));
    }
  }
  function update(persist) {
    const picked=selectors.map(s=>byId.get(s.value));
    picked.forEach((row,i)=>{
      const card=$('row'+i), metric=share(row), valid=metric!==null;
      card.querySelector('h3').textContent=row[3];
      card.querySelector('.rowid').textContent=(i?'B':'A')+'  /  '+row[2]+'  ·  p. '+row[1];
      card.querySelector('.number').textContent=valid?metric.toFixed(1)+'%':'Share unavailable';
      card.querySelector('.number').classList.toggle('unavailable',!valid);
      card.querySelector('.measure').textContent=valid?'of calls on administrative lines':notes[row[10]];
      const bar=card.querySelector('.bar');
      bar.hidden=!valid;
      if(valid) bar.firstElementChild.style.width=metric+'%';
      card.querySelector('.count1').textContent=format(row[9]);
      card.querySelector('.count2').textContent=format(voice(row));
      card.querySelector('.ref').href=$('pdf').href.split('#')[0]+'#page='+row[1];
      card.querySelector('.ref').textContent='Source page '+row[1]+' ↗︎';
      [...$('breakdown').tBodies[0].rows].forEach((tr,j)=>tr.cells[i+1].textContent=format(row[j+4]));
      $('label'+i).textContent=(i?'B':'A')+' · '+row[2].split(' - ')[0];
    });
    $('result').textContent=explain(...picked);
    $('status').textContent='';
    const hash='#rows-'+picked.map(r=>r[0]).join('-');
    if(persist && location.hash!==hash) history.pushState(null,'',hash);
    $('permalink').href=hash;
  }
  function restore() {
    const parts=location.hash.match(/^#rows-(\d{3})-(\d{3})$/);
    const valid=parts && byId.has(parts[1]) && byId.has(parts[2]);
    if(!valid && location.hash && !location.hash.startsWith('#rows-')) return;
    selectors[0].value=valid?parts[1]:'009'; selectors[1].value=valid?parts[2]:'099';
    update(false);
    if(!valid && location.hash) $('status').textContent='Unknown selection. Showing Bay and Saginaw.';
  }
  selectors[0].value='009'; selectors[1].value='099';
  update(false);restore();
  window.addEventListener('hashchange',restore);
  selectors.forEach(s=>s.addEventListener('change',()=>update(true)));
  $('reset').onclick=()=>{selectors[0].value='009';selectors[1].value='099';update(true)};
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText($('permalink').href);$('status').textContent='Comparison link copied.'}
    catch { $('status').textContent='Copy the comparison link beside this button.'; $('permalink').focus(); }
  };
  $('print').onclick=()=>window.print();
  $('filter').oninput=()=>{
    const q=$('filter').value.toLowerCase().trim();let found=0;
    [...$('directory').tBodies[0].rows].forEach((tr,i)=>{
      tr.hidden=!records[i].slice(2,4).join(' ').toLowerCase().includes(q);
      if(!tr.hidden) found++;
    });
    $('found').textContent=found+' of '+records.length+' rows';
  };
  for(const el of document.querySelectorAll('[data-js]')) el.hidden=false;
}());
