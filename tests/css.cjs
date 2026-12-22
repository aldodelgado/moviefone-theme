const postcss = require('postcss');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const root = postcss.parse(fs.readFileSync('dist/moviefone.css','utf8'));
let count=0;
root.walkRules(r=>{
  count++;
  assert(!r.selector.includes('.css-'), 'generated class');
  assert(!r.selector.includes(':nth-child('), 'positional selector');
  // The native control bar shares space with text cues on short screens.
  if (r.selectors.some(selector => /\.osdControls(?::[\w-]+)*$/.test(selector))) {
    assert(!r.nodes.some(d => /^(background($|-)|box-shadow)/.test(d.prop)), 'preserve caption visibility');
  }
  const seen=new Set();
  r.walkDecls(d=>{
    assert(!seen.has(d.prop),d.prop);
    seen.add(d.prop);
    assert(d.value.trim() && !d.important);
  });
});
assert(count>10);
// Keep horizontal containment out of the page, mobile/TV and the moving track.
const frames = [];
root.walkDecls('overflow-x', d => {
  const selector = d.parent.selector;
  assert.match(selector, /^html\.layout-desktop .*\.emby-scroller\[data-scroll-mode-x="custom"\]:has\(> \.scrollSlider\.animatedScrollX/s);
  if (d.value === 'hidden') assert.match(selector, /:focus-visible/);
  frames.push(d.value);
});
assert.deepEqual(frames, ['clip', 'hidden']);
root.walkRules(rule => {
  if (rule.selector.includes('#homeTab') && rule.selector.includes('.sectionTitle')) {
    assert(!rule.nodes.some(d => d.prop?.startsWith('padding')), 'keep native heading alignment');
  }
});
console.log('PostCSS parsed '+count+' rules');
