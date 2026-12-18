'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {setTimeout: wait} = require('node:timers/promises');

function artwork(opacity = 60) {
  if (!Number.isInteger(opacity) || opacity < 10 || opacity > 90) throw Error('opacity');
  const css = fs.readFileSync(path.join(__dirname, 'assets', 'eclipse.css'), 'utf8');
  const image = fs.readFileSync(path.join(__dirname, 'assets', 'eclipse.jpg'));
  const sum = createHash('sha256').update(image).update(css).digest('hex');
  if (sum !== '00949609dc5b0ee23fac3b8cc42eb95c609e754fd4727a1c44553fc772328250') {
    throw Error('artwork');
  }
  return css.replace('OPACITY', String(opacity / 100)).replace('ARTWORK', image.toString('base64'));
}

function isApp(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'app:' && u.host === '-' && !u.username && !u.password &&
      !['/detached-window.html', '/application-network'].includes(u.pathname);
  } catch { return false; }
}

// Only the pipes of the freshly spawned GUI. No TCP, endpoint discovery or page scripts.
async function paint(child, opacity, matches = isApp) {
  const [tx, rx] = child.stdio.slice(3, 5);
  let buffer = '', seq = 0, active, closed = false;
  const stop = () => {
    closed = true;
    active?.reject(Error('disconnected'));
  };
  child.once('error', stop);
  child.once('exit', stop);
  tx.on('error', stop);
  rx.on('error', stop);
  rx.on('end', stop);
  rx.setEncoding('utf8');
  function receive(chunk) {
    buffer += chunk;
    if (buffer.length > 16 * 1024 * 1024) return stop();
    for (let n; (n = buffer.indexOf('\0')) >= 0;) {
      const raw = buffer.slice(0, n);
      buffer = buffer.slice(n + 1);
      if (!raw || !active) continue;
      let reply;
      try { reply = JSON.parse(raw); } catch { return stop(); }
      if (reply.id !== seq) continue;
      if (reply.error) active.reject(Error(active.method));
      else active.resolve(reply.result);
    }
  }
  rx.on('data', receive);
  async function call(method, params = {}, sessionId) {
    if (closed) throw Error('disconnected');
    let timer;
    try {
      return await new Promise((resolve, reject) => {
        active = {resolve, reject, method};
        timer = setTimeout(() => reject(Error('timeout')), 10000);
        tx.write(JSON.stringify({id: ++seq, method, params, sessionId}) + '\0');
      });
    } finally { clearTimeout(timer); active = null; }
  }
  let sessionId;
  try {
    const text = artwork(opacity);
    const until = Date.now() + 30000;
    while (Date.now() < until) {
      const {targetInfos} = await call('Target.getTargets', {filter:[{type:'page'}]});
      const target = targetInfos.find(t => t.type === 'page' && !t.openerId && matches(t.url));
      if (!target) { await wait(350); continue; }
      // During first paint the page target may still point at a provisional document.
      await wait(1100);
      ({sessionId} = await call('Target.attachToTarget', {targetId:target.targetId, flatten:true}));
      let frame;
      while (Date.now() < until) {
        const {frameTree} = await call('Page.getFrameTree', {}, sessionId);
        const next = frameTree.frame;
        if (matches(next.url) && frame && frame.loaderId === next.loaderId) break;
        frame = matches(next.url) ? next : null;
        await wait(450);
      }
      if (!frame || Date.now() >= until) throw Error('no-window');
      await call('DOM.enable', {}, sessionId);
      await call('CSS.enable', {}, sessionId);
      const {styleSheetId} = await call('CSS.createStyleSheet',
        {frameId:frame.id, force:true}, sessionId);
      await call('CSS.setStyleSheetText', {styleSheetId, text}, sessionId);
      await wait(750);
      const stored = await call('CSS.getStyleSheetText', {styleSheetId}, sessionId);
      if (stored.text !== text) throw Error('readback');
      return;
    }
    throw Error('no-window');
  } finally {
    if (sessionId && !closed) {
      await call('Target.detachFromTarget', {sessionId}).catch(() => {});
    }
    // The runtime can quit on pipe EOF. Stop processing data but do not close
    // the parent's descriptors until the GUI itself has exited.
    buffer = '';
    rx.removeListener('data', receive);
    rx.resume();
    const release = () => { tx.destroy(); rx.destroy(); };
    if (child.exitCode != null || child.signalCode != null || !child.pid) release();
    else child.once('exit', release);
  }
}
module.exports = {paint, artwork, isApp};
