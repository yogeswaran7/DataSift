'use strict';
const DataSift = (() => {
  const maxBytes = 5 * 1024 * 1024;
  function parse(input) {
    if (new TextEncoder().encode(input).length > maxBytes) throw Error('CSV exceeds 5 MiB.');
    const text = input.replace(/^\uFEFF/, '');
    if (text.includes('\0')) throw Error('Unexpected null character. Use a UTF-8 CSV.');
    const rows = [];
    let headers, row = [], field = '', quoted = false, closed = false;
    function fail(reason) {
      throw Error('Record ' + (headers ? rows.length + 2 : 1) + ': ' + reason);
    }
    function pushField() {
      if (row.length >= 100) fail('Maximum 100 columns.');
      row.push(field);
      field = '';
      closed = false;
    }
    function finish() {
      if (!row.length && !field && !closed) return;
      pushField();
      if (!headers) {
        headers = row.map(h => h.trim());
        if (headers.includes('')) fail('Column names cannot be blank.');
        if (new Set(headers).size !== headers.length) fail('Column names must be unique.');
      } else {
        if (row.length !== headers.length) fail('Expected ' + headers.length + ' fields, found ' + row.length + '.');
        if (rows.length >= 25000) fail('Maximum 25,000 data rows.');
        if ((rows.length + 1) * headers.length > 250000) fail('Maximum 250,000 data cells.');
        rows.push(row);
      }
      row = [];
    }
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c !== '"') field += c;
        else if (text[i+1] === '"') { field += '"'; i++; }
        else { quoted = false; closed = true; }
      } else if (c === ',') pushField();
      else if (c === '\n' || c === '\r') {
        finish();
        if (c === '\r' && text[i+1] === '\n') i++;
      } else if (closed) fail('Unexpected text after closing quote.');
      else if (c === '"') {
        if (field) fail('Quote inside unquoted field.');
        quoted = true;
      } else field += c;
    }
    if (quoted) fail('Unclosed quoted field.');
    finish();
    if (!headers || !rows.length) throw Error('Include a header and at least one data row.');
    return {headers, rows};
  }

  function profile({headers, rows}) {
    const first = new Map(), duplicates = [];
    rows.forEach((row, i) => {
      const key = JSON.stringify(row);
      if (first.has(key)) duplicates.push({row:i+1, original:first.get(key)});
      else first.set(key, i+1);
    });
    const columns = headers.map((name, i) => {
      const values = rows.map(r => r[i].trim()).filter(Boolean);
      const counts = new Map();
      for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
      const info = {name, missing:rows.length-values.length, distinct:counts.size};
      if (!values.length) return {...info,type:'Empty'};
      if (values.every(v => /^[+-]?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(v) && Number.isFinite(+v))) {
        const nums = values.map(Number);
        const min = Math.min(...nums), max = Math.max(...nums);
        const scale = Math.max(Math.abs(min),Math.abs(max)) || 1;
        const avg = nums.reduce((s,n)=>s+n/scale,0)/nums.length;
        const mean = Math.min(1,Math.max(-1,avg))*scale;
        const bins = Array(12).fill(0);
        for (const n of nums) {
          const ratio = min === max ? 0 : (n/scale-min/scale)/(max/scale-min/scale);
          bins[Math.min(11, Math.floor(ratio*12))]++;
        }
        return {...info,type:'Number',min,max,mean,bins};
      }
      const top = [...counts].sort((a,b)=>b[1]-a[1]).slice(0,12);
      return {...info,type:counts.size === values.length ? 'Text':'Category',
        mode:top[0][0],frequency:top[0][1],bins:top.map(pair=>pair[1])};
    });
    return {rowCount:rows.length,columnCount:headers.length,missing:columns.reduce((s,c)=>s+c.missing,0),
      duplicateCount:duplicates.length,duplicates,columns};
  }
  return {parse,profile,maxBytes};
})();
if (typeof module !== 'undefined') module.exports = DataSift;
