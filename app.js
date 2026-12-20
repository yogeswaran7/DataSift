'use strict';
const $ = s => document.querySelector(s);
const paths = {
  shield:'M12 2L3 6v6q1 7 9 10 8-3 9-10V6Z M8 12l3 3 5-6',
  upload:'M4 15v5h16v-5M12 15V3m-6 6 6-6 6 6',
  download:'M4 15v5h16v-5M12 3v12m-6-6 6 6 6-6',
  file:'M5 2h9l5 5v15H5Z M14 2v6h5M9 13h6m-6 4h6',
  grid:'M3 4h18v16H3ZM3 10h18M9 10v10M15 10v10',
  copy:'M9 9h12v12H9ZM5 15H3V3h12v2',
  chart:'M4 20V11M10 20V4M16 20V8M22 20V15',
  rows:'M3 4h18v6H3ZM3 14h18v6H3Z',
  columns:'M4 3h6v18H4ZM14 3h6v18h-6Z',
  missing:'M12 3a9 9 0 1 1-9 9M4 8l1-2m3-2 1-.4M9 12h6'
};
function icon(key) {
  return '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[key]+'"/></svg>';
}
document.querySelectorAll('i').forEach(i=>i.innerHTML=icon(i.dataset.icon));
let data, report, view, page;
const fmt = n => n.toLocaleString('en-US',{maximumSignificantDigits:6});
const percent = (a,b) => fmt(100*a/b)+'%';
const tabs = [...document.querySelectorAll('nav button')];
function openData(text,name,sample=false) {
  const parsed = DataSift.parse(text);
  const result = DataSift.profile(parsed);
  data = parsed;
  report = result;
  $('#error').textContent = '';
  $('#name').textContent = name;
  $('#badge').hidden = !sample;
  $('#sample').hidden = sample;
  $('#count').textContent = report.duplicateCount;
  const {rowCount:r,columnCount:c,missing:m,duplicateCount:d} = report;
  $('#metrics').innerHTML = [
    ['rows','Total rows',r,'Data records'],
    ['columns','Columns',c,'Fields profiled'],
    ['missing','Missing cells',m,percent(m,r*c)+' of cells'],
    ['copy','Duplicate rows',d,percent(d,r)+' of rows']
  ].map(([key,title,n,detail])=>`<article><div>${title}</div><i>${icon(key)}</i><strong>${fmt(n)}</strong><small>${detail}</small></article>`).join('');
  $('#live').textContent = name+' loaded. '+r+' rows, '+m+' missing cells, '+d+' duplicate rows.';
  show(0);
}
function add(parent,tag,text,cls='') {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  parent.append(el);
  return el;
}
function show(index,p=0) {
  view=index;
  page=p;
  tabs.forEach((t,i)=>t.setAttribute('aria-pressed',i===view));
  const table = $('table');
  table.replaceChildren();
  $('.scroll').scrollLeft=0;
  const headings = [['Column','Type','Missing','Distinct','Distribution','Summary'],['Row',...data.headers],['Row','Matches row',...data.headers]][view];
  const head = table.createTHead().insertRow();
  headings.forEach(h=>add(head,'th',h).scope='col');
  const body = table.createTBody();
  const list = [report.columns,data.rows,report.duplicates][view];
  const start = page*10;
  list.slice(start,start+10).forEach((item,i)=>{
    const row = body.insertRow();
    if (view) {
      const num = view===1 ? start+i+1 : item.row;
      add(row,'th',num).scope='row';
      if (view===2) add(row,'td',item.original);
      data.rows[num-1].forEach(v=>add(row,'td',v.trim()?v:'Missing',v.trim()?'raw':'blank'));
      return;
    }
    const c=item;
    add(row,'th',c.name).scope='row';
    add(row.insertCell(),'span',c.type,c.type);
    const missing=add(row,'td',c.missing,c.missing?'warn':'');
    add(missing,'small',' '+percent(c.missing,report.rowCount));
    add(row,'td',fmt(c.distinct));
    const chart=add(row.insertCell(),'div','','bars');
    chart.setAttribute('aria-hidden','true');
    for (const n of c.bins || []) add(chart,'span','').style.height=100*n/Math.max(...c.bins)+'%';
    const summary=row.insertCell();
    if (c.type==='Number') {
      add(summary,'b','Mean '+fmt(c.mean));
      add(summary,'small','Range '+fmt(c.min)+' – '+fmt(c.max),'range');
    } else summary.textContent = !c.frequency?'No values':c.frequency===1?'All values unique':'Top: '+c.mode+' ('+c.frequency+')';
  });
  $('#note').textContent = list.length ? (start+1)+'–'+Math.min(start+10,list.length)+' of '+fmt(list.length)+[' columns',' rows',' repeated rows'][view]+(view?' · Row 1 is the first data row':' · Bars show numeric bins or top frequencies') : 'No duplicate rows found.';
  $('#pages').hidden=list.length<=10;
  $('#prev').disabled=!page;
  $('#next').disabled=start+10>=list.length;
}
tabs.forEach((t,i)=>t.onclick=()=>show(i));
$('#prev').onclick=()=>show(view,page-1);
$('#next').onclick=()=>show(view,page+1);
$('#load').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{
  const file=e.target.files[0];
  if (!file) return;
  e.target.value='';
  $('#load').disabled=$('#sample').disabled=true;
  try {
    if (file.size>DataSift.maxBytes) throw Error('CSV exceeds 5 MiB.');
    const bytes=await file.arrayBuffer();
    let text;
    try { text=new TextDecoder('utf-8',{fatal:true}).decode(bytes); }
    catch { throw Error('Save the CSV as UTF-8.'); }
    openData(text,file.name);
  } catch(err) {
    $('#error').textContent='Could not load file. '+err.message+' Previous dataset still shown.';
  } finally { $('#load').disabled=$('#sample').disabled=false; }
};
$('#export').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify({...report,fictionalSample:!$('#badge').hidden},null,2)],{type:'application/json'}));
  a.download='datasift-report.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
$('#sample').onclick=()=>openData(fictionalCSV,'store_orders.csv',true);
$('#sample').click();
