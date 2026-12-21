const { app, BrowserWindow, globalShortcut, desktopCapturer, nativeImage } = require('electron');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const dir = fs.mkdtempSync(require('node:path').join(app.getPath('temp'), 'lens-test-'));
app.setPath('userData', dir);
fs.writeFileSync(dir + '/study.json', JSON.stringify({settings:{endpoint:'http://localhost:1234/v1'}}));
let shortcut;
globalShortcut.register = (_, fn) => { shortcut = fn; return true; };
global.fetch = async (_, options) => {
  const query = JSON.parse(JSON.parse(options.body).messages[1].content);
  const reply = query.term ? { meaning:'测试词义' } : { translation:'测试译文', explanation:'说明' };
  return { ok:true, json:async()=>({choices:[{message:{content:JSON.stringify(reply)}}]}) };
};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(fn) {
  for (let i=0; i<150; i++) {
    const value = await fn();
    if (value) return value;
    await pause(100);
  }
  throw Error('Timed out: ' + fn);
}
const find = name => BrowserWindow.getAllWindows().find(w => w.webContents.getURL().endsWith(name));
async function check() {
  const main = await until(()=>find('index.html'));
  const run = (win, js) => win.webContents.executeJavaScript(js);
  const png = await run(main, `(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=900; canvas.height=160;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,900,160);
    ctx.fillStyle='black';ctx.font='48px Arial';ctx.fillText('Hello world. Good morning!',40,94);
    return canvas.toDataURL();
  })()`);
  desktopCapturer.getSources = async () => [{thumbnail:nativeImage.createFromDataURL(png)}];
  await shortcut();
  async function selectRegion() {
    const capture = await until(()=>find('capture.html'));
    await until(() => run(capture, 'ready'));
    await run(capture, `(() => {
      const canvas = document.querySelector('canvas');
      canvas.setPointerCapture = () => {};
      canvas.dispatchEvent(new PointerEvent('pointerdown', {clientX:0, clientY:0, pointerId:1}));
      canvas.dispatchEvent(new PointerEvent('pointerup', {clientX:innerWidth, clientY:innerHeight, pointerId:1}));
    })()`);
  }
  await selectRegion();
  const panel = await until(()=>find('panel.html'));
  const js = code => run(panel,code);
  await until(()=>js("document.querySelectorAll('.translate').length"));
  const saved = await run(main, 'window.lens.data()');
  assert.equal(saved.captures.length, 1);
  assert.equal(saved.captures[0].sentences[0].original, 'Hello world.');
  await js("document.querySelector('#edit').click(); document.querySelector('#editor').value='Hello again. Good morning!'; document.querySelector('#edit').click()");
  await until(()=>js("document.querySelector('#editor').hidden"));
  assert.equal(await js("document.querySelectorAll('.translate').length"),2);
  await js("document.querySelectorAll('.translate')[1].click()");
  await until(()=>js("document.querySelector('#answer').textContent.includes('测试译文')"));
  await js("document.querySelector('.term').click()");
  await until(()=>js("document.querySelector('#answer').textContent.includes('测试词义')"));
  const data = await run(main, 'window.lens.data()');
  assert.equal(data.captures.length,1);
  assert.equal(data.captures[0].id, saved.captures[0].id);
  assert.equal(data.captures[0].original, 'Hello again. Good morning!');
  assert.equal(data.captures[0].sentences[1].translation,'测试译文');
  assert.equal(data.words[0].term,'Hello');
  await js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
  await until(()=>!find('panel.html'));
  await run(main, "document.querySelector('#draft').value='Unfinished'; document.querySelector('#source').value='Test game'; document.querySelector('#capture').click()");
  await selectRegion();
  await until(async () => (await run(main, 'window.lens.data()')).captures.length === 2);
  const latest = JSON.parse(fs.readFileSync(dir + '/study.json', 'utf8'));
  assert.equal(latest.captures[0].source, 'Test game');
  assert.equal(await run(main, "document.querySelector('#draft').value"), 'Unfinished');
  console.log('Auto-save in both windows, OCR, translation, lookup, save and Escape passed');
}
require('../src/main.cjs');
app.whenReady().then(check).then(()=>app.exit(0)).catch(e=>{console.error(e);app.exit(1)});



