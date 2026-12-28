// What this computer has to run a model on, and which models suit it.
import os from 'node:os';
import { execFile } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';

const GB = 2 ** 30;
// Models that follow the game's instructions well, smallest first. `size` is the download in GB.
export const MODELS = [
  { id: 'qwen3.5:2b', size: 2.7, about: 'Small and quick. Simpler ideas and talk.' },
  { id: 'qwen3.5:4b', size: 3.3, about: 'A good balance of speed and sense.' },
  { id: 'qwen3.5:9b', size: 6.6, about: 'Better ideas and conversations, slower days.' },
  { id: 'qwen3.5:27b', size: 17.5, about: 'Thinks well but slowly.' },
  { id: 'qwen3.5:35b', size: 22.1, about: 'The cleverest, and quick for its size.' },
];
const need = m => m.size * 1.2 + 1;   // the model itself, plus room for what it is reading

const run = (cmd, args) => new Promise(done => execFile(cmd, args, { timeout: 6000, windowsHide: true }, (e, out) => done(e ? '' : String(out))));
// The largest graphics card and its own memory, if it has a useful amount.
async function card(platform) {
  const nv = (await run('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits'])).trim().split('\n').map(l => l.split(/,\s*(?=\d+\s*$)/)).filter(p => +p[1] > 0).map(([name, mb]) => ({ name, gb: mb / 1024 }));
  const all = [...nv];
  if (!nv.length && platform === 'win32') {
    const key = 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*';
    const out = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Get-ItemProperty '${key}' -ErrorAction SilentlyContinue | ForEach-Object { "$($_.DriverDesc)|$($_.'HardwareInformation.qwMemorySize')" }`]);
    for (const l of out.split(/\r?\n/)) { const [name, bytes] = l.split('|'); if (+bytes > 0) all.push({ name, gb: bytes / GB }); }
  }
  if (!nv.length && platform === 'linux') try {
    for (const c of readdirSync('/sys/class/drm').filter(c => /^card\d+$/.test(c))) try { all.push({ name: 'AMD graphics', gb: +readFileSync(`/sys/class/drm/${c}/device/mem_info_vram_total`, 'utf8') / GB }); } catch { /* not an AMD card */ }
  } catch { /* no graphics at all */ }
  return all.sort((a, b) => b.gb - a.gb).find(c => c.gb >= 3.5) || null;
}
export async function hardware() {
  const cpus = os.cpus();
  return { platform: process.platform, arch: process.arch, cpu: (cpus[0]?.model || 'Unknown processor').replace(/\((R|TM)\)/gi, '').replace(/\s+/g, ' ').trim(), cores: cpus.length, ram: Math.round(os.totalmem() / GB), gpu: process.platform === 'darwin' ? null : await card(process.platform) };
}

// How much a model may take, and how much of that leaves it comfortable. Apple chips share one memory between everything.
export function suggest(hw) {
  // A card too small for even the smallest model is no help.
  if (hw.gpu && hw.gpu.gb * 0.95 < need(MODELS[0])) hw = { ...hw, gpu: null };
  const apple = hw.platform === 'darwin' && hw.arch === 'arm64', room = apple ? hw.ram * 0.66 : hw.gpu ? hw.gpu.gb * 0.95 : hw.ram * 0.55, ease = hw.gpu ? 0.8 : 0.6;
  // Without a graphics card every word comes slowly, so only the small ones are worth having.
  const usable = MODELS.filter(m => need(m) <= room && (apple || hw.gpu || m.size < 4));
  const easy = usable.filter(m => need(m) <= room * (m.id === 'qwen3.5:35b' ? 0.8 : ease) && m.id !== 'qwen3.5:27b' && (apple || hw.gpu || hw.cores >= 6 || m.size < 3));
  const best = easy.at(-1) || usable[0] || null, at = usable.indexOf(best);
  return {
    computer: [hw.cpu, `${hw.ram} GB memory`, hw.gpu ? `${hw.gpu.name} with ${Math.round(hw.gpu.gb)} GB` : apple ? '' : 'no large graphics card found'].filter(Boolean).join(', '),
    slow: !apple && !hw.gpu,
    suited: usable.slice(Math.max(0, at - 1), at + 2).map(m => ({ ...m, best: m === best })),
  };
}
