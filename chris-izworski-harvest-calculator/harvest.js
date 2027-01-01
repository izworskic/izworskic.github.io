(function () {
  'use strict';
  // Use 1/100 oz as the smallest unit so repeated fractional pickings add exactly.
  const UNITS = 1600;
  function read(raw, field, max, optional = false) {
    const text = String(raw ?? '').trim();
    if (!text && optional) return null;
    if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(text) || Number(text) > max)
      throw new Error(field + ' needs a number from 0 to ' + max + ' with up to two decimal places.');
    return Math.round(Number(text) * 100);
  }
  function tally(estimate, rows, area) {
    const prediction = read(estimate,'Estimate',999999,true);
    const space = read(area,'Bed area',999999,true);
    if (space === 0) throw new Error('Enter a positive area in square feet or leave the area empty.');
    const picks = [];
    rows.forEach(({lb,oz,date},i) => {
      if (![lb,oz].some(x=> String(x ?? '').trim())) {
        if (date) throw new Error('Add a weight for picking ' + (i+1) + ' or clear its date.');
        return;
      }
      const pounds = read(lb,'Pounds in row '+(i+1),999999,true) ?? 0;
      const ounces = read(oz,'Ounces in row '+(i+1),15.99,true) ?? 0;
      picks.push({date:date || '',lb:pounds/100,oz:ounces/100,units:16*pounds+ounces});
    });
    if (!picks.length) throw new Error('Enter a weight for at least one picking. A recorded zero counts.');
    const units = picks.reduce((sum,p) => sum + p.units,0);
    const delta = prediction === null ? null : units - prediction*16;
    return {picks,total:units/UNITS,change:delta===null?null:delta/UNITS,
      percent:prediction ? delta*100/(prediction*16) : null,
      perFoot:space ? units/(space*16) : null};
  }
  function csv(result) {
    const header='Date,Pounds,Ounces,Running total (lb)';
    let sum=0;
    const rows=result.picks.map(p=>{
      sum+=p.units;
      return [/^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : '', p.lb,p.oz,sum/UNITS].join(',');
    });
    return [header,...rows].join('\r\n')+'\r\n';
  }
  if (typeof module !== 'undefined') module.exports={tally,csv};
  if (typeof document === 'undefined') return;
  const byId=id=>document.getElementById(id);
  const data=byId('pickings'), form=byId('harvest');
  const number=x=>x!==0 && Math.abs(x)<0.01 ? '<0.01' : x.toLocaleString('en-US',{maximumFractionDigits:2});
  let last=null, changed=false;
  function update(){
    const items=[...data.children].map(row=>Object.fromEntries(
      [...row.querySelectorAll('input')].map(input=>[input.name,input.value])));
    try {
      last=tally(byId('estimate').value,items,byId('area').value);
      const {total,change,percent,perFoot}=last;
      byId('total').textContent=number(total)+' lb';
      let text='Enter an estimate to compare.';
      if(change===0) text='Exactly the estimate.';
      else if(change!==null){
        const size=percent===null?'': ' ('+number(Math.abs(percent))+'%)';
        text=number(Math.abs(change))+' lb'+size+(change>0?' above':' below')+' the estimate.';
        if(percent===null) text+=' A zero estimate has no percentage change.';
      }
      byId('comparison').textContent=text;
      byId('density').textContent=perFoot===null?'':number(perFoot)+' lb per square foot of bed.';
    } catch(e) {
      last=null;
      byId('total').textContent='—';
      byId('comparison').textContent=e.message;
      byId('density').textContent='';
    }
    byId('save').disabled=!last;
  }
  function renumber(){
    [...data.children].forEach((el,i)=>{
      el.querySelector('legend').textContent='Entry '+(i+1);
      el.querySelector('button').setAttribute('aria-label','Remove entry '+(i+1));
      el.querySelector('button').disabled=data.children.length===1;
    });
  }
  function add(weight=''){
    const row=byId('entry').content.firstElementChild.cloneNode(true);
    row.querySelector('[name=lb]').value=weight;
    row.querySelector('button').addEventListener('click',()=>{
      const neighbour=row.nextElementSibling || row.previousElementSibling;
      row.remove(); changed=true; renumber(); update();
      neighbour.querySelector('[name=lb]').focus();
    });
    data.appendChild(row); renumber(); update();
    return row;
  }
  byId('add').addEventListener('click',()=>add().querySelector('[name=lb]').focus());
  function start(example){
    byId('area').value='';
    byId('estimate').value=example?'16':'';
    data.replaceChildren(); add(example?'20':''); changed=false;
  }
  function replace(example){
    if(changed && [...form.querySelectorAll('input')].some(el=>el.value.trim()) &&
       !window.confirm('Replace the current entries? Download the CSV first to keep a copy.')) return;
    start(example);
    byId('estimate').focus();
  }
  byId('reset').addEventListener('click',()=>replace(false));
  byId('sample').addEventListener('click',()=>replace(true));
  byId('save').addEventListener('click',()=>{
    update(); if(!last) return;
    const url=URL.createObjectURL(new Blob([csv(last)],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=url;link.download='garden-harvest.csv';document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  });
  byId('print').addEventListener('click',()=>window.print());
  form.addEventListener('submit',ev=>ev.preventDefault());
  form.addEventListener('input',()=>{changed=true;update()});
  start(true); form.hidden=false;
})();
