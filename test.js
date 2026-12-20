const test = require('node:test');
const assert = require('node:assert/strict');
const {parse,profile,maxBytes} = require('./core');
test('BOM, comma, escaped quotes, embedded CRLF',()=>{
  assert.deepEqual(parse('\uFEFFa,b\r\n"x,y","a""b\r\nc"\r\n'),{headers:['a','b'],rows:[['x,y','a"b\r\nc']]});
});
test('blank lines, lone CR and empty fields',()=>{
  assert.deepEqual(parse('a,b\r\r,\rx,').rows,[['',''],['x','']]);
});
test('quoted empty record',()=>assert.deepEqual(parse('a\n""').rows,[['']]));
test('bad quotes',()=>{
  for(const v of ['a"b','"a"b','"a']) assert.throws(()=>parse('x\n'+v),/Record 2/);
});
test('bad headers, nulls and widths',()=>{
  for(const v of ['','a','a,a\n1,2','a,\n1,2','x\n1,2','x,y\n1','x\n\0']) assert.throws(()=>parse(v));
});
test('byte cap',()=>assert.throws(()=>parse('x\n'+'é'.repeat(maxBytes/2)),/MiB/));
test('row boundary',()=>{
  const s='x\n'+'1\n'.repeat(25000);
  assert.equal(parse(s).rows.length,25000);
  assert.throws(()=>parse(s+'2'),/25,000/);
});
test('column and cell caps',()=>{
  const line=Array.from({length:100},(_,i)=>i).join(',');
  assert.throws(()=>parse(line+',x\na'),/100 columns/);
  assert.throws(()=>parse((line+'\n').repeat(2502)),/250,000/);
});
test('numeric stats and missing cells',()=>{
  const r=profile(parse('x,y\n-2, \n4,\n,'));
  const [x,y]=r.columns;
  assert.deepEqual([x.type,x.min,x.max,x.mean,r.missing,y.type],['Number',-2,4,1,4,'Empty']);
  assert.equal(x.bins.reduce((a,b)=>a+b),2);
});
test('categories, leading zeros, exact duplicates',()=>{
  const r=profile(parse('id,t\n01,A\n01, A\n01,A\n01,A'));
  assert.equal(r.columns[0].type,'Category');
  assert.equal(r.columns[1].frequency,4);
  assert.deepEqual(r.duplicates,[{row:3,original:1},{row:4,original:1}]);
});
test('constant and mixed fields',()=>{
  const [a,b]=profile(parse('x,y\n0,1\n0,no')).columns;
  assert.equal(a.bins[0],2);
  assert.equal(b.type,'Text');
});
