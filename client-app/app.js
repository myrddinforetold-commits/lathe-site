// Bitcomp desktop app: the window. The provider loop runs in Rust (src-tauri) and reports through
// "provider" events; this file only shows them and sends the owner's choices back.
(() => {
  const T = window.__TAURI__;
  const api = T
    ? { invoke: (c, a) => T.core.invoke(c, a), listen: (e, f) => T.event.listen(e, (ev) => f(ev.payload)), open: (u) => T.opener.openUrl(u) }
    : window.BitcompMock;
  const $ = (id) => document.getElementById(id);
  const VIEWS = ['check', 'link', 'dash', 'settings'];
  const QUALIFIES = ['full', 'standard', 'light'];
  const TIER = { full: 'Full tier', standard: 'Standard tier', light: 'Light tier', waitlist: 'Waitlist', below: 'Below the line', unsupported: 'Not supported' };
  let machine = null, linkUrl = null, paused = false, running = false, back = 'dash';

  const gb = (mib) => (mib < 1024 ? `${mib} MB` : `${Math.round(mib / 1024)} GB`);
  const short = (w) => (w ? `${w.slice(0, 6)}…${w.slice(-4)}` : '');
  const clock = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  function show(v) {
    for (const x of VIEWS) $(`v-${x}`).hidden = x !== v;
    $('gear').style.visibility = v === 'settings' || !running ? 'hidden' : 'visible';
  }

  // ---------- your machine ----------
  async function check() {
    show('check');
    machine = await api.invoke('check_machine');
    const m = machine.machine;
    $('machineLine').textContent = `${m.cpu || 'Processor'}, ${m.cpu_threads} threads, ${gb(m.ram_mib)} memory.`;
    const list = $('gpus');
    list.textContent = '';
    let first = -1;
    m.gpus.forEach((g, i) => {
      const a = machine.assessments[i];
      const ok = QUALIFIES.includes(a.tier);
      if (ok && first < 0) first = i;
      const li = document.createElement('li');
      li.className = 'gpu' + (ok ? '' : ' off');
      const radio = Object.assign(document.createElement('input'), { type: 'radio', name: 'gpu', value: i, disabled: !ok });
      radio.setAttribute('aria-label', g.name);
      const name = Object.assign(document.createElement('span'), { className: 'name', textContent: g.name });
      const tag = Object.assign(document.createElement('span'), { className: `tag ${a.tier}`, textContent: TIER[a.tier] || a.tier });
      const meta = Object.assign(document.createElement('span'), { className: 'meta', textContent: `${gb(g.memory_mib)}${g.memory_kind === 'unified' ? ' unified memory' : ''}. ${a.summary}` });
      li.append(radio, name, tag, meta);
      li.addEventListener('click', () => ok && (radio.checked = true));
      list.append(li);
    });
    if (first >= 0) list.querySelectorAll('input')[first].checked = true;
    $('checkNote').textContent = !m.gpus.length
      ? "No graphics card found. If this computer has one, install its latest driver and open Bitcomp again."
      : first < 0
        ? "None of these can take jobs yet. Bitcomp runs on NVIDIA RTX 20 series and newer, AMD Radeon RX 7000 and 9000, and Macs with 16 GB or more."
        : m.gpus.filter((_, i) => QUALIFIES.includes(machine.assessments[i].tier)).length > 1
          ? 'Bitcomp uses one GPU at a time. Choose which.'
          : '';
    $('startBtn').disabled = first < 0;
  }

  $('startBtn').addEventListener('click', async () => {
    const gpu = Number(document.querySelector('input[name=gpu]:checked')?.value ?? 0);
    $('startBtn').disabled = true;
    try {
      await api.invoke('start', { gpu });
      running = true;
      show('dash');
      state('starting');
    } catch (e) {
      $('checkNote').textContent = String(e);
      $('startBtn').disabled = false;
    }
  });

  // ---------- link ----------
  $('openLink').addEventListener('click', () => linkUrl && api.open(linkUrl));

  // ---------- dashboard ----------
  const STATES = {
    starting: ['Starting', '', 'Getting ready', 'Registering this machine with the network.'],
    working: ['Working', 'working', 'Working on a job', 'Your GPU is running a job for the network.'],
    waiting: ['Online', 'waiting', 'Waiting for work', 'Connected. A job starts as soon as one is ready for your GPU.'],
    paused: ['Paused', 'paused', 'Paused', 'Your GPU is all yours. Nothing runs until you resume.'],
    schedule: ['Paused', 'paused', 'Outside your hours', 'Bitcomp starts again at the time you chose in Settings.'],
    problem: ['Offline', 'problem', 'Trying to reconnect', ''],
  };
  function state(s, detail) {
    const [pill, cls, head, sub] = STATES[s];
    $('pill').textContent = pill;
    $('pill').className = `pill ${cls}`;
    $('headline').textContent = head;
    $('subline').textContent = detail || sub;
    if (s !== 'working') $('job').hidden = true;
  }
  function feed(text, bad) {
    const f = $('feed');
    f.querySelector('.empty')?.remove();
    // The same message again (say, a download that keeps failing) adds a count instead of a new line.
    const top = f.firstElementChild;
    if (top && top.dataset.text === text) {
      top.dataset.n = String(Number(top.dataset.n || 1) + 1);
      top.firstChild.textContent = `${text} (${top.dataset.n} times)`;
      top.lastChild.textContent = clock();
      return;
    }
    const li = document.createElement('li');
    if (bad) li.className = 'bad';
    li.dataset.text = text;
    li.title = text;
    li.append(Object.assign(document.createElement('span'), { textContent: text }), Object.assign(document.createElement('span'), { textContent: clock() }));
    f.prepend(li);
    while (f.children.length > 4) f.lastChild.remove();
  }
  const outcome = { accepted: 'accepted', verifying: 'done, waiting for a check', rejected: 'failed a check' };

  async function earnings() {
    try {
      const e = await api.invoke('earnings');
      const wei = BigInt(e.earned || '0');
      const whole = wei / 10n ** 18n, frac = (wei % 10n ** 18n) / 10n ** 16n;
      $('earned').textContent = `${whole.toLocaleString()}${whole < 1000n ? '.' + frac.toString().padStart(2, '0') : ''}`;
      $('jobsDone').textContent = (e.rounds || []).reduce((s, r) => s + r.jobs, 0).toLocaleString();
      $('streak').textContent = String(e.streak ?? 0);
    } catch {
      // shown again on the next refresh
    }
  }

  function onEvent(e) {
    switch (e.kind) {
      case 'registered':
        $('subline').textContent = e.summary;
        break;
      case 'link_code':
        $('code').textContent = e.code;
        linkUrl = e.url;
        show('link');
        break;
      case 'linked':
        show('dash');
        state('waiting');
        feed(`Linked to ${short(e.wallet)}`);
        earnings();
        break;
      case 'waiting':
        if (!paused) state('waiting');
        break;
      case 'job_started':
        state('working');
        $('job').hidden = false;
        $('jobModel').textContent = e.model;
        $('jobCount').textContent = `0 of ${e.lines}`;
        $('jobBar').style.width = '0';
        break;
      case 'progress':
        $('jobCount').textContent = `${e.done} of ${e.total}`;
        $('jobBar').style.width = `${(100 * e.done) / e.total}%`;
        $('jobBarWrap').setAttribute('aria-valuenow', String(Math.round((100 * e.done) / e.total)));
        break;
      case 'job_done':
        feed(`Job ${e.job_id.slice(0, 6)} ${outcome[e.status] || e.status}, ${Math.round(e.seconds)} s`, e.status === 'rejected');
        state('waiting');
        earnings();
        break;
      case 'job_failed':
        feed(e.message, !/^Handed back/.test(e.message));
        if (!paused) state('waiting');
        break;
      case 'paused':
        state(e.by === 'schedule' ? 'schedule' : 'paused');
        break;
      case 'resumed':
        state('waiting');
        break;
      case 'problem':
        state('problem', e.message);
        break;
      case 'stopped':
        running = false;
        break;
    }
  }

  $('pauseBtn').addEventListener('click', async () => {
    paused = !paused;
    $('pauseBtn').textContent = paused ? 'Resume' : 'Pause';
    await api.invoke('set_paused', { paused });
    state(paused ? 'paused' : 'waiting');
  });

  // ---------- settings ----------
  const form = $('settingsForm');
  for (const sel of form.querySelectorAll('select[name$=_hour]')) for (let h = 0; h < 24; h++) sel.add(new Option(`${String(h).padStart(2, '0')}:00`, h));
  async function openSettings() {
    back = [...VIEWS].find((v) => !$(`v-${v}`).hidden) || 'dash';
    const s = await api.invoke('get_settings');
    form.run_mode.value = s.run_mode;
    form.from_hour.value = s.from_hour;
    form.to_hour.value = s.to_hour;
    form.start_with_computer.checked = s.start_with_computer;
    form.coordinator.value = s.coordinator;
    const gs = $('gpuSelect');
    gs.textContent = '';
    (machine?.machine.gpus || []).forEach((g, i) => QUALIFIES.includes(machine.assessments[i].tier) && gs.add(new Option(g.name, i)));
    gs.value = s.gpu;
    $('deviceId').textContent = machine?.device_id || '';
    const c = await api.invoke('model_cache', { clear: false });
    $('cacheSize').textContent = `${Math.round(c.bytes / 1e6).toLocaleString()} MB`;
    $('saveNote').textContent = '';
    show('settings');
  }
  $('gear').addEventListener('click', openSettings);
  $('back').addEventListener('click', () => show(back));
  $('clearCache').addEventListener('click', async () => {
    const c = await api.invoke('model_cache', { clear: true });
    $('cacheSize').textContent = `${Math.round(c.bytes / 1e6).toLocaleString()} MB`;
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const settings = {
      run_mode: form.run_mode.value,
      from_hour: Number(form.from_hour.value),
      to_hour: Number(form.to_hour.value),
      start_with_computer: form.start_with_computer.checked,
      coordinator: form.coordinator.value.trim(),
      gpu: Number($('gpuSelect').value || 0),
    };
    try {
      await api.invoke('save_settings', { settings });
      $('saveNote').textContent = 'Saved. A new GPU or coordinator takes effect when Bitcomp next starts.';
    } catch (e) {
      $('saveNote').textContent = String(e);
    }
  });

  // ---------- start ----------
  (async () => {
    await api.listen('provider', onEvent);
    if (!machine) machine = await api.invoke('check_machine').catch(() => null);
    const st = await api.invoke('status');
    running = st.running;
    paused = st.paused_by === 'you';
    $('pauseBtn').textContent = paused ? 'Resume' : 'Pause';
    if (!st.running) return check();
    if (st.link && !st.wallet) onEvent({ kind: 'link_code', ...st.link });
    else {
      show('dash');
      state(st.paused_by === 'you' ? 'paused' : st.paused_by === 'schedule' ? 'schedule' : st.job ? 'working' : 'waiting');
      earnings();
    }
    setInterval(earnings, 60000);
  })();
})();
