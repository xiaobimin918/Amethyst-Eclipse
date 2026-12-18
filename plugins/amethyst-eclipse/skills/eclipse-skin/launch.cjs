'use strict';
const {spawn, fork, execFileSync} = require('node:child_process');
const {artwork, paint} = require('./pane.cjs');
const {homedir} = require('node:os');
const app = '/Applications/ChatGPT.app';
const id = 'com.openai.codex';
const bin = `${app}/Contents/MacOS/ChatGPT`;
const builds = new Map([
  ['26.1212.42035','42895'],
  ['26.1215.22330','43690']
]);
const run = (file,...args) => execFileSync(file,args,{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();

function running() {
  return !!run('/usr/bin/lsappinfo','find',`bundleID=${id}`);
}

function verify(opacity) {
  const info = key => run('/usr/bin/plutil','-extract',key,'raw',`${app}/Contents/Info.plist`);
  if (process.platform !== 'darwin' || info('CFBundleIdentifier') !== id ||
      info('CFBundleExecutable') !== 'ChatGPT') throw Error('check');
  const version = info('CFBundleShortVersionString');
  const build = info('CFBundleVersion');
  if (builds.get(version) !== build) {
    if (/^[\d.]+$/.test(version) && /^\d+$/.test(build)) {
      console.log(`ChatGPT ${version} (${build})`);
    }
    throw Error('version');
  }
  run('/usr/bin/codesign','--verify','--strict','--deep','-R',
    `=anchor apple generic and identifier "${id}" and certificate leaf[subject.OU] = "2DC432GLL2"`,app);
  artwork(opacity);
  return `${version} (${build})`;
}

// The parent is a short-lived interactive command. The child owns only the
// fresh application's pipe, and exits with that application, never at login.
async function session(opacity) {
  if (running()) throw Error('running');
  const child = spawn(bin,['--remote-debugging-pipe'],{
    cwd:homedir(),stdio:['ignore','ignore','ignore','pipe','pipe']
  });
  await paint(child,opacity);
}

const messages = {
  running:'请保存工作并用 Command + Q 退出 ChatGPT 后再试。未连接现有窗口。',
  version:'[V1] 尚未核对此版本。请从原图标打开客户端，把上面的版本号发给我更新皮肤。无需降级。',
  artwork:'壁纸校验未通过，已停止。',
  opacity:'请输入 10 到 90 的整数。',
  check:'启动前校验未通过。未启动客户端，请检查应用签名、插件安装和系统工具。',
  disconnected:'[P1] 客户端没有保持私有管道连接。未确认加载壁纸。',
  timeout:'[P2] 私有管道未在限时内响应。未确认加载壁纸。',
  'no-window':'[W1] 未找到稳定的主窗口。未加载壁纸。',
  style:'[S1] 窗口未接受样式或回读校验失败。',
  failed:'[E1] 未确认主窗口加载了样式。请正常退出后从原图标启动，不要重复启动。',
  ready:'[S0] 窗口已回传相同的样式表。请目视确认壁纸，正常退出后本次皮肤失效。'
};
function finish(status) {
  console.log(messages[status] || messages.failed);
  process.exitCode = status === 'ready' ? 0 : 1;
}
function report(status) {
  if (process.connected) process.send(status,()=>{if(process.connected) process.disconnect();});
}
function main() {
  const mode = process.argv[2] || '--check';
  const opacity = Number(process.argv[3] ?? 60);
  if (mode === '--session' && process.send) {
    verify(opacity);
    session(opacity).then(()=>report('ready'),e=>{
      const reason = e.message;
      if (['running','disconnected','timeout','no-window'].includes(reason)) report(reason);
      else if (reason === 'readback' || reason.startsWith('CSS.')) report('style');
      else report('failed');
    });
    return;
  }
  if (!['--check','--launch'].includes(mode)) throw Error('failed');
  const version = verify(opacity);
  if (mode === '--check') {
    console.log(`ChatGPT ${version} 签名和壁纸校验通过。` + (running() ? '当前客户端正在运行。' : '当前客户端已退出。'));
    return;
  }
  if (running()) throw Error('running');
  if (!process.stdin.isTTY) throw Error('check');
  console.log(`实验性壁纸 · ChatGPT ${version} · 强度 ${opacity}%`);
  console.log('只为本次新启动的客户端开启高权限私有调试管道，注入本地 CSS。');
  console.log('不开网络调试端口。Node 辅助进程会保留到退出客户端。');
  const line = require('node:readline').createInterface({input:process.stdin,output:process.stdout});
  line.question('输入 Y 并回车启动，其他输入取消：', answer => {
    line.close();
    if (answer.trim().toUpperCase() === 'Y') start(opacity);
  });
}
function start(opacity) {
  const helper = fork(__filename,['--session',String(opacity)],{
    detached:true, stdio:['ignore','ignore','ignore','ipc'],execArgv:[]
  });
  let replied = false;
  helper.on('error',()=>finish('failed'));
  helper.once('message',status=>{replied=true;finish(status);});
  helper.once('disconnect',()=>{if (!replied) finish('failed');});
  helper.unref();
}
try { main(); } catch (e) { finish(Object.hasOwn(messages,e.message) ? e.message : 'check'); }
