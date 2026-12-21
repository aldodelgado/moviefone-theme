const postcss = require('postcss');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const root = postcss.parse(fs.readFileSync('dist/moviefone.css','utf8'));
let count=0;
root.walkRules(r=>{
  count++;
  assert(!r.selector.includes('.css-'), 'generated class');
  assert(!r.selector.includes(':nth-child('), 'positional selector');
  const seen=new Set();
  r.walkDecls(d=>{
    assert(!seen.has(d.prop),d.prop);
    seen.add(d.prop);
    assert(d.value.trim() && !d.important);
  });
});
assert(count>10);
console.log('PostCSS parsed '+count+' rules');
