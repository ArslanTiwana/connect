import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
const t=JSON.parse(await readFile(new URL('../../design-tokens.json',import.meta.url),'utf8'));
function luminance(hex){
  const rgb=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
test('light is the default and token keys match',()=>{
  assert.equal(t.defaultMode,'light');
  assert.deepEqual(Object.keys(t.colors.light).sort(),Object.keys(t.colors.dark).sort());
});
for(const [mode,c] of Object.entries(t.colors)) test(mode+' text contrast',()=>{
  for(const [fg,bg] of [['heading','canvas'],['ink','surface'],['muted','surface'],['onInk','ink'],['onCoral','coral'],['coral','surface']]){
    assert(contrast(c[fg],c[bg])>=4.5,`${mode}: ${fg} / ${bg}`);
  }
});
