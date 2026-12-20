// Blick in die laufende App: look.mjs PORT BILD AUSDRUCK   (Port der Fernsteuerung von WebView2)
import fs from 'node:fs';
const [, , port, picture, expression] = process.argv;
let page;
for (let i = 0; i < 200 && !page; i++) {
  try {
    page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(p => p.type === 'page' && p.url.includes('127.0.0.1'));
  } catch {}
  if (!page) await new Promise(done => setTimeout(done, 300));
}
if (!page) throw new Error('Kein Fenster der App gefunden');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(done => (socket.onopen = done));
const waiting = {};
let id = 0;
socket.onmessage = event => {
  const m = JSON.parse(event.data);
  waiting[m.id]?.(m.result);
};
const command = (method, params) =>
  new Promise(done => {
    waiting[++id] = done;
    socket.send(JSON.stringify({ id, method, params }));
  });
for (let i = 0; i < 200; i++) {
  const { result } = await command('Runtime.evaluate', { expression: `document.querySelector('#play')?.disabled === false`, returnByValue: true });
  if (result.value) break;
  await new Promise(done => setTimeout(done, 300));
}
const { result } = await command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
console.log(JSON.stringify(result.value ?? result));
fs.writeFileSync(picture, Buffer.from((await command('Page.captureScreenshot', { format: 'jpeg', quality: 70 })).data, 'base64'));
socket.close();
