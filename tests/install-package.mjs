import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
test('installed app opens the same CRM origin and provides PNG icons for Android and iOS',()=>{
 const m=JSON.parse(fs.readFileSync('manifest.json','utf8'));
 assert.equal(m.display,'standalone');assert.equal(m.scope,'./');assert.equal(m.start_url,'./');assert.equal(m.name,'Melati Mas CRM');
 for(const icon of m.icons){const bytes=fs.readFileSync(icon.src);assert.equal(bytes.subarray(1,4).toString(),'PNG');const n=Number(icon.sizes.split('x')[0]);assert.equal(bytes.readUInt32BE(16),n);assert.equal(bytes.readUInt32BE(20),n);}
 const apple=fs.readFileSync('assets/apple-touch-icon.png');assert.equal(apple.readUInt32BE(16),180);
 const html=fs.readFileSync('index.html','utf8');assert.match(html,/apple-mobile-web-app-capable/);assert.match(html,/apple-touch-icon.png/);
});
test('Android association targets only this signed package and declared web origin',()=>{
 const a=JSON.parse(fs.readFileSync('.well-known/assetlinks.json','utf8'));
 assert.equal(a.length,1);assert.equal(a[0].target.package_name,'id.melatimas.crm');assert.match(a[0].target.sha256_cert_fingerprints[0],/^([A-F0-9]{2}:){31}[A-F0-9]{2}$/);
 const xml=fs.readFileSync('android/app/src/main/AndroidManifest.xml','utf8');assert.match(xml,/https:\/\/melatimasleads-git-feature-v2-crm-devel-7b8c22-zarifin8891-spec.vercel.app\//);assert.match(xml,/usesCleartextTraffic="false"/);assert.doesNotMatch(xml,/WebView|addJavascriptInterface|READ_CONTACTS|READ_EXTERNAL_STORAGE/);
});
