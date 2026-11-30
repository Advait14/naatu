/* Naatu TV app: the voice loop.
   idle -> (wake word / mic button / spacebar) -> listening -> understand -> show caption -> act -> confirm -> follow-up window -> idle */

(() => {
  const $ = (id) => document.getElementById(id);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  let settings = Store.load();
  const state = {
    mode: 'idle',          // idle | listening | followup | preview | confirm | choice
    speaking: false,
    ignoreUntil: 0,
    lastAction: null,
    pending: null,         // action waiting for "haan"
    previewAction: null,
    choiceList: [],
    fails: 0,
    lang: settings.language.startsWith('mr') ? 'mr' : 'hi',
    volume: 60,
    light: false,
    locked: false,
    screen: 'idle',
    timers: {}
  };

  // ---------------- replies (Hindi and Marathi) ----------------
  const R = {
    hi: {
      wake: (n) => `जी, ${n}?`,
      song: (it) => `${it.dev} लगा रहा हूँ।`,
      show: (it) => `${it.dev} लगा रहा हूँ।`,
      call: (c) => `${c.dev} को वीडियो कॉल लगा रहा हूँ।`,
      callEnd: 'कॉल खत्म हुआ।',
      volUp: 'आवाज़ बढ़ा दी।', volDown: 'आवाज़ कम कर दी।',
      lightOn: 'लाइट जला दी।', lightOff: 'लाइट बंद कर दी।',
      lock: 'दरवाज़ा बंद हो गया।', lockAsk: 'दरवाज़ा बंद करूँ?',
      unlockAsk: 'दरवाज़ा खोलूँ? हाँ या ना बोलिए।', unlock: 'दरवाज़ा खुल गया।',
      photos: 'ये लीजिए, घर की फ़ोटो।',
      done: (n) => `हो गया, ${n}।`,
      time: (t) => `अभी ${t} बजे हैं।`,
      date: (d) => `आज ${d} है।`,
      medDue: (m, t) => `${t} बजे की ${m} का समय हो गया है। पानी के साथ ले लीजिए।`,
      medNext: (m, t) => `अगली दवाई ${m}, ${t} बजे है। मैं याद दिला दूँगा।`,
      medNone: 'आज की सब दवाई हो गई है।',
      help: (f) => `मैंने ${f} को खबर कर दी है। वो अभी फ़ोन करेंगे।`,
      greet: (n, c) => `मैं ठीक हूँ, ${n}। आप कैसे हैं? ${c} से बात करनी है?`,
      offer: (c) => `${c.dev} से बात करनी है? वीडियो कॉल लगा दूँ?`,
      clarify: (a, b) => `${a}, या ${b}?`,
      fallback: 'इनमें से कौनसा? नंबर बोलिए।',
      again: 'एक बार फिर बताइए, क्या करूँ?',
      silence: 'मैं यहीं हूँ, जब चाहिए बुलाइए।',
      cancel: 'ठीक है, रुक गया।',
      bye: (n) => `ठीक है, ${n}।`,
      ok: 'ठीक है।',
      welcome: (n) => `नमस्ते ${n}। मैं नातू। जब भी कुछ चाहिए, बस नातू बोलिए।`,
      remote: (who, what) => `${who} ने ${what}।`,
      remoteWhat: { lights_off: 'लाइट बंद की', lights_on: 'लाइट जलाई', lock_door: 'दरवाज़ा बंद किया' },
      state: { listening: 'सुन रहा हूँ', thinking: 'समझ रहा हूँ', doing: 'कर रहा हूँ', done: 'हो गया', followup: 'और कुछ?' },
      kind: { song: '🎵 गाना', show: '📺 शो' },
      cap: {
        song: (it) => `🎵 ${it.dev}`, show: (it) => `📺 ${it.dev}`, call: (c) => `📞 ${c.dev} को वीडियो कॉल`,
        lights_on: '💡 लाइट चालू', lights_off: '💡 लाइट बंद', lock_door: '🔒 दरवाज़ा बंद', unlock_door: '🔓 दरवाज़ा खुला',
        volume_up: '🔊 आवाज़ ज़्यादा', volume_down: '🔉 आवाज़ कम', show_photos: '🖼️ घर की फ़ोटो', help: '🆘 परिवार को खबर'
      }
    },
    mr: {
      wake: (n) => `बोला, ${n}?`,
      song: (it) => `${it.dev} लावतो.`,
      show: (it) => `${it.dev} लावतो.`,
      call: (c) => `${c.dev}ला व्हिडिओ कॉल लावतो.`,
      callEnd: 'कॉल संपला.',
      volUp: 'आवाज वाढवला.', volDown: 'आवाज कमी केला.',
      lightOn: 'दिवा लावला.', lightOff: 'दिवा बंद केला.',
      lock: 'दार बंद झालं.', lockAsk: 'दार बंद करू का?',
      unlockAsk: 'दार उघडू का? हो किंवा नाही सांगा.', unlock: 'दार उघडलं.',
      photos: 'ह्या घ्या, घरचे फोटो.',
      done: (n) => `झालं, ${n}.`,
      time: (t) => `आता ${t} वाजले आहेत.`,
      date: (d) => `आज ${d} आहे.`,
      medDue: (m, t) => `${t} ची ${m} घ्यायची वेळ झाली आहे.`,
      medNext: (m, t) => `पुढची गोळी ${m}, ${t} ला आहे. मी आठवण करून देईन.`,
      medNone: 'आजच्या सगळ्या गोळ्या झाल्या.',
      help: (f) => `मी ${f}ला कळवलं आहे. तो लगेच फोन करेल.`,
      greet: (n, c) => `मी मजेत आहे, ${n}. तुम्ही कसे आहात? ${c}शी बोलायचं का?`,
      offer: (c) => `${c.dev}शी बोलायचं का? व्हिडिओ कॉल लावू का?`,
      clarify: (a, b) => `${a}, की ${b}?`,
      fallback: 'ह्यापैकी कोणतं? नंबर सांगा.',
      again: 'परत एकदा सांगा, काय करू?',
      silence: 'मी इथेच आहे, लागेल तेव्हा बोलवा.',
      cancel: 'ठीक आहे, थांबलो.',
      bye: (n) => `बरं, ${n}.`,
      ok: 'बरं.',
      welcome: (n) => `नमस्कार ${n}. मी नातू. काही लागलं तर फक्त नातू म्हणा.`,
      remote: (who, what) => `${who}ने ${what}.`,
      remoteWhat: { lights_off: 'दिवा बंद केला', lights_on: 'दिवा लावला', lock_door: 'दार बंद केलं' },
      state: { listening: 'ऐकतोय', thinking: 'समजून घेतोय', doing: 'करतोय', done: 'झालं', followup: 'अजून काही?' },
      kind: { song: '🎵 गाणं', show: '📺 कार्यक्रम' },
      cap: {
        song: (it) => `🎵 ${it.dev}`, show: (it) => `📺 ${it.dev}`, call: (c) => `📞 ${c.dev}ला व्हिडिओ कॉल`,
        lights_on: '💡 दिवा चालू', lights_off: '💡 दिवा बंद', lock_door: '🔒 दार बंद', unlock_door: '🔓 दार उघडं',
        volume_up: '🔊 आवाज जास्त', volume_down: '🔉 आवाज कमी', show_photos: '🖼️ घरचे फोटो', help: '🆘 घरच्यांना कळवलं'
      }
    }
  };
  const L = () => R[state.lang] || R.hi;
  const elder = () => settings.elderNameDev || settings.elderName;
  const familyDev = () => {
    const c = settings.contacts.find((x) => x.name === settings.familyNotifyName);
    return c ? c.dev : settings.familyNotifyName;
  };

  // ---------------- UI helpers ----------------
  function showScreen(name) {
    ['idle', 'player', 'call', 'photos', 'choices'].forEach((s) => $(s).classList.toggle('active', s === name));
    if (name !== 'choices') state.screen = name;
  }
  function setNaatu(s, speaking) {
    const el = $('naatu');
    el.className = `naatu state-${s}` + (speaking || state.speaking ? ' speaking' : '');
    $('naatuState').textContent = (L().state[s] || '');
    $('micBtn').classList.toggle('live', s === 'listening' || s === 'followup');
  }
  function caption(text) {
    const c = $('caption');
    if (!text) { c.classList.remove('show'); return; }
    c.textContent = text; c.classList.add('show');
  }
  function heard(text) {
    const h = $('heard');
    if (!text) { h.classList.remove('show'); return; }
    h.textContent = `“${text}”`; h.classList.add('show');
  }
  function toast(text, ms = 4000) {
    const t = $('toast'); t.textContent = text; t.hidden = false;
    clearTimeout(state.timers.toast); state.timers.toast = setTimeout(() => (t.hidden = true), ms);
  }
  function flashDev(id) {
    const d = $(id); d.classList.add('flash'); setTimeout(() => d.classList.remove('flash'), 1200);
  }
  function renderDevices() {
    $('devLight').classList.toggle('on', state.light);
    $('devLight').querySelector('.dev-state').textContent = state.light ? 'ON' : 'OFF';
    $('devLock').querySelector('.dev-state').textContent = state.locked ? 'बंद' : 'खुला';
    $('devVol').querySelector('.dev-state').textContent = String(state.volume);
  }
  function clearTimer(name) { clearTimeout(state.timers[name]); state.timers[name] = null; }

  // ---------------- speech out ----------------
  let voices = [];
  function loadVoices() { voices = window.speechSynthesis ? speechSynthesis.getVoices() : []; }
  if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
  function pickVoice() {
    const want = state.lang === 'mr' ? ['mr-IN', 'hi-IN'] : ['hi-IN'];
    for (const w of want) {
      const v = voices.find((x) => x.lang === w) || voices.find((x) => x.lang && x.lang.startsWith(w.slice(0, 2)));
      if (v) return v;
    }
    return null;
  }
  function setMediaVolume(v) {
    const f = $('playerFrame').querySelector('iframe');
    if (f) f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [v] }), '*');
  }
  function duck(on) { setMediaVolume(on ? Math.min(15, state.volume) : state.volume); }

  function speak(text) {
    caption(text);
    return new Promise((resolve) => {
      state.speaking = true;
      $('naatu').classList.add('speaking');
      duck(true);
      const finish = () => {
        if (!state.speaking) return;
        state.speaking = false;
        state.ignoreUntil = Date.now() + 1000;   // don't let Naatu hear itself
        $('naatu').classList.remove('speaking');
        clearTimer('speakFallback');
        resolve();
      };
      if (!window.speechSynthesis) { state.timers.speakFallback = setTimeout(finish, 900 + text.length * 70); return; }
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const v = pickVoice();
      if (v) u.voice = v;
      u.lang = v ? v.lang : 'hi-IN';
      u.rate = 0.85;
      u.onend = finish; u.onerror = finish;
      speechSynthesis.speak(u);
      state.timers.speakFallback = setTimeout(finish, 2500 + text.length * 120);
    });
  }

  // ---------------- speech in ----------------
  let rec = null, wantRec = false;
  function startRec() {
    if (!SR) return;
    stopRec();
    rec = new SR();
    rec.lang = settings.language || 'hi-IN';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const txt = r[0].transcript.trim();
        if (!txt || state.speaking || Date.now() < state.ignoreUntil) continue;
        if (!r.isFinal) {
          if (state.mode !== 'idle') { heard(txt); restartSilence(); }
          continue;
        }
        onHeard(txt);
      }
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        wantRec = false;
        toast('Microphone blocked. Allow the mic for this site, then reload.', 8000);
      }
    };
    rec.onend = () => { if (wantRec) setTimeout(() => { try { rec.start(); } catch (err) {} }, 250); };
    wantRec = true;
    try { rec.start(); } catch (err) {}
  }
  function stopRec() { wantRec = false; if (rec) { try { rec.abort(); } catch (e) {} } }

  // ---------------- timers: silence and follow-up ----------------
  function restartSilence() {
    clearTimer('silence');
    if (['listening', 'choice', 'confirm'].includes(state.mode)) {
      state.timers.silence = setTimeout(async () => {
        await speak(L().silence);
        goIdle();
      }, 6000);
    } else if (state.mode === 'followup') {
      state.timers.silence = setTimeout(goIdle, 8000);
    }
  }

  // ---------------- flow ----------------
  async function wake() {
    clearTimer('preview');
    state.mode = 'listening';
    state.fails = 0;
    setNaatu('listening');
    heard('');
    duck(true);
    await speak(L().wake(elder()));
    setNaatu('listening');
    restartSilence();
  }

  function goIdle() {
    clearTimer('silence'); clearTimer('preview');
    state.mode = 'idle';
    state.pending = null;
    setNaatu('idle');
    heard(''); caption('');
    duck(false);
    if ($('choices').classList.contains('active')) showScreen(state.screen);
  }

  function followup() {
    state.mode = 'followup';
    setNaatu('followup');
    restartSilence();
  }

  function onHeard(txt) {
    const ctx = { settings, log: Store.log(), mode: state.mode, lastAction: state.lastAction };
    const r = Intents.parse(txt, ctx);
    if (state.mode === 'idle') {
      // in idle we only react to the wake word, so TV dialogue and household chatter are ignored
      if (!r.woke) return;
      heard(txt);
      if (r.action === 'wake') { wake(); return; }
    }
    handle(r);
  }

  async function handle(r) {
    clearTimer('silence');
    state.lang = r.lang || state.lang;
    heard(r.heard);
    const t = L();

    if (state.mode === 'busy') return;

    // a preview is on screen: only "ruko / nahi" matters
    if (state.mode === 'preview') {
      if (['cancel', 'no', 'end'].includes(r.action)) {
        clearTimer('preview'); state.previewAction = null;
        setNaatu('listening'); await speak(t.cancel); followup();
      }
      return;
    }

    switch (r.action) {
      case 'wake': return wake();
      case 'cancel': setNaatu('done'); await speak(t.cancel); return followup();
      case 'end': setNaatu('done'); await speak(t.bye(elder())); return goIdle();
      case 'yes':
        if (state.mode === 'confirm' && state.pending) { const p = state.pending; state.pending = null; return preview(p, true); }
        break;
      case 'no':
        if (state.mode === 'confirm') { state.pending = null; setNaatu('done'); await speak(t.ok); return followup(); }
        break;
      case 'choose': {
        const item = state.choiceList[r.index];
        if (item) { showScreen(state.screen); return preview(Object.assign({}, r, { action: item._kind, item, confidence: 1 })); }
        break;
      }
    }

    // a name said while choices are on screen
    if (state.mode === 'choice' && ['play_song', 'play_show', 'video_call'].includes(r.action) && r.item) {
      showScreen(state.screen);
    }

    if (['yes', 'no', 'choose'].includes(r.action)) r = Object.assign({}, r, { action: 'unknown' });

    switch (r.action) {
      case 'unknown': {
        state.fails++;
        if (state.fails >= 2) return showFallbackCards();
        setNaatu('listening');
        await speak(t.again);
        state.mode = 'listening'; setNaatu('listening'); return restartSilence();
      }
      case 'ask_clarification': return askChoice(r);
      case 'unlock_door':
        return askConfirm(Object.assign({}, r, { confidence: 1 }), t.unlockAsk);
      case 'lock_door':
        if (r.confidence < 0.7) return askConfirm(Object.assign({}, r, { confidence: 1 }), t.lockAsk);
        return preview(r);
      case 'offer_call':
        return askConfirm(Object.assign({}, r, { action: 'video_call', confidence: 1 }), t.offer(r.item));
      case 'greet': {
        const c = settings.contacts[0];
        setNaatu('done');
        state.pending = { action: 'video_call', item: c, lang: state.lang, confidence: 1 };
        state.mode = 'confirm';
        await speak(t.greet(elder(), c.dev));
        setNaatu('listening'); return restartSilence();
      }
      case 'time': {
        setNaatu('doing');
        const tm = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s?(am|pm)/i, '');
        await speak(t.time(tm)); setNaatu('done'); return followup();
      }
      case 'date': {
        setNaatu('doing');
        const d = new Date().toLocaleDateString(state.lang === 'mr' ? 'mr-IN' : 'hi-IN', { weekday: 'long', day: 'numeric', month: 'long' });
        await speak(t.date(d)); setNaatu('done'); return followup();
      }
      case 'medicine': {
        setNaatu('doing');
        await speak(medicineLine()); setNaatu('done'); return followup();
      }
      case 'help': return preview(r);
      default:
        if (r.confidence < 0.7 && r.item) return askChoice(Object.assign({}, r, { choices: [r.item], kind: r.action }));
        return preview(r);
    }
  }

  function captionFor(r) {
    const c = L().cap;
    if (r.action === 'play_song') return c.song(r.item);
    if (r.action === 'play_show') return c.show(r.item);
    if (r.action === 'video_call') return c.call(r.item);
    return c[r.action] || '';
  }

  // show what Naatu understood for 1.5 s before acting, so a mistake can be stopped with "ruko"
  function preview(r, skipWait) {
    state.mode = 'preview';
    state.previewAction = r;
    setNaatu('thinking');
    caption(captionFor(r));
    clearTimer('preview');
    state.timers.preview = setTimeout(() => execute(r), skipWait ? 300 : 1500);
  }

  async function execute(r) {
    state.previewAction = null;
    state.mode = 'busy';
    setNaatu('doing');
    const t = L();
    let line = '';
    switch (r.action) {
      case 'play_song': playMedia(r.item, 'song'); line = t.song(r.item); break;
      case 'play_show': playMedia(r.item, 'show'); line = t.show(r.item); break;
      case 'video_call': startCall(r.item); line = t.call(r.item); break;
      case 'volume_up': state.volume = Math.min(100, state.volume + 20); flashDev('devVol'); line = t.volUp; break;
      case 'volume_down': state.volume = Math.max(0, state.volume - 20); flashDev('devVol'); line = t.volDown; break;
      case 'lights_on': state.light = true; flashDev('devLight'); line = t.lightOn; break;
      case 'lights_off': state.light = false; flashDev('devLight'); line = t.lightOff; break;
      case 'lock_door': state.locked = true; flashDev('devLock'); line = t.lock; break;
      case 'unlock_door': state.locked = false; flashDev('devLock'); line = t.unlock; break;
      case 'show_photos': showPhotos(); line = t.photos; break;
      case 'help': raiseHelp(); line = t.help(familyDev()); break;
    }
    renderDevices();
    Store.addLog({ action: r.action, target: r.item ? r.item.id : null, by: 'elder', heard: r.heard });
    if (r.item) state.lastAction = r;
    await speak(line);
    setNaatu('done');
    setTimeout(() => { if (state.mode === 'busy') followup(); }, 900);
  }

  function askChoice(r) {
    const choices = (r.choices || []).slice(0, 4);
    state.choiceList = choices.map((c) => Object.assign({ _kind: c._kind || (r.kind === 'mixed' ? 'play_song' : r.kind) }, c));
    renderChoices(state.choiceList, '');
    state.mode = 'choice';
    setNaatu('listening');
    const names = state.choiceList.map((c) => c.dev);
    const line = names.length >= 2 ? L().clarify(names[0], names[1]) : `${names[0]}?`;
    $('choiceTitle').textContent = line;
    return speak(line).then(() => { setNaatu('listening'); restartSilence(); });
  }

  async function showFallbackCards() {
    const log = Store.log();
    const rank = (id) => { for (let i = log.length - 1; i >= 0; i--) if (log[i].target === id) return i; return -1; };
    const pool = [
      ...settings.songs.map((s) => Object.assign({ _kind: 'play_song' }, s)),
      ...settings.shows.map((s) => Object.assign({ _kind: 'play_show' }, s)),
      ...settings.contacts.slice(0, 1).map((c) => Object.assign({ _kind: 'video_call' }, c))
    ].sort((a, b) => rank(b.id) - rank(a.id)).slice(0, 4);
    state.choiceList = pool;
    state.fails = 0;
    renderChoices(pool, L().fallback);
    state.mode = 'choice';
    setNaatu('listening');
    await speak(L().fallback);
    setNaatu('listening'); restartSilence();
  }

  function renderChoices(list, title) {
    $('choiceTitle').textContent = title;
    const grid = $('choiceGrid');
    grid.innerHTML = '';
    const icon = { play_song: '🎵', play_show: '📺', video_call: '📞' };
    list.forEach((c, i) => {
      const b = document.createElement('button');
      b.className = 'choice-card';
      b.innerHTML = `<span class="num">${i + 1}</span><span>${icon[c._kind] || ''} ${c.dev}<span class="sub">${c.title || c.name || ''}</span></span>`;
      b.addEventListener('click', () => handle({ action: 'choose', index: i, heard: String(i + 1), lang: state.lang }));
      grid.appendChild(b);
    });
    $('choices').classList.add('active');
  }

  function askConfirm(pendingAction, question) {
    state.pending = pendingAction;
    state.mode = 'confirm';
    setNaatu('listening');
    return speak(question).then(() => { setNaatu('listening'); restartSilence(); });
  }

  function medicineLine() {
    const t = L();
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
    const list = (settings.reminders || []).slice().sort((a, b) => toMin(a.time) - toMin(b.time));
    const fmt = (s) => { const [h, m] = s.split(':').map(Number); const hh = ((h + 11) % 12) + 1; return m ? `${hh}:${String(m).padStart(2, '0')}` : `${hh}`; };
    const label = (r) => (state.lang === 'mr' ? r.textMr || r.text : r.text);
    const due = list.find((r) => mins >= toMin(r.time) && mins - toMin(r.time) <= 60);
    if (due) return t.medDue(label(due), fmt(due.time));
    const next = list.find((r) => toMin(r.time) > mins);
    if (next) return t.medNext(label(next), fmt(next.time));
    return t.medNone;
  }

  // ---------------- actions on screen ----------------
  function ytId(url) {
    if (!url) return '';
    const m = String(url).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
    return m ? m[1] : (/^[\w-]{11}$/.test(url) ? url : '');
  }
  function playMedia(item, kind) {
    const frame = $('playerFrame');
    const id = ytId(item.youtube);
    if (id) {
      frame.innerHTML = `<iframe allow="autoplay; encrypted-media" src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&enablejsapi=1&rel=0&controls=0"></iframe>`;
      setTimeout(() => setMediaVolume(Math.min(15, state.volume)), 1500);
    } else {
      frame.innerHTML = `<div class="mock-player"><div><div class="disc"></div><div class="bars"><span></span><span></span><span></span><span></span><span></span></div>
        <div class="mock-note">Prototype player · add a YouTube link for “${item.title}” on the family page to play the real ${kind}</div></div></div>`;
    }
    $('playerKind').textContent = L().kind[kind];
    $('playerTitle').textContent = item.dev;
    showScreen('player');
  }
  function startCall(c) {
    $('callPhoto').src = c.photo || '';
    $('callName').textContent = c.dev;
    showScreen('call');
    clearTimer('call');
    state.timers.call = setTimeout(async () => {
      if (state.screen !== 'call') return;
      Store.addLog({ action: 'call_end', target: c.id, by: 'elder' });
      showScreen('idle');
      if (state.mode === 'idle' || state.mode === 'followup') { await speak(L().callEnd); caption(''); }
    }, 25000);
  }
  function showPhotos() {
    const g = $('photoGrid'); g.innerHTML = '';
    settings.photos.slice(0, 6).forEach((p) => {
      const f = document.createElement('figure');
      f.innerHTML = `<img src="${p.src}" alt=""><figcaption>${p.label}</figcaption>`;
      g.appendChild(f);
    });
    showScreen('photos');
  }
  function raiseHelp() {
    const alert = { t: new Date().toISOString(), who: settings.elderName };
    try { localStorage.setItem('naatu_alert', JSON.stringify(alert)); } catch (e) {}
    toast(`🆘 ${familyDev()} को खबर भेजी गई`);
  }

  // ---------------- family side: remote actions arrive via browser storage ----------------
  window.addEventListener('storage', async (e) => {
    if (e.key === STORE_KEY) { settings = Store.load(); return; }
    if (e.key !== 'naatu_remote' || !e.newValue) return;
    let msg; try { msg = JSON.parse(e.newValue); } catch (err) { return; }
    const t = L();
    if (msg.action === 'lights_off') { state.light = false; flashDev('devLight'); }
    if (msg.action === 'lights_on') { state.light = true; flashDev('devLight'); }
    if (msg.action === 'lock_door') { state.locked = true; flashDev('devLock'); }
    renderDevices();
    // every remote action is announced aloud at home
    const wc = settings.contacts.find((x) => x.name === msg.who);
    const who = wc ? wc.dev : msg.who;
    await speak(t.remote(who, t.remoteWhat[msg.action] || msg.action));
    setTimeout(() => caption(''), 2500);
  });

  // ---------------- idle screen ----------------
  let slideIdx = 0;
  function buildSlides() {
    const s = $('slides'); s.innerHTML = '';
    settings.photos.forEach((p, i) => {
      const d = document.createElement('div');
      d.className = 'slide' + (i === 0 ? ' on' : '');
      d.style.backgroundImage = `url("${p.src}")`;
      s.appendChild(d);
    });
  }
  function nextSlide() {
    const all = $('slides').children; if (!all.length) return;
    all[slideIdx].classList.remove('on');
    slideIdx = (slideIdx + 1) % all.length;
    all[slideIdx].classList.add('on');
  }
  function tickClock() {
    const now = new Date();
    $('clockTime').textContent = now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
    $('clockDate').textContent = now.toLocaleDateString(settings.language.startsWith('mr') ? 'mr-IN' : 'hi-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  // ---------------- controls ----------------
  function micPressed() {
    if (state.speaking) return;
    if (state.mode === 'idle' || state.mode === 'followup') wake();
  }
  $('micBtn').addEventListener('click', micPressed);
  document.addEventListener('keydown', (e) => {
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    if (e.code === 'Space') { e.preventDefault(); if (!$('start').hidden) return; micPressed(); }
    if (e.key === 'd' || e.key === 'D') { const p = $('devPanel'); p.hidden = !p.hidden; if (!p.hidden) $('devInput').focus(); }
  });

  // testing panel
  const samples = ['Naatu', 'Naatu, Ramayan laga do', 'नातू, कल वाला लता जी का गाना लगाओ', 'Lata ji ka gaana lagao', '2', 'ruko',
    'Advait ko video call karo', 'subah jisne phone kiya usko call karo', 'bedroom ki light band karo', 'darwaza kholo', 'haan',
    'aur zor se', 'dawai ka time ho gaya?', 'aaj kaunsa din hai', 'नातू कालचं गाणं लाव', 'Naatu madad', 'kuch bhi', 'bas'];
  const sBox = document.querySelector('.dev-samples');
  samples.forEach((s) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = s;
    b.addEventListener('click', () => onHeard(s));
    sBox.appendChild(b);
  });
  $('devForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('devInput').value.trim(); if (!v) return;
    $('devInput').value = '';
    onHeard(v);
  });
  $('langSel').value = settings.language;
  $('langSel').addEventListener('change', (e) => {
    settings.language = e.target.value; Store.save(settings);
    state.lang = settings.language.startsWith('mr') ? 'mr' : 'hi';
    startRec(); tickClock();
  });

  // ---------------- start ----------------
  if (!SR) $('supportWarn').hidden = false;
  $('startBtn').addEventListener('click', async () => {
    $('start').hidden = true;
    buildSlides(); tickClock(); renderDevices();
    setInterval(nextSlide, 7000); setInterval(tickClock, 10000);
    showScreen('idle'); setNaatu('idle');
    if (!SR) $('devPanel').hidden = false;
    startRec();
    await speak(L().welcome(elder()));
    caption('');
  });
})();
