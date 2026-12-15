// Drives the Bitcomp desktop app's own screens on bitcomp.network/client, with example data and time sped up.
// It stands in for the app's Rust side (as mock.js does for design checks): nothing runs on the visitor's
// computer and nothing is sent anywhere. The page around it says so.
(() => {
  if (window.__TAURI__) return;
  const listeners = [];
  const emit = (e) => listeners.forEach((f) => f(e));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const q = new URLSearchParams(location.search);
  const go = q.get('go'); // jump straight to: link, dash or settings
  const settings = { run_mode: 'always', from_hour: 22, to_hour: 8, start_with_computer: true, coordinator: 'https://coordinator.bitcomp.network', gpu: 0 };
  const WALLET = '0x4b2e7c1f9a0d3e58b6c2a17f90d4e3b2c1a09f7e'; // an example address
  const MODELS = ['Qwen3 8B, 4-bit', 'Llama 3.1 8B, 4-bit', 'Gemma 3 12B, 4-bit'];
  const hex = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
  let earned = 0n, jobs = 0, streak = 0, paused = false, linked = false, run = 0, current = null;

  async function link() {
    if (linked) return;
    linked = true;
    emit({ kind: 'linked', wallet: WALLET });
    work(++run);
  }

  // jobs one after another: a job starts, its lines tick through, it is handed in, and the next one follows
  async function work(r) {
    await wait(1600);
    for (let k = 0; r === run; k++) {
      while (paused && r === run) await wait(300);
      current = { job_id: hex(), model: MODELS[k % MODELS.length], lines: 120, done: 0 };
      emit({ kind: 'job_started', ...current });
      while (current.done < current.lines && r === run) {
        await wait(240);
        if (paused) continue;
        current.done = Math.min(current.lines, current.done + 6);
        emit({ kind: 'progress', job_id: current.job_id, done: current.done, total: current.lines });
      }
      if (r !== run) return;
      const status = k % 4 === 2 ? 'verifying' : 'accepted';
      jobs += 1; streak += 1;
      earned += BigInt(300 + Math.round(Math.random() * 180)) * 10n ** 16n;
      emit({ kind: 'job_done', job_id: current.job_id, status, lines: current.lines, seconds: 620 + Math.random() * 240 });
      current = null;
      await wait(2000);
    }
  }

  window.BitcompMock = {
    listen: async (_, f) => listeners.push(f),
    // "Open the link" would open the wallet page; in the demo the wallet signs straight away
    open: () => setTimeout(link, 1200),
    invoke: async (cmd, args) => {
      switch (cmd) {
        case 'check_machine':
          await wait(500);
          return {
            device_id: 'c5a3b72c9493624f14aec5140750107f',
            machine: { cpu: 'AMD Ryzen 9 7950X 16-Core Processor', cpu_threads: 32, ram_mib: 65536, gpus: [
              { vendor: 'nvidia', name: 'NVIDIA GeForce RTX 4090', memory_mib: 24564, memory_kind: 'dedicated' },
              { vendor: 'amd', name: 'AMD Radeon(TM) Graphics', memory_mib: 512, memory_kind: 'dedicated' },
            ] },
            assessments: [
              { tier: 'full', summary: 'Full tier: every kind of job, including fine-tunes of models up to 8B.' },
              { tier: 'unsupported', summary: "Too old: the client supports AMD's Radeon RX 7000 and 9000 series and newer." },
            ],
          };
        case 'status':
          return { running: false, paused_by: null, wallet: null, link: null };
        case 'start':
          setTimeout(() => emit({ kind: 'registered', device_id: 'c5a3', gpu: 'NVIDIA GeForce RTX 4090', summary: 'NVIDIA GeForce RTX 4090, Full tier. Registered with the network.' }), 400);
          setTimeout(() => emit({ kind: 'link_code', code: 'K7Q2M9XD', url: 'https://bitcomp.network/link?code=K7Q2M9XD' }), 1100);
          // left alone, the demo links the wallet after a while so the story carries on
          setTimeout(link, go === 'dash' || go === 'settings' ? 1600 : 9000);
          return null;
        case 'earnings':
          return { earned: earned.toString(), streak, rounds: [{ round: 1, work: jobs * 900, jobs }] };
        case 'set_paused':
          paused = args.paused;
          // on resume, show the job that was paused again
          if (!paused && current) setTimeout(() => { emit({ kind: 'job_started', ...current }); emit({ kind: 'progress', job_id: current.job_id, done: current.done, total: current.lines }); }, 300);
          return null;
        case 'get_settings':
          return settings;
        case 'save_settings':
          Object.assign(settings, args.settings);
          return null;
        case 'model_cache':
          return { bytes: args.clear ? 0 : 5_230_000_000 };
      }
      throw new Error(`demo: no ${cmd}`);
    },
  };

  // tell the page which screen is showing, and take jumps from it
  addEventListener('DOMContentLoaded', () => {
    const views = [...document.querySelectorAll('.view')];
    const tell = () => { const v = views.find((x) => !x.hidden); if (v && parent !== window) parent.postMessage({ bcView: v.id.slice(2) }, location.origin); };
    new MutationObserver(tell).observe(document.querySelector('main'), { subtree: true, attributes: true, attributeFilter: ['hidden'] });
    tell();
    addEventListener('message', (e) => { if (e.origin === location.origin && e.data && e.data.bcAsk) tell(); });
    if (go) {
      const start = setInterval(() => {
        const b = document.getElementById('startBtn');
        if (b && !b.disabled) { clearInterval(start); b.click(); }
      }, 150);
      if (go === 'settings') {
        const gear = setInterval(() => {
          const g = document.getElementById('gear');
          if (linked && g.style.visibility === 'visible') { clearInterval(gear); setTimeout(() => g.click(), 900); }
        }, 200);
      }
    }
  });
})();
