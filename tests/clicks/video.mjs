// Macht aus Einzelbildern ein Video (H.264 in MP4), das jeder Browser abspielt. Packen kann Edge selbst, es braucht kein weiteres Programm.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';

const EDGE = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].map(folder => path.join(folder ?? '', 'Microsoft/Edge/Application/msedge.exe')).find(file => fs.existsSync(file));
const RATE = 30;

const PAGE = `<!doctype html><script type="module">
const job = await (await fetch('job')).json(), canvas = new OffscreenCanvas(job.width, job.height), g = canvas.getContext('2d'), parts = [], list = [];
g.imageSmoothingQuality = 'high';
let extra = null, failed = '';
const encoder = new VideoEncoder({ error: (e) => { failed = String(e); }, output: (chunk, meta) => {
  const bytes = new Uint8Array(chunk.byteLength); chunk.copyTo(bytes); parts.push(bytes); list.push([bytes.length, chunk.type === 'key', chunk.timestamp]);
  if (meta?.decoderConfig?.description) { const d = meta.decoderConfig.description; extra = [...new Uint8Array(d.buffer ?? d)]; }
} });
encoder.configure({ codec: 'avc1.640028', width: job.width, height: job.height, framerate: ${RATE}, bitrate: job.bitrate, bitrateMode: 'variable', latencyMode: 'quality', hardwareAcceleration: job.hardware ?? 'no-preference', avc: { format: 'avc' } });
const load = async (n) => createImageBitmap(await (await fetch('frame/' + n)).blob());
for (let i = 0; i < job.frames.length && !failed; i++) {
  const [first, second, mix] = job.frames[i], one = await load(first);
  g.globalAlpha = 1; g.drawImage(one, 0, 0, job.width, job.height); one.close();
  if (mix) { const two = await load(second); g.globalAlpha = mix; g.drawImage(two, 0, 0, job.width, job.height); two.close(); }
  const frame = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / ${RATE}), duration: Math.round(1e6 / ${RATE}) });
  encoder.encode(frame, { keyFrame: i % 90 === 0 }); frame.close();
  while (encoder.encodeQueueSize > 4) await new Promise((done) => setTimeout(done, 2));
}
if (!failed) await encoder.flush().catch((e) => { failed = String(e); });
await fetch('done', { method: 'POST', body: new Blob([JSON.stringify({ failed, extra, list }), '\\n', ...parts]) });
</script>`;

// ---------------------------------------------------------------- MP4: lauter Kästen aus Länge, Name und Inhalt
const u16 = (...n) => Buffer.concat(n.map(v => { const b = Buffer.alloc(2); b.writeUInt16BE(v); return b; }));
const u32 = (...n) => Buffer.concat(n.map(v => { const b = Buffer.alloc(4); b.writeUInt32BE(v); return b; }));
const box = (name, ...parts) => { const body = Buffer.concat(parts); return Buffer.concat([u32(body.length + 8), Buffer.from(name, 'latin1'), body]); };
const full = (name, flags, ...parts) => box(name, u32(flags), ...parts);
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

function mp4({ extra, list }, data, width, height) {
  const scale = RATE * 1000, step = 1000, length = list.length * step, keys = list.flatMap(([, key], i) => (key ? [i + 1] : []));
  const picture = box('avc1', Buffer.alloc(6), u16(1), Buffer.alloc(16), u16(width, height), u32(0x480000, 0x480000, 0), u16(1), Buffer.alloc(32), u16(24, 0xffff), box('avcC', Buffer.from(extra)));
  const moov = offset => box('moov',
    full('mvhd', 0, u32(0, 0, scale, length, 0x10000), u16(0x100), Buffer.alloc(10), MATRIX, Buffer.alloc(24), u32(2)),
    box('trak',
      full('tkhd', 3, u32(0, 0, 1, 0, length), Buffer.alloc(8), u16(0, 0, 0, 0), MATRIX, u32(width * 65536, height * 65536)),
      box('mdia',
        full('mdhd', 0, u32(0, 0, scale, length), u16(0x55c4, 0)),
        full('hdlr', 0, u32(0), Buffer.from('vide'), Buffer.alloc(12), Buffer.from('video\0')),
        box('minf', full('vmhd', 1, Buffer.alloc(8)), box('dinf', full('dref', 0, u32(1), full('url ', 1))),
          box('stbl', full('stsd', 0, u32(1), picture), full('stts', 0, u32(1, list.length, step)), full('stss', 0, u32(keys.length, ...keys)), full('stsc', 0, u32(1, 1, list.length, 1)),
            full('stsz', 0, u32(0, list.length, ...list.map(([size]) => size))), full('stco', 0, u32(1, offset)))))));
  const start = box('ftyp', Buffer.from('isom'), u32(512), Buffer.from('isomiso2avc1mp41'));
  return Buffer.concat([start, moov(start.length + moov(0).length + 8), box('mdat', data)]);   // der Bauplan steht vorn, damit es beim Laden gleich losgeht
}

/** Jede Rolle ist [bild] oder [bild, bild, mischung] mit Dateinamen. Das Ergebnis läuft mit 30 Bildern pro Sekunde. */
export async function encode(frames, target, { width, height, bitrate, hardware }) {
  const files = [...new Set(frames.flatMap(([a, b]) => (b ? [a, b] : [a])))], numbers = new Map(files.map((file, i) => [file, i]));
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'submerged-video-'));
  let browser;
  const result = await new Promise((done, fail) => {
    const server = http.createServer((request, answer) => {
      if (request.url === '/') { answer.setHeader('Content-Type', 'text/html'); answer.end(PAGE); }
      else if (request.url === '/job') answer.end(JSON.stringify({ width, height, bitrate, hardware, frames: frames.map(([a, b, mix]) => [numbers.get(a), b ? numbers.get(b) : 0, mix ?? 0]) }));
      else if (request.url.startsWith('/frame/')) fs.createReadStream(files[Number(request.url.slice(7))]).pipe(answer);
      else if (request.url === '/done') { const parts = []; request.on('data', part => parts.push(part)); request.on('end', () => { answer.end(); server.close(); done(Buffer.concat(parts)); }); }
      else { answer.statusCode = 404; answer.end(); }
    }).listen(0, '127.0.0.1', () => {
      browser = spawn(EDGE, ['--headless=new', `--user-data-dir=${data}`, '--no-first-run', `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' });
      setTimeout(() => fail(new Error('Zeit um beim Packen von ' + target)), 300000).unref();
    });
  }).finally(() => { try { execFileSync('taskkill', ['/T', '/F', '/PID', String(browser.pid)], { stdio: 'ignore' }); } catch {} });
  try { fs.rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch {}
  const end = result.indexOf(10), info = JSON.parse(result.subarray(0, end));
  if (info.failed || info.list.length !== frames.length || info.list.some(([, , at], i) => i && at <= info.list[i - 1][2])) throw new Error(`${target}: ${info.failed || 'Bilder fehlen oder stehen in falscher Reihenfolge'}`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, mp4(info, result.subarray(end + 1), width, height));
  console.log(`${path.basename(target)}: ${frames.length} Bilder, ${(frames.length / RATE).toFixed(1)} Sekunden, ${Math.round(fs.statSync(target).size / 1024)} KB`);
}
