'use strict';
(() => {
  const get = id => document.getElementById(id);
  const buttons = Array.from(document.querySelectorAll('.choices button'));
  const prompts = [
    ['Where was the edge of the sand? Which birds were there?', 'How much sand was exposed this time?', 'Which point on shore will help you line up the next photo?'],
    ['Which stem, flowers or insects did you see?', 'What is flowering or going to seed?', 'Can you find the same branch again?'],
    ['Where did the broken water end?', 'Did the edge of the pool move?', 'Which tree or rock will be in the next frame?']
  ];
  function select(n) {
    buttons.forEach((b,i) => {
      b.setAttribute('aria-pressed',String(i === n));
      get(b.getAttribute('aria-controls')).hidden = i !== n;
    });
    ['note1','note2','next'].forEach((id,i) => {get(id).placeholder = prompts[n][i]});
  }
  buttons.forEach((b,i) => b.addEventListener('click', () => select(i)));
  select(0);
  document.querySelector('.choices').hidden = false;
  get('editor').hidden = false;

  const state = [null, null, null];
  const ready = [null, null, null];
  const revision = [0,0,0];
  const side = i => get(i===1?'left':'right');
  function sync() {
    const two = Boolean(state[1] && state[2]);
    get('pair').hidden = !two;
    get('views').hidden = !(state[1] || state[2]);
    get('one').hidden = !state[1];
    get('two').hidden = !state[2];
    get('print').textContent = get('views').hidden ? 'Print notebook' : 'Print with photos';
    if (!two) {
      get('split').value = '50';
      slide();
    }
  }
  function clearPhoto(i) {
    revision[i]++;
    if (state[i]) URL.revokeObjectURL(state[i]);
    state[i] = null;
    ready[i] = null;
    side(i).removeAttribute('src');
    get('view'+i).removeAttribute('src');
    get('status'+i).textContent = '';
    sync();
  }
  async function setPhoto(i) {
    const input = get('photo'+i);
    const file = input.files[0];
    clearPhoto(i);
    const version = revision[i];
    if (!file) return;
    const status = get('status'+i);
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>20*1024*1024) {
      status.textContent='Choose a JPEG, PNG or WebP photo up to 20 MB.';
      input.value='';
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
      if (revision[i] !== version) {
        URL.revokeObjectURL(url);
        return;
      }
      state[i] = url;
      image.alt = i === 1 ? 'First visit' : 'Return visit';
      ready[i] = image;
      side(i).src = get('view'+i).src = url;
      status.textContent = 'Photo ready. '+image.naturalWidth+' × '+image.naturalHeight+' pixels.';
      sync();
      if (get('pair').hidden) get('views').open=true;
      else get('views').open=false;
    } catch {
      URL.revokeObjectURL(url);
      if (revision[i] === version) {
        status.textContent='This photo could not be opened. Try another JPEG, PNG or WebP file.';
        input.value='';
      }
    }
  }
  function slide() {
    const n=Number(get('split').value);
    get('stage').style.setProperty('--split',n+'%');
    get('split').setAttribute('aria-valuetext',n+'% first visit, '+(100-n)+'% return visit');
  }
  function remove() {
    for (const i of [1,2]) {
      get('photo'+i).value='';
      clearPhoto(i);
    }
  }
  function dates() {
    const [a,b]=[get('date1').value,get('date2').value];
    get('dateWarning').hidden = !(a && b && b < a);
    return get('dateWarning').hidden;
  }
  function read(id, fallback) {return get(id).value.trim() || fallback}
  function entries() {
    return ['First visit','Return visit'].map((label,j) => ({
      title: label+' · '+read('date'+(j+1),'Date open'),
      body: read('note'+(j+1),'________________________________________')
    }));
  }
  function save() {
    if (!dates()) {get('date2').focus();return}
    const lines=['Saginaw Bay Field Notebook',read('place','Place _______________________________'),''];
    for (const item of entries()) lines.push(item.title,item.body,'');
    lines.push('Next visit',read('next','________________________________________'),'','Field prompts by Chris Izworski');
    const url=URL.createObjectURL(new Blob([lines.join('\n')+'\n'],{type:'text/plain;charset=utf-8'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'field-notes'+(get('date1').value?'-'+get('date1').value:'')+'.txt';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),3000);
    get('message').textContent='Text download requested. The photos stay separate.';
  }
  function printSheet() {
    const sheet=get('sheet');
    sheet.replaceChildren();
    const add = (tag,text,parent=sheet) => {
      const el=document.createElement(tag);
      el.textContent=text;
      parent.append(el);
      return el;
    };
    add('h1','Saginaw Bay Field Notebook');
    add('p',read('place','Place _______________________________________________'));
    const photos=add('div','');
    photos.className='album';
    entries().forEach((v,j)=>{
      const card=add('div','',photos);
      add('h2',v.title,card);
      if (ready[j+1]) card.append(ready[j+1]);
      add('p',v.body,card);
    });
    add('h2','Next visit');
    add('p',read('next','____________________________________________________'));
    add('small','Field prompts by Chris Izworski · Saginaw Bay Field Notebook');
  }
  for (const i of [1,2]) {
    get('photo'+i).addEventListener('change',()=>setPhoto(i));
    get('date'+i).addEventListener('input',dates);
  }
  get('split').addEventListener('input',slide);
  get('remove').addEventListener('click',()=>{
    remove();
    get('photo1').focus();
    get('message').textContent='Photos removed. Your written notes are still here.';
  });
  get('print').addEventListener('click',()=>{if(dates()) window.print(); else get('date2').focus()});
  window.addEventListener('beforeprint',printSheet);
  window.addEventListener('afterprint',()=>get('sheet').replaceChildren());
  get('save').addEventListener('click',save);
  get('reset').addEventListener('click',()=>{
    if (!window.confirm('Clear both photos, dates and all notes from this tab?')) return;
    remove();
    for(const id of ['place','note1','note2','date1','date2','next']) get(id).value='';
    dates();
    get('message').textContent='Notebook cleared.';
    get('place').focus();
  });
  slide();
  sync();
})();
