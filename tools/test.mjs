// SPDX-License-Identifier: Apache-2.0
// Run from the repository root with Node.js 22 or later.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {synthesize,unpack,wav} from '../docs/engine.mjs';
import {readKana} from '../docs/kana.mjs';
import {DEMO_URL,verify,encode,decode,shareCode,paintCode} from '../docs/transport.mjs';
import jsQR from '../docs/vendor/jsQR.js';
import qrcode from '../docs/vendor/qrcode.js';

const model=new Uint8Array(readFileSync('speakers/koyori/model/pico.bin'));
await verify(model);
const groups=unpack(model);
const count=groups.reduce((n,a)=>n+a.length,0);
assert.equal(count,1944);
assert.equal(groups.length,10);
assert.equal(model.length,4+groups.length*2+count/2);
assert.equal(encode(model).length,1594);
assert.throws(()=>unpack(model.slice(1)));
assert.throws(()=>decode('#P1.BAD'));
assert.throws(()=>decode('#P1.'+'Z'.repeat(1594)));
const altered=model.slice();
altered[329]^=1;
await assert.rejects(verify(decode('#P1.'+encode(altered))));
assert.deepEqual(decode('#P1.'+encode(model).toLowerCase()),model);

// Exercise the same drawing and encoding functions as the browser.
function scan(qr,scale) {
  let pixels;
  const ctx={fillStyle:'',fillRect(x,y,w,h) {
    if(this.fillStyle==='#fff') {
      pixels=new Uint8ClampedArray(w*h*4).fill(255);
      return;
    }
    for(let j=y;j<y+h;j++) for(let i=x;i<x+w;i++) {
      const p=(j*canvas.width+i)*4;
      pixels.fill(0,p,p+3);
    }
  }};
  const canvas={getContext:()=>ctx};
  paintCode(canvas,qr,scale);
  return jsQR(pixels,canvas.width,canvas.height,{inversionAttempts:'dontInvert'}).data;
}
assert.equal(DEMO_URL,'https://koyori.yosbase.dev/pico/');
for(const base of [DEMO_URL,'https://example.org/','https://pico.example.org/demo/','https://preview-12345.example.org/']) {
  const {qr,url}=shareCode(qrcode,base,model);
  assert.equal(url,base+'#P1.'+encode(model));
  assert.ok(url.length<2000);
  for(const scale of [2,8]) {
    const scanned=scan(qr,scale);
    assert.equal(scanned,url);
    assert.deepEqual(await verify(decode(new URL(scanned).hash)),model);
  }
  console.log('QR round trip',qr.getModuleCount(),'modules,',url.length,'characters');
}

assert.deepEqual(readKana('こんにちわ、こより|ぴ↓こです。'),readKana('コンニチワ、コヨリ　ピ↓コデス。'));
for(const invalid of ['','？','日本語','a','い↓い↓','↓','あ'.repeat(161)]) assert.throws(()=>readKana(invalid));
const samples=[
  ['こんにちわ、こより|ぴ↓こです。',58624],
  ['あお↓い|う↓みを、ゆっく↓り|ながめ↓ていました。',71552],
  ['あした、あ↓めが|ふ↓るの？',48256],
  ['わたしの|こ↓えわ、たったの|きゅ↓ーひゃく|きゅーじゅーろく|ば↓いとです。',97920],
];
for(const [text,count] of samples) {
  const pcm=synthesize(model,text);
  assert.equal(pcm.length,count);
  assert(pcm.every(x=>Number.isFinite(x)&&Math.abs(x)<=.951));
  assert(pcm.some(x=>Math.abs(x)>.25));
  const file=Buffer.from(wav(pcm));
  assert.equal(file.length,44+count*2);
  assert.equal(file.readUInt32LE(24),24000);
  assert.equal(file.readUInt16LE(22),1);
  assert.equal(file.readUInt16LE(34),16);
  console.log('WAV',count,'samples');
}
console.log('OK');
