import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer } from 'vite';
import { createDatabase } from '../inventory-be/src/config/database.js';
import { defineOrder } from '../inventory-be/src/models/Order.js';
import { createApp } from '../inventory-be/src/app.js';

const db = createDatabase();
const schema = 'browser_verify_' + crypto.randomUUID().replaceAll('-', '');
const children = [];
const profile = await mkdtemp(path.join(tmpdir(), 'lab5-browser-'));
let backend, vite, browser, socket, created;
function launch(command, args, env = process.env) {
  const child = spawn(command, args, { env, windowsHide: true, stdio: 'ignore' });
  children.push(child);
  return child;
}
async function until(fn, timeout = 30000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const result = await fn();
    if (result) return result;
    await delay(250);
  }
  throw Error('Timed out waiting for ' + fn.toString().slice(0,160));
}
try {
  await db.createSchema(schema);
  created = true;
  const Order = defineOrder(db).schema(schema);
  await Order.sync();
  backend = createApp({ Order }).listen(0, '127.0.0.1');
  await once(backend, 'listening');
  const env = { ...process.env, INVENTORY_BE_URL: 'http://127.0.0.1:' + backend.address().port };
  // Avoid taking over ports used by the normal portal.
  async function service(args, variable, healthPath) {
    const probe = (await import('node:net')).createServer().listen(0, '127.0.0.1');
    await once(probe, 'listening');
    const port = probe.address().port;
    await new Promise(resolve => probe.close(resolve));
    env[variable] = String(port);
    const url = 'http://127.0.0.1:' + port;
    const child = launch(process.execPath, args, env);
    await until(async () => {
      if (child.exitCode !== null) throw Error('Service exited: ' + args.join(' '));
      return fetch(url + healthPath).then(r => r.ok, () => false);
    });
    return url;
  }
  for (const id of ['apex','vanguard','nexus']) {
    const prefix = 'SUPPLIER_' + id.toUpperCase();
    env[prefix + '_URL'] = await service(['scripts/start-supplier.js', id], prefix + '_PORT', '/products');
  }
  const manager = await service(['inventory-manager/src/server.js'], 'INVENTORY_MANAGER_PORT', '/api/health');
  vite = await createServer({ root: 'inventory-fe', server: { host: '127.0.0.1', port: 0, proxy: { '/api': { target: manager } } } });
  await vite.listen();
  browser = launch(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    ['--headless=new','--disable-gpu','--disable-extensions','--no-first-run','--remote-debugging-port=0','--user-data-dir=' + profile,'about:blank']);
  const port = await until(() => readFile(path.join(profile,'DevToolsActivePort'),'utf8').then(s => s.split(/\r?\n/)[0], () => false));
  const [page] = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await once(socket, 'open');
  let id = 0;
  const pending = new Map();
  socket.onmessage = ({data}) => {
    const msg = JSON.parse(data);
    if (!pending.has(msg.id)) return;
    const {resolve,reject} = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(Error(msg.error.message)); else resolve(msg.result);
  };
  const call = (method, params = {}) => new Promise((resolve,reject) => {
    pending.set(++id, {resolve,reject});
    socket.send(JSON.stringify({id,method,params}));
  });
  const evaluate = async expression => {
    const r = await call('Runtime.evaluate',{expression,returnByValue:true});
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const suppliersOnly = process.argv.includes('--suppliers');
  await call('Page.navigate',{url:'http://127.0.0.1:' + vite.httpServer.address().port});
  await until(() => evaluate("document.querySelector('.status')?.innerText === 'Ready'"));
  if (suppliersOnly) await evaluate( `
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (...args) => {
      const response = await originalFetch(...args);
      if (response.url.endsWith('/api/chat')) window.lastChatStream = response.clone().text();
      return response;
    }; true`);
  const doc = await readFile(suppliersOnly ? 'SUPPLIER_TEST_PROMPTS.md' : 'TEST_PROMPTS.md','utf8');
  let cases = [...doc.matchAll(/^\| \d+ \| ([^|]+?) \| ([^|]+?) \|/gm)];
  assert.equal(cases.length,suppliersOnly ? 6 : 10);
  const duplicateCheck = process.argv.includes('--duplicate');
  if (duplicateCheck) cases = [
    ['', 'Order GTA6', 'Order #1 is PENDING: 1 \u00d7 GTA 6 from Vanguard Wholesale.'],
    ['', 'Order GTA6', 'Order #1 already exists for 1 \u00d7 GTA 6. No duplicate was created.'],
    ['', 'Order 2 copies of GTA6', 'Order #2 is PENDING: 2 \u00d7 GTA 6 from Vanguard Wholesale.'],
    ['', 'Please place an order for GTA 6', 'Order #1 already exists for 1 \u00d7 GTA 6. No duplicate was created.']
  ];
  for (const [i,[,query,expected]] of cases.entries()) {
    if (duplicateCheck && i === 3) {
      await call('Page.reload');
      await until(() => evaluate("document.querySelector('.status')?.innerText === 'Ready' && !document.querySelector('.message')"));
    }
    const messageNumber = duplicateCheck && i === 3 ? 1 : i + 1;
    const before = await Order.count();
    await evaluate("document.querySelector('#query').focus()");
    await call('Input.insertText',{text:query});
    assert.equal(await evaluate("document.querySelector('#query').value"),query);
    const start = Date.now();
    const point = await evaluate("(()=>{const r=document.querySelector('button.send').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
    for (const type of ['mousePressed','mouseReleased']) await call('Input.dispatchMouseEvent',{...point,type,button:'left',clickCount:1});
    await until(() => evaluate("document.querySelectorAll('.message.assistant').length === " + messageNumber + " && !document.querySelector('#query').disabled"), 360000);
    const reply = await evaluate("[...document.querySelectorAll('.message.assistant .bubble')].at(-1).innerText.trim()");
    console.log((i+1) + ' | ' + Math.round((Date.now()-start)/1000) + 's | ' + reply);
    if (suppliersOnly) {
      const capture = await call('Runtime.evaluate',{expression:'window.lastChatStream',awaitPromise:true,returnByValue:true});
      const body = capture.result.value;
      const frame = body.match(/event: done\ndata: (.+)/);
      assert.ok(frame, body);
      assert.deepEqual(JSON.parse(frame[1]).routesUsed, ['delegate_to_supplier_agent']);
    }
    assert.equal(reply,expected);
    assert.equal(await Order.count(),before + Number(/^Order #\d+ is PENDING/.test(expected)));
  }
  console.log('All ' + cases.length + ' browser submissions passed.');
  await call('Browser.close').catch(() => {});
} finally {
  socket?.close();
  for (const child of children.reverse()) if (child.exitCode === null) child.kill();
  await vite?.close();
  if (backend) await new Promise(resolve => backend.close(resolve));
  if (created) await db.dropSchema(schema);
  await db.close();
  await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:300});
}
