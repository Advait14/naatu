/* Naatu simulation: one assistant, two devices (smart TV + smartphone) and a smart home.
   Naatu runs in the background and listens only for its name. It appears on the device that was
   called, does the task (on the TV, the phone or a home device), confirms aloud, then disappears. */

(() => {
  const $ = (id) => document.getElementById(id);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let settings = Store.load();

  // ---------------- the character (same drawing everywhere) ----------------
  const CHAR_SVG = `<div class="ring"></div><svg viewBox="0 0 200 220" aria-hidden="true">
    <path d="M30 220 C34 168 62 146 100 146 C138 146 166 168 170 220 Z" fill="var(--kurta)"/>
    <path d="M92 150 L100 176 L108 150" fill="none" stroke="var(--kurta-line)" stroke-width="4" stroke-linecap="round"/>
    <rect x="88" y="128" width="24" height="24" rx="8" fill="var(--skin-shade)"/>
    <g class="head">
      <ellipse cx="100" cy="88" rx="50" ry="54" fill="var(--skin)"/>
      <ellipse cx="50" cy="92" rx="9" ry="13" fill="var(--skin-shade)"/><ellipse cx="150" cy="92" rx="9" ry="13" fill="var(--skin-shade)"/>
      <path d="M50 80 C46 40 74 26 102 28 C134 30 156 46 152 82 C144 62 128 54 108 56 C88 58 66 56 50 80 Z" fill="var(--hair)"/>
      <path d="M70 74 Q80 69 90 73" stroke="var(--hair)" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M110 73 Q120 69 130 74" stroke="var(--hair)" stroke-width="4" fill="none" stroke-linecap="round"/>
      <g class="eyes"><ellipse cx="80" cy="90" rx="6" ry="7" fill="var(--ink)"/><ellipse cx="120" cy="90" rx="6" ry="7" fill="var(--ink)"/>
        <circle cx="82" cy="88" r="2" fill="#fff"/><circle cx="122" cy="88" r="2" fill="#fff"/></g>
      <ellipse cx="68" cy="108" rx="9" ry="5" fill="var(--cheek)" opacity=".55"/><ellipse cx="132" cy="108" rx="9" ry="5" fill="var(--cheek)" opacity=".55"/>
      <path class="mouth smile" d="M84 114 Q100 128 116 114" stroke="var(--ink)" stroke-width="4" fill="none" stroke-linecap="round"/>
      <ellipse class="mouth talk" cx="100" cy="118" rx="10" ry="7" fill="var(--ink)"/>
    </g></svg><div class="state-label"></div>`;
  document.querySelectorAll('.naatu-char').forEach((el) => (el.innerHTML = CHAR_SVG));
  $('startFace').innerHTML = `<div class="naatu-char">${CHAR_SVG}</div>`;

  // ---------------- devices ----------------
  const D = {
    tv: {
      overlay: $('tvNaatu'), toast: $('tvScreen').querySelector('.toast'),
      layers: { home: 'tvHome', player: 'tvPlayer', app: 'tvApp', photos: 'tvPhotos', call: 'tvCall', gift: 'tvGift', choices: 'tvChoices' },
      screen: 'home', choicesEl: $('tvChoices')
    },
    phone: {
      overlay: $('phNaatu'), toast: $('phoneScreen').querySelector('.toast'),
      layers: { home: 'phHome', player: 'phPlayer', app: 'phApp', camera: 'phCamera', call: 'phCall', choices: 'phChoices' },
      screen: 'home', choicesEl: $('phChoices')
    }
  };

  const state = {
    device: 'tv',          // which device Naatu is talking on
    mode: 'idle',          // idle | listening | followup | preview | confirm | choice | busy
    speaking: false, ignoreUntil: 0,
    lastAction: null, pending: null, choiceList: [], fails: 0,
    lang: settings.language.startsWith('mr') ? 'mr' : 'hi',
    tvOn: true, volume: 60,
    home: { hall: true, bedroom: false, fan: true, ac: false, locked: false, torch: false },
    timers: {}
  };

  // ---------------- replies ----------------
  const R = {
    hi: {
      wake: (n) => `जी, ${n}?`,
      song: (it) => `${it.dev} लगा रहा हूँ।`, show: (it) => `${it.dev} लगा रहा हूँ।`,
      call: (c) => `${c.dev} को वीडियो कॉल लगा रहा हूँ।`, callEnd: 'कॉल खत्म हुआ।',
      app: (a, dv) => `${dv === 'tv' ? 'टीवी' : 'फ़ोन'} पर ${a.dev} खोल दिया।`,
      volUp: 'आवाज़ बढ़ा दी।', volDown: 'आवाज़ कम कर दी।',
      lightOn: (r) => `${r} की लाइट जला दी।`, lightOff: (r) => `${r} की लाइट बंद कर दी।`,
      rooms: { hall: 'हॉल', bedroom: 'बेडरूम' },
      fanOn: 'पंखा चालू कर दिया।', fanOff: 'पंखा बंद कर दिया।', acOn: 'एसी चालू कर दिया।', acOff: 'एसी बंद कर दिया।',
      torchOn: 'टॉर्च जला दी।', torchOff: 'टॉर्च बंद कर दी।', tvOn: 'टीवी चालू कर दिया।', tvOff: 'टीवी बंद कर रहा हूँ।',
      lock: 'दरवाज़ा बंद हो गया।', lockAsk: 'दरवाज़ा बंद करूँ?', unlockAsk: 'दरवाज़ा खोलूँ? हाँ या ना बोलिए।', unlock: 'दरवाज़ा खुल गया।',
      photos: 'ये लीजिए, घर की फ़ोटो।',
      time: (t) => `अभी ${t} बजे हैं।`, date: (d) => `आज ${d} है।`,
      medDue: (m, t) => `${t} बजे की ${m} का समय हो गया है। पानी के साथ ले लीजिए।`,
      medNext: (m, t) => `अगली दवाई ${m}, ${t} बजे है। मैं याद दिला दूँगा।`, medNone: 'आज की सब दवाई हो गई है।',
      help: (f) => `मैंने ${f} को खबर कर दी है। वो अभी फ़ोन करेंगे।`,
      greet: (n, c) => `मैं ठीक हूँ, ${n}। आप कैसे हैं? ${c} से बात करनी है?`,
      offer: (c) => `${c.dev} से बात करनी है? वीडियो कॉल लगा दूँ?`,
      clarify: (a, b) => `${a}, या ${b}?`, fallback: 'इनमें से कौनसा? नंबर बोलिए।',
      again: 'एक बार फिर बताइए, क्या करूँ?', silence: 'मैं यहीं हूँ, जब चाहिए बुलाइए।',
      cancel: 'ठीक है, रुक गया।', bye: (n) => `ठीक है, ${n}।`, ok: 'ठीक है।',
      welcome: (n) => `नमस्ते ${n}। मैं नातू। जब भी कुछ चाहिए, बस नातू बोलिए।`,
      remote: (who, what) => `${who} ने ${what}।`,
      remoteWhat: { lights_off: 'लाइट बंद की', lights_on: 'लाइट जलाई', lock_door: 'दरवाज़ा बंद किया',
        routine_morning: 'सुबह की दिनचर्या चलाई: लाइट जलाई और आरती लगाई', routine_night: 'शुभ रात्रि दिनचर्या चलाई: लाइट और पंखा बंद, दरवाज़ा बंद' },
      state: { listening: 'सुन रहा हूँ', thinking: 'समझ रहा हूँ', doing: 'कर रहा हूँ', done: 'हो गया', followup: 'और कुछ?' },
      kind: { song: '🎵 गाना', show: '📺 शो' },
      on: 'चालू', off: 'बंद', open: 'खुला', closed: 'बंद',
      cap: {
        song: (it) => `🎵 ${it.dev}`, show: (it) => `📺 ${it.dev}`, call: (c) => `📞 ${c.dev} को वीडियो कॉल`, app: (a) => `📱 ${a.dev} खोलना`,
        lights_on: '💡 लाइट चालू', lights_off: '💡 लाइट बंद', fan_on: '🌀 पंखा चालू', fan_off: '🌀 पंखा बंद', ac_on: '❄️ एसी चालू', ac_off: '❄️ एसी बंद',
        torch_on: '🔦 टॉर्च चालू', torch_off: '🔦 टॉर्च बंद', tv_on: '📺 टीवी चालू', tv_off: '📺 टीवी बंद',
        lock_door: '🔒 दरवाज़ा बंद', unlock_door: '🔓 दरवाज़ा खुला', volume_up: '🔊 आवाज़ ज़्यादा', volume_down: '🔉 आवाज़ कम',
        show_photos: '🖼️ घर की फ़ोटो', help: '🆘 परिवार को खबर'
      }
    },
    mr: {
      wake: (n) => `बोला, ${n}?`,
      song: (it) => `${it.dev} लावतो.`, show: (it) => `${it.dev} लावतो.`,
      call: (c) => `${c.dev}ला व्हिडिओ कॉल लावतो.`, callEnd: 'कॉल संपला.',
      app: (a, dv) => `${dv === 'tv' ? 'टीव्हीवर' : 'फोनवर'} ${a.dev} उघडलं.`,
      volUp: 'आवाज वाढवला.', volDown: 'आवाज कमी केला.',
      lightOn: (r) => `${r}मधला दिवा लावला.`, lightOff: (r) => `${r}मधला दिवा बंद केला.`,
      rooms: { hall: 'हॉल', bedroom: 'बेडरूम' },
      fanOn: 'पंखा लावला.', fanOff: 'पंखा बंद केला.', acOn: 'एसी चालू केला.', acOff: 'एसी बंद केला.',
      torchOn: 'टॉर्च लावली.', torchOff: 'टॉर्च बंद केली.', tvOn: 'टीव्ही चालू केला.', tvOff: 'टीव्ही बंद करतो.',
      lock: 'दार बंद झालं.', lockAsk: 'दार बंद करू का?', unlockAsk: 'दार उघडू का? हो किंवा नाही सांगा.', unlock: 'दार उघडलं.',
      photos: 'ह्या घ्या, घरचे फोटो.',
      time: (t) => `आता ${t} वाजले आहेत.`, date: (d) => `आज ${d} आहे.`,
      medDue: (m, t) => `${t} ची ${m} घ्यायची वेळ झाली आहे.`,
      medNext: (m, t) => `पुढची गोळी ${m}, ${t} ला आहे. मी आठवण करून देईन.`, medNone: 'आजच्या सगळ्या गोळ्या झाल्या.',
      help: (f) => `मी ${f}ला कळवलं आहे. तो लगेच फोन करेल.`,
      greet: (n, c) => `मी मजेत आहे, ${n}. तुम्ही कसे आहात? ${c}शी बोलायचं का?`,
      offer: (c) => `${c.dev}शी बोलायचं का? व्हिडिओ कॉल लावू का?`,
      clarify: (a, b) => `${a}, की ${b}?`, fallback: 'ह्यापैकी कोणतं? नंबर सांगा.',
      again: 'परत एकदा सांगा, काय करू?', silence: 'मी इथेच आहे, लागेल तेव्हा बोलवा.',
      cancel: 'ठीक आहे, थांबलो.', bye: (n) => `बरं, ${n}.`, ok: 'बरं.',
      welcome: (n) => `नमस्कार ${n}. मी नातू. काही लागलं तर फक्त नातू म्हणा.`,
      remote: (who, what) => `${who}ने ${what}.`,
      remoteWhat: { lights_off: 'दिवा बंद केला', lights_on: 'दिवा लावला', lock_door: 'दार बंद केलं',
        routine_morning: 'सकाळचा दिनक्रम सुरू केला: दिवा लावला आणि आरती लावली', routine_night: 'शुभ रात्री दिनक्रम सुरू केला: दिवे आणि पंखा बंद, दार बंद' },
      state: { listening: 'ऐकतोय', thinking: 'समजून घेतोय', doing: 'करतोय', done: 'झालं', followup: 'अजून काही?' },
      kind: { song: '🎵 गाणं', show: '📺 कार्यक्रम' },
      on: 'चालू', off: 'बंद', open: 'उघडं', closed: 'बंद',
      cap: {
        song: (it) => `🎵 ${it.dev}`, show: (it) => `📺 ${it.dev}`, call: (c) => `📞 ${c.dev}ला व्हिडिओ कॉल`, app: (a) => `📱 ${a.dev} उघडणं`,
        lights_on: '💡 दिवा चालू', lights_off: '💡 दिवा बंद', fan_on: '🌀 पंखा चालू', fan_off: '🌀 पंखा बंद', ac_on: '❄️ एसी चालू', ac_off: '❄️ एसी बंद',
        torch_on: '🔦 टॉर्च चालू', torch_off: '🔦 टॉर्च बंद', tv_on: '📺 टीव्ही चालू', tv_off: '📺 टीव्ही बंद',
        lock_door: '🔒 दार बंद', unlock_door: '🔓 दार उघडं', volume_up: '🔊 आवाज जास्त', volume_down: '🔉 आवाज कमी',
        show_photos: '🖼️ घरचे फोटो', help: '🆘 घरच्यांना कळवलं'
      }
    }
  };
  const L = () => R[state.lang] || R.hi;
  // strings for calls, voice messages and medicine reminders
  const X = {
    hi: {
      trySay: ['“रामायण लगाओ”', '“अद्वैत को वीडियो कॉल करो”', '“बेडरूम की लाइट जलाओ”'],
      ringing: 'घंटी बज रही है…', connected: 'जुड़ गए', missedTitle: (n) => `${n} ने फ़ोन नहीं उठाया`,
      noAnswer: (n) => `${n} ने फ़ोन नहीं उठाया। फिर से कॉल करूँ, या आवाज़ संदेश भेज दूँ?`,
      recordAsk: (n) => `ठीक है, ${n} के लिए संदेश बोलिए।`, msgSent: (n) => `${n} को आपका संदेश भेज दिया।`,
      callEnded: 'कॉल बंद कर दिया।',
      remind: (e, m, t) => `${e}, ${t} बजे की ${m} का समय हो गया। ले ली हो तो बोलिए, हो गया।`,
      medTaken: 'बहुत बढ़िया। घरवालों को बता दिया।', medLater: 'ठीक है, दस मिनट बाद फिर याद दिलाऊँगा।',
      medTime: (t) => `${t} बजे · दवाई का समय`,
      cap: { routine_night: '🌙 शुभ रात्रि: सब बंद, दरवाज़ा बंद', routine_morning: '🌅 सुप्रभात: लाइट और आरती', all_off: '⏻ लाइट, पंखा, एसी बंद', all_lights_on: '💡 सारी लाइटें चालू' },
      night: (e) => `शुभ रात्रि ${e}। लाइट, पंखा और एसी बंद कर दिए, और दरवाज़ा भी बंद है।`,
      morning: (e) => `सुप्रभात ${e}! हॉल की लाइट जला दी और आरती लगा दी।`,
      allOff: 'लाइट, पंखा और एसी, सब बंद कर दिया।', allOn: 'सारी लाइटें जला दीं।',
      cNight: 'शुभ रात्रि · सब बंद', cMorning: 'सुप्रभात · लाइट चालू', cAllOff: 'लाइट · पंखा · एसी · बंद', cAllOn: 'सारी लाइटें · चालू',
      photoFrom: (n) => `${n} ने फ़ोटो भेजी`, photoAsk: (n) => `${n} ने एक फ़ोटो भेजी है। देखिए! ${n} को वीडियो कॉल करूँ?`,
      helpTitle: 'मदद आ रही है', helpSub: (f) => `${f} को खबर दी है · जवाब का इंतज़ार`,
      helpAckTitle: (f) => `${f} ने देख लिया ✓`, helpAck: (f) => `${f} ने आपका संदेश देख लिया है। वो अभी फ़ोन कर रहे हैं।`,
      helpEsc: (f, n) => `${f} ने अभी तक जवाब नहीं दिया। ${n} को वीडियो कॉल लगा रहा हूँ।`,
      checkIn: (f, e) => `${e}, ${f} पूछ रहे हैं, सब ठीक है?`, checkOk: (f) => `बढ़िया। ${f} को बता दिया कि सब ठीक है।`,
      nextMed: (m, t) => `💊 ${t} बजे · ${m}`, noMed: '🙏 आज की सारी दवाई हो गई'
    },
    mr: {
      trySay: ['“रामायण लाव”', '“अद्वैतला व्हिडिओ कॉल कर”', '“बेडरूमचा दिवा लाव”'],
      ringing: 'रिंग होतेय…', connected: 'जोडले गेले', missedTitle: (n) => `${n}ने फोन उचलला नाही`,
      noAnswer: (n) => `${n}ने फोन उचलला नाही. पुन्हा कॉल करू, की आवाजी निरोप पाठवू?`,
      recordAsk: (n) => `ठीक आहे, ${n}साठी निरोप बोला.`, msgSent: (n) => `${n}ला तुमचा निरोप पाठवला.`,
      callEnded: 'कॉल बंद केला.',
      remind: (e, m, t) => `${e}, ${t} वाजताच्या ${m}ची वेळ झाली. घेतली असेल तर म्हणा, झालं.`,
      medTaken: 'छान. घरच्यांना कळवलं.', medLater: 'ठीक आहे, दहा मिनिटांनी पुन्हा आठवण करून देतो.',
      medTime: (t) => `${t} वाजता · औषधाची वेळ`,
      cap: { routine_night: '🌙 शुभ रात्री: सगळं बंद, दार बंद', routine_morning: '🌅 सुप्रभात: दिवा आणि आरती', all_off: '⏻ दिवे, पंखा, एसी बंद', all_lights_on: '💡 सगळे दिवे चालू' },
      night: (e) => `शुभ रात्री ${e}. दिवे, पंखा आणि एसी बंद केले, आणि दारही बंद आहे.`,
      morning: (e) => `सुप्रभात ${e}! हॉलचा दिवा लावला आणि आरती लावली.`,
      allOff: 'दिवे, पंखा आणि एसी, सगळं बंद केलं.', allOn: 'सगळे दिवे लावले.',
      cNight: 'शुभ रात्री · सगळं बंद', cMorning: 'सुप्रभात · दिवा चालू', cAllOff: 'दिवे · पंखा · एसी · बंद', cAllOn: 'सगळे दिवे · चालू',
      photoFrom: (n) => `${n}ने फोटो पाठवला`, photoAsk: (n) => `${n}ने एक फोटो पाठवला आहे. बघा! ${n}ला व्हिडिओ कॉल लावू?`,
      helpTitle: 'मदत येत आहे', helpSub: (f) => `${f}ला कळवलं आहे · उत्तराची वाट`,
      helpAckTitle: (f) => `${f}ने पाहिलं ✓`, helpAck: (f) => `${f}ने तुमचा निरोप पाहिला आहे. तो लगेच फोन करतोय.`,
      helpEsc: (f, n) => `${f}ने अजून उत्तर दिलं नाही. ${n}ला व्हिडिओ कॉल लावतो.`,
      checkIn: (f, e) => `${e}, ${f} विचारतोय, सगळं ठीक आहे ना?`, checkOk: (f) => `छान. ${f}ला कळवलं की सगळं ठीक आहे.`,
      nextMed: (m, t) => `💊 ${t} वाजता · ${m}`, noMed: '🙏 आजची सगळी औषधं झाली'
    }
  };
  const tx = () => X[state.lang] || X.hi;
  const elder = () => settings.elderNameDev || settings.elderName;
  const familyDev = () => { const c = settings.contacts.find((x) => x.name === settings.familyNotifyName); return c ? c.dev : settings.familyNotifyName; };

  // ---------------- UI helpers ----------------
  function showLayer(dev, name) {
    const d = D[dev];
    Object.entries(d.layers).forEach(([k, id]) => $(id).classList.toggle('on', k === name));
    if (name !== 'choices') d.screen = name;
    $(dev === 'tv' ? 'tvScreen' : 'phoneScreen').classList.toggle('choosing', name === 'choices');
    $(dev === 'tv' ? 'tvScreen' : 'phoneScreen').classList.toggle('in-call', name === 'call');
  }
  function hideChoices() { ['tv', 'phone'].forEach((dv) => { if (D[dv].choicesEl.classList.contains('on')) showLayer(dv, D[dv].screen); }); }

  function setNaatu(s) {
    const o = D[state.device].overlay;
    const other = D[state.device === 'tv' ? 'phone' : 'tv'].overlay;
    other.classList.remove('show');
    const hasHeard = o.querySelector('.heard').classList.contains('show');
    o.className = `${state.device === 'tv' ? 'tv-naatu' : 'ph-naatu'} show s-${s}` + (state.speaking ? ' speaking' : '') + (hasHeard ? ' has-heard' : '');
    const ts = o.querySelector('.try-say .ts-list'); if (ts) ts.innerHTML = tx().trySay.map((x) => `<span>${x}</span>`).join('');
    o.querySelector('.state-label').textContent = L().state[s] || '';
    const LW = state.lang === 'mr' ? { listening: 'नातू ऐकतोय…', followup: 'आणखी काही? बोला, मी ऐकतोय' } : { listening: 'नातू सुन रहा है…', followup: 'और कुछ? बोलिए, मैं सुन रहा हूँ' };
    o.querySelector('.listen-word').textContent = LW[s] || '';
    const live = ['listening', 'followup'].includes(s);
    $('remoteMic').classList.toggle('live', live && state.device === 'tv');
    $('phoneMicBtn').classList.toggle('live', live && state.device === 'phone');
    $('listenDot').className = 'listen-dot ' + (live ? 'hot' : 'on');
  }
  function hideNaatu() {
    ['tv', 'phone'].forEach((dv) => {
      const o = D[dv].overlay; o.classList.remove('show');
      o.querySelector('.caption').classList.remove('show'); o.querySelector('.heard').classList.remove('show');
      o.querySelector('.big-heard').classList.remove('show');
    });
    $('remoteMic').classList.remove('live'); $('phoneMicBtn').classList.remove('live');
    $('listenDot').className = 'listen-dot on';
  }
  function caption(text) {
    const c = D[state.device].overlay.querySelector('.caption');
    if (!text) { c.classList.remove('show'); return; }
    c.textContent = text; c.classList.add('show');
  }
  function heard(text) {
    const h = D[state.device].overlay.querySelector('.heard');
    D[state.device].overlay.classList.toggle('has-heard', !!text);
    if (!text) { h.classList.remove('show'); D[state.device].overlay.querySelector('.big-heard').classList.remove('show'); return; }
    h.textContent = `“${text}”`; h.classList.add('show');
    const b = D[state.device].overlay.querySelector('.big-heard');
    b.textContent = text; b.classList.add('show');
  }
  function toast(dev, text, ms = 3500) {
    const t = D[dev].toast; t.textContent = text; t.hidden = false;
    clearTimeout(state.timers['toast' + dev]); state.timers['toast' + dev] = setTimeout(() => (t.hidden = true), ms);
  }
  function clearTimer(n) { clearTimeout(state.timers[n]); state.timers[n] = null; }

  function renderHome() {
    const t = L(); const h = state.home;
    const set = (id, on, txt) => { const el = $(id); el.classList.toggle('on', on); el.querySelector('.iot-state').textContent = txt; };
    set('iotHallLight', h.hall, h.hall ? t.on : t.off);
    set('iotBedLight', h.bedroom, h.bedroom ? t.on : t.off);
    set('iotFan', h.fan, h.fan ? t.on : t.off);
    set('iotAc', h.ac, h.ac ? `${t.on} · 24°` : t.off);
    set('iotDoor', h.locked, h.locked ? t.closed : t.open);
    $('iotDoor').querySelector('.iot-icon').textContent = h.locked ? '🔒' : '🔓';
    set('iotVol', state.tvOn, state.tvOn ? String(state.volume) : t.off);
    $('phTorch').hidden = !h.torch;
    $('tvOff').classList.toggle('on', !state.tvOn);
  }
  function flash(id) {
    const el = $(id); el.classList.add('flash', 'updating');
    setTimeout(() => el.classList.remove('flash'), 1200);
    setTimeout(() => el.classList.remove('updating'), 900);
  }
  // Big glowing confirmation (Alexa pattern): shows the device's new state on the screen Naatu is on
  function bigConfirm(dev, iotId, icon) {
    const box = (dev === 'tv' ? $('tvScreen') : $('phoneScreen')).querySelector('.big-confirm');
    let text = '';
    if (iotId) { const el = $(iotId); icon = icon || el.querySelector('.iot-icon').textContent; text = `${el.querySelector('.iot-name').textContent} · ${el.querySelector('.iot-state').textContent}`; }
    else text = arguments[3] || (state.home.torch ? 'टॉर्च · चालू' : 'टॉर्च · बंद');
    box.querySelector('.bc-icon').textContent = icon; box.querySelector('.bc-text').textContent = text;
    box.classList.remove('off'); box.classList.toggle('off', /बंद|off/i.test(text) && !/🔒/.test(icon));
    box.classList.add('show'); clearTimer('confirm' + dev);
    state.timers['confirm' + dev] = setTimeout(() => box.classList.remove('show'), 2400);
  }
  // support settings from the family page (Lloyds pattern)
  const support = () => (settings.support && settings.support.on && settings.support) || {};
  function applySupport() { document.body.classList.toggle('big-captions', !!support().bigCaptions); }


  // ---------------- speech out ----------------
  let voices = [];
  const loadVoices = () => { voices = window.speechSynthesis ? speechSynthesis.getVoices() : []; };
  if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
  function pickVoice() {
    for (const w of state.lang === 'mr' ? ['mr-IN', 'hi-IN'] : ['hi-IN']) {
      const v = voices.find((x) => x.lang === w) || voices.find((x) => x.lang && x.lang.startsWith(w.slice(0, 2)));
      if (v) return v;
    }
    return null;
  }
  function setMediaVolume(v) {
    document.querySelectorAll('.player-frame iframe').forEach((f) => {
      try { f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [v] }), '*'); } catch (e) {}
    });
  }
  const duck = (on) => setMediaVolume(on ? Math.min(15, state.volume) : state.volume);

  function speak(text) {
    caption(text);
    return new Promise((resolve) => {
      state.speaking = true; D[state.device].overlay.classList.add('speaking'); duck(true);
      const finish = () => {
        if (!state.speaking) return;
        state.speaking = false; state.ignoreUntil = Date.now() + 1000;
        D.tv.overlay.classList.remove('speaking'); D.phone.overlay.classList.remove('speaking');
        clearTimer('speakFallback'); resolve();
      };
      if (!window.speechSynthesis) { state.timers.speakFallback = setTimeout(finish, 900 + text.length * 70); return; }
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const v = pickVoice(); if (v) u.voice = v;
      u.lang = v ? v.lang : 'hi-IN'; u.rate = support().slowVoice ? 0.7 : 0.85;
      u.onend = finish; u.onerror = finish;
      speechSynthesis.speak(u);
      state.timers.speakFallback = setTimeout(finish, 2500 + text.length * 120);
    });
  }

  // ---------------- speech in: always listening, but only acts on "Naatu" ----------------
  let rec = null, wantRec = false;
  function startRec() {
    if (!SR) return;
    stopRec();
    rec = new SR();
    rec.lang = settings.language || 'hi-IN'; rec.continuous = true; rec.interimResults = true;
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]; const txt = r[0].transcript.trim();
        if (!txt || state.speaking || Date.now() < state.ignoreUntil) continue;
        if (!r.isFinal) { if (state.mode !== 'idle') { heard(txt); restartSilence(); } continue; }
        onHeard(txt);
      }
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { wantRec = false; toast('tv', 'Microphone blocked: allow the mic and reload', 8000); }
    };
    rec.onend = () => { if (wantRec) setTimeout(() => { try { rec.start(); } catch (err) {} }, 250); };
    wantRec = true; try { rec.start(); } catch (err) {}
    $('listenDot').className = 'listen-dot on';
  }
  function stopRec() { wantRec = false; if (rec) { try { rec.abort(); } catch (e) {} } }

  function restartSilence() {
    clearTimer('silence');
    if (['listening', 'choice', 'confirm'].includes(state.mode)) {
      state.timers.silence = setTimeout(async () => { await speak(L().silence); goIdle(); }, 6000);
    } else if (state.mode === 'followup') {
      state.timers.silence = setTimeout(goIdle, 8000);
    } else if (state.mode === 'record') {
      state.timers.silence = setTimeout(async () => { stopRecording(); await speak(L().silence); goIdle(); }, 9000);
    } else if (state.mode === 'checkin') {
      state.timers.silence = setTimeout(() => { Store.addLog({ action: 'checkin_noreply', by: 'elder' }); goIdle(); }, 12000);
    } else if (state.mode === 'reminder') {
      state.timers.silence = setTimeout(goIdle, 12000);   // the card stays on screen until answered
    }
  }

  // ---------------- flow ----------------
  const defaultDevice = () => (state.tvOn ? 'tv' : 'phone');

  async function wake(dev) {
    clearTimer('preview');
    state.device = dev || defaultDevice();
    state.mode = 'listening'; state.fails = 0; markActive();
    setNaatu('listening'); heard(''); duck(true);
    await speak(L().wake(elder()));
    setNaatu('listening'); restartSilence();
  }
  function goIdle() {
    clearTimer('silence'); clearTimer('preview');
    state.mode = 'idle'; state.pending = null;
    hideChoices(); duck(false);
    hideNaatu();   // Naatu disappears until called again
  }
  function followup() { state.mode = 'followup'; setNaatu('followup'); restartSilence(); }

  function onHeard(txt, fromDevice) {
    const r = Intents.parse(txt, { settings, log: Store.log(), mode: state.mode, lastAction: state.lastAction });
    if (state.mode === 'idle') {
      if (!r.woke) return;      // TV dialogue and household chatter are ignored
      markActive();
      state.device = fromDevice || (r.device === 'phone' ? 'phone' : defaultDevice());
      if (r.action === 'wake') { wake(state.device); return; }
      setNaatu('listening');
    }
    handle(r);
  }

  async function handle(r) {
    clearTimer('silence');
    state.lang = r.lang || state.lang;
    heard(r.heard);
    const t = L();
    if (state.mode === 'busy') return;
    if (state.mode === 'record') return finishRecording(r);
    if (state.mode === 'reminder') return answerReminder(r);
    if (state.mode === 'checkin') return answerCheckIn(r);
    if (state.mode === 'choice' && state.callMissed) {
      const raw = (r.heard || '').toLowerCase();
      let pick = r.action === 'choose' ? r.index : -1;
      if (/phir|fir se|dobara|again|फिर|दोबारा|पुन्हा|परत/.test(raw)) pick = 0;
      if (/sandesh|message|msg|record|संदेश|मैसेज|रिकॉर्ड|निरोप/.test(raw)) pick = 1;
      if (pick === 0 || pick === 1) return pickMissed(pick);
    }
    if (r.action === 'end' && activeCall()) { setNaatu('done'); endCall(activeCall(), true); await speak(tx().callEnded); return goIdle(); }
    if (state.mode === 'preview') {
      if (['cancel', 'no', 'end'].includes(r.action)) {
        clearTimer('preview'); setNaatu('listening'); await speak(t.cancel); followup();
      }
      return;
    }
    switch (r.action) {
      case 'wake': return wake(state.device);
      case 'cancel': setNaatu('done'); await speak(t.cancel); return followup();
      case 'end': setNaatu('done'); await speak(t.bye(elder())); return goIdle();
      case 'yes': if (state.mode === 'confirm' && state.pending) { const p = state.pending; state.pending = null; return preview(p, true); } break;
      case 'no': if (state.mode === 'confirm') { state.pending = null; setNaatu('done'); await speak(t.ok); return followup(); } break;
      case 'choose': {
        const item = state.choiceList[r.index];
        if (item) { hideChoices(); return preview(Object.assign({}, r, { action: item._kind, item, confidence: 1 })); }
        break;
      }
    }
    if (state.mode === 'choice' && r.item) hideChoices();
    if (['yes', 'no', 'choose'].includes(r.action)) r = Object.assign({}, r, { action: 'unknown' });

    switch (r.action) {
      case 'unknown':
        state.fails++;
        if (state.fails >= 2) return showFallbackCards();
        setNaatu('listening'); await speak(t.again); state.mode = 'listening'; setNaatu('listening'); return restartSilence();
      case 'ask_clarification': return askChoice(r);
      case 'unlock_door': return askConfirm(Object.assign({}, r, { confidence: 1 }), t.unlockAsk);
      case 'lock_door': if (r.confidence < 0.7) return askConfirm(Object.assign({}, r, { confidence: 1 }), t.lockAsk); return preview(r);
      case 'offer_call': return askConfirm(Object.assign({}, r, { action: 'video_call', confidence: 1 }), t.offer(r.item));
      case 'greet': {
        const c = settings.contacts[0];
        setNaatu('done'); state.pending = { action: 'video_call', item: c, lang: state.lang, confidence: 1 }; state.mode = 'confirm';
        await speak(t.greet(elder(), c.dev)); setNaatu('listening'); return restartSilence();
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
      case 'medicine': setNaatu('doing'); await speak(medicineLine()); setNaatu('done'); return followup();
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
    if (r.action === 'open_app') return c.app(r.item);
    return c[r.action] || tx().cap[r.action] || '';
  }

  // show what Naatu understood for 1.5 s before acting ("ruko" cancels)
  function preview(r, quick) {
    state.mode = 'preview'; setNaatu('thinking'); caption(captionFor(r));
    clearTimer('preview'); state.timers.preview = setTimeout(() => execute(r), quick ? 300 : 1500);
  }

  // where should the action happen?
  function targetFor(r) {
    if (['play_song', 'play_show', 'show_photos'].includes(r.action)) return r.device || (state.tvOn ? 'tv' : state.device);
    if (r.action === 'open_app') return r.device || r.item.device;
    if (r.action === 'video_call') return r.device || state.device;
    return null;   // home devices
  }

  async function execute(r) {
    state.mode = 'busy'; setNaatu('doing');
    const t = L(); const h = state.home; let line = '';
    const target = targetFor(r);
    if (target === 'tv' && !state.tvOn && r.action !== 'tv_off') { state.tvOn = true; }
    const room = r.room || 'hall';
    switch (r.action) {
      case 'play_song': playMedia(target, r.item, 'song'); line = t.song(r.item); break;
      case 'play_show': playMedia(target, r.item, 'show'); line = t.show(r.item); break;
      case 'show_photos': showPhotos(target); line = t.photos; break;
      case 'video_call': startCall(target, r.item); line = t.call(r.item); break;
      case 'open_app': openApp(target, r.item); line = t.app(r.item, target); break;
      case 'volume_up': state.volume = Math.min(100, state.volume + 20); flash('iotVol'); line = t.volUp; break;
      case 'volume_down': state.volume = Math.max(0, state.volume - 20); flash('iotVol'); line = t.volDown; break;
      case 'lights_on': h[room] = true; flash(room === 'bedroom' ? 'iotBedLight' : 'iotHallLight'); line = t.lightOn(t.rooms[room]); break;
      case 'lights_off': h[room] = false; flash(room === 'bedroom' ? 'iotBedLight' : 'iotHallLight'); line = t.lightOff(t.rooms[room]); break;
      case 'fan_on': h.fan = true; flash('iotFan'); line = t.fanOn; break;
      case 'fan_off': h.fan = false; flash('iotFan'); line = t.fanOff; break;
      case 'ac_on': h.ac = true; flash('iotAc'); line = t.acOn; break;
      case 'ac_off': h.ac = false; flash('iotAc'); line = t.acOff; break;
      case 'lock_door': h.locked = true; flash('iotDoor'); line = t.lock; break;
      case 'unlock_door': h.locked = false; flash('iotDoor'); line = t.unlock; break;
      case 'torch_on': h.torch = true; line = t.torchOn; break;
      case 'torch_off': h.torch = false; line = t.torchOff; break;
      case 'tv_on': state.tvOn = true; showLayer('tv', 'home'); line = t.tvOn; break;
      case 'tv_off': line = t.tvOff; break;
      case 'help': raiseHelp(); line = t.help(familyDev()); break;
      case 'routine_night':
        Object.assign(h, { hall: false, bedroom: false, fan: false, ac: false, locked: true });
        ['iotHallLight', 'iotBedLight', 'iotFan', 'iotAc', 'iotDoor'].forEach(flash); line = tx().night(elder()); break;
      case 'routine_morning': {
        h.hall = true; flash('iotHallLight'); state.tvOn = true;
        const aarti = settings.songs.find((x) => x.id === 'aarti'); if (aarti) playMedia('tv', aarti, 'song');
        line = tx().morning(elder()); break;
      }
      case 'all_off': Object.assign(h, { hall: false, bedroom: false, fan: false, ac: false }); ['iotHallLight', 'iotBedLight', 'iotFan', 'iotAc'].forEach(flash); line = tx().allOff; break;
      case 'all_lights_on': Object.assign(h, { hall: true, bedroom: true }); ['iotHallLight', 'iotBedLight'].forEach(flash); line = tx().allOn; break;
    }
    renderHome();
    const iotFor = { lights_on: room === 'bedroom' ? 'iotBedLight' : 'iotHallLight', lights_off: room === 'bedroom' ? 'iotBedLight' : 'iotHallLight',
      fan_on: 'iotFan', fan_off: 'iotFan', ac_on: 'iotAc', ac_off: 'iotAc', lock_door: 'iotDoor', unlock_door: 'iotDoor', volume_up: 'iotVol', volume_down: 'iotVol' };
    if (iotFor[r.action]) bigConfirm(state.device, iotFor[r.action]);
    if (r.action === 'torch_on' || r.action === 'torch_off') bigConfirm('phone', null, '🔦');
    const multi = { routine_night: ['🌙', tx().cNight, true], routine_morning: ['🌅', tx().cMorning], all_off: ['⏻', tx().cAllOff, true], all_lights_on: ['💡', tx().cAllOn] }[r.action];
    if (multi) { bigConfirm(state.device, null, multi[0], multi[1]); setTimeout(() => (state.device === 'tv' ? $('tvScreen') : $('phoneScreen')).querySelector('.big-confirm').classList.toggle('off', !!multi[2]), 0); }
    Store.addLog({ action: r.action, target: r.item ? r.item.id : (r.room || null), by: 'elder', heard: r.heard, device: target || 'home' });
    if (r.item) state.lastAction = r;
    await speak(line);
    if (r.action === 'tv_off') { state.tvOn = false; showLayer('tv', 'home'); renderHome(); if (state.device === 'tv') { hideNaatu(); state.mode = 'idle'; return; } }
    setNaatu('done');
    if (r.action === 'video_call') { setTimeout(() => { if (state.mode === 'busy') goIdle(); }, 1000); return; }   // get out of the way of the call
    setTimeout(() => { if (state.mode === 'busy') followup(); }, 900);
  }

  function askChoice(r) {
    const choices = (r.choices || []).slice(0, 4);
    state.choiceList = choices.map((c) => Object.assign({ _kind: c._kind || (r.kind === 'mixed' ? 'play_song' : r.kind) }, c));
    const names = state.choiceList.map((c) => c.dev);
    const line = names.length >= 2 ? L().clarify(names[0], names[1]) : `${names[0]}?`;
    renderChoices(state.choiceList, line);
    state.mode = 'choice'; setNaatu('listening');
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
    state.choiceList = pool; state.fails = 0;
    renderChoices(pool, L().fallback);
    state.mode = 'choice'; setNaatu('listening');
    await speak(L().fallback); setNaatu('listening'); restartSilence();
  }
  function renderChoices(list, title) {
    const el = D[state.device].choicesEl;
    el.querySelector('.choice-title').textContent = title;
    const grid = el.querySelector('.choice-grid'); grid.innerHTML = '';
    const icon = { play_song: '🎵', play_show: '📺', video_call: '📞' };
    list.forEach((c, i) => {
      const b = document.createElement('button'); b.className = 'choice-card';
      b.innerHTML = `<span class="num">${i + 1}</span><span class="ico">${icon[c._kind] || ''}</span><span class="lbl">${c.dev}<span class="sub">${c.title || c.name || ''}</span></span>`;
      b.addEventListener('click', () => handle({ action: 'choose', index: i, heard: String(i + 1), lang: state.lang }));
      grid.appendChild(b);
    });
    Object.entries(D[state.device].layers).forEach(([k, id]) => { if (k === 'choices') $(id).classList.add('on'); });
    $(state.device === 'tv' ? 'tvScreen' : 'phoneScreen').classList.add('choosing');
  }
  function askConfirm(p, q) {
    state.pending = p; state.mode = 'confirm'; setNaatu('listening');
    return speak(q).then(() => { setNaatu('listening'); restartSilence(); });
  }
  function medicineLine() {
    const t = L(); const now = new Date(); const mins = now.getHours() * 60 + now.getMinutes();
    const toMin = (s) => { const [hh, mm] = s.split(':').map(Number); return hh * 60 + mm; };
    const fmt = (s) => { const [hh, mm] = s.split(':').map(Number); const h12 = ((hh + 11) % 12) + 1; return mm ? `${h12}:${String(mm).padStart(2, '0')}` : `${h12}`; };
    const list = (settings.reminders || []).slice().sort((a, b) => toMin(a.time) - toMin(b.time));
    const label = (r) => (state.lang === 'mr' ? r.textMr || r.text : r.text);
    const due = list.find((r) => mins >= toMin(r.time) && mins - toMin(r.time) <= 60);
    if (due) return t.medDue(label(due), fmt(due.time));
    const next = list.find((r) => toMin(r.time) > mins);
    return next ? t.medNext(label(next), fmt(next.time)) : t.medNone;
  }

  // ---------------- actions on the devices ----------------
  function ytId(url) {
    if (!url) return '';
    const m = String(url).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
    return m ? m[1] : (/^[\w-]{11}$/.test(url) ? url : '');
  }
  function playMedia(dev, item, kind) {
    const frame = $(dev === 'tv' ? 'tvPlayerFrame' : 'phPlayerFrame');
    const id = ytId(item.youtube);
    frame.innerHTML = id
      ? `<iframe allow="autoplay; encrypted-media" src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&enablejsapi=1&rel=0&controls=0"></iframe>`
      : `<div class="mock-player"><div><div class="disc"></div><div class="bars"><span></span><span></span><span></span><span></span><span></span></div>
         <div class="mock-note">Prototype player · add a YouTube link on the family page to play the real ${kind}</div></div></div>`;
    if (id) setTimeout(() => setMediaVolume(Math.min(15, state.volume)), 1500);
    if (dev === 'tv') { $('tvPlayerKind').textContent = L().kind[kind]; $('tvPlayerTitle').textContent = item.dev; }
    else $('phPlayerTitle').textContent = item.dev;
    showLayer(dev, 'player');
  }
  function openApp(dev, app) {
    if (dev === 'phone' && app.id === 'camera') { showLayer('phone', 'camera'); return; }
    if (dev === 'phone' && app.id === 'gallery') { $('phAppName').textContent = '🖼️ ' + app.name; showLayer('phone', 'app'); return; }
    if (dev === 'tv') {
      document.querySelectorAll('.tv-app').forEach((a) => a.classList.toggle('focus', a.dataset.app === app.id));
      $('tvAppName').textContent = app.name; showLayer('tv', 'app');
    } else { $('phAppName').textContent = app.name; showLayer('phone', 'app'); }
  }
  // ---------------- video calls (WhatsApp / FaceTime pattern) ----------------
  const noAnswer = (c) => c.answers === false || (c.answers === undefined && c.id === 'riya');
  const callEl = (dev) => $(dev === 'tv' ? 'tvCall' : 'phCall');
  const activeCall = () => ['tv', 'phone'].find((dv) => D[dv].screen === 'call' && !callEl(dv).classList.contains('missed'));
  function startCall(dev, c) {
    const p = dev === 'tv' ? 'tv' : 'ph'; const el = callEl(dev);
    ['call' + dev, 'callT' + dev, 'callEnd' + dev].forEach(clearTimer);
    state.callMissed = null;
    el.classList.remove('connected', 'missed', 'recording');
    $(p + 'CallPhoto').src = c.photo || ''; $(p + 'CallBg').src = c.photo || ''; $(p + 'CallName').textContent = c.dev;
    $(p + 'CallStatus').textContent = tx().ringing;
    el.dataset.contact = c.id;
    showLayer(dev, 'call');
    if (noAnswer(c)) { state.timers['call' + dev] = setTimeout(() => callMissed(dev, c), 7000); return; }
    state.timers['call' + dev] = setTimeout(() => {
      if (D[dev].screen !== 'call') return;
      el.classList.add('connected');
      const t0 = Date.now();
      const upd = () => { const sec = Math.floor((Date.now() - t0) / 1000); $(p + 'CallStatus').textContent = `${tx().connected} · ${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`; };
      upd(); state.timers['callT' + dev] = setInterval(upd, 1000);
      state.timers['callEnd' + dev] = setTimeout(() => { if (D[dev].screen === 'call') { endCall(dev, false); toast(dev, L().callEnd); } }, 30000);
    }, 3500);
  }
  function endCall(dev, byElder) {
    const el = callEl(dev); const id = el.dataset.contact;
    ['call' + dev, 'callEnd' + dev].forEach(clearTimer); clearInterval(state.timers['callT' + dev]);
    el.classList.remove('connected', 'missed', 'recording');
    Store.addLog({ action: 'call_end', target: id, by: 'elder' });
    showLayer(dev, 'home');
  }
  async function callMissed(dev, c) {
    if (D[dev].screen !== 'call') return;
    const p = dev === 'tv' ? 'tv' : 'ph';
    callEl(dev).classList.add('missed');
    $(p + 'CallStatus').textContent = ''; $(p + 'CallMissed').textContent = tx().missedTitle(c.dev);
    Store.addLog({ action: 'call_missed', target: c.id, by: 'elder' });
    state.callMissed = { dev, c };
    clearTimer('silence'); clearTimer('preview');
    state.device = dev; state.mode = 'choice'; heard(''); setNaatu('listening'); duck(true);
    await speak(tx().noAnswer(c.dev)); setNaatu('listening'); restartSilence();
    state.timers['callEnd' + dev] = setTimeout(() => {
      if (callEl(dev).classList.contains('missed') && !callEl(dev).classList.contains('recording')) { callEl(dev).classList.remove('missed'); state.callMissed = null; showLayer(dev, 'home'); }
    }, 30000);
  }
  async function pickMissed(i) {
    const m = state.callMissed; if (!m) return;
    clearTimer('silence'); clearTimer('callEnd' + m.dev);
    if (i === 0) { state.callMissed = null; return preview({ action: 'video_call', item: m.c, lang: state.lang, confidence: 1, heard: '' }, true); }
    callEl(m.dev).classList.add('recording');
    state.mode = 'busy'; setNaatu('doing');
    await speak(tx().recordAsk(m.c.dev));
    state.mode = 'record'; setNaatu('listening'); restartSilence();
  }
  function stopRecording() {
    const m = state.callMissed; state.callMissed = null;
    if (m) { callEl(m.dev).classList.remove('recording', 'missed'); showLayer(m.dev, 'home'); }
    return m;
  }
  async function finishRecording(r) {
    clearTimer('silence');
    const m = stopRecording(); if (!m) return goIdle();
    if (['cancel', 'end'].includes(r.action)) { setNaatu('done'); await speak(L().cancel); return goIdle(); }
    Store.addLog({ action: 'voice_msg', target: m.c.id, by: 'elder', heard: r.heard || '' });
    state.mode = 'busy'; setNaatu('done'); await speak(tx().msgSent(m.c.dev)); followup();
  }
  document.querySelectorAll('.call-ui .cm-btn').forEach((b) => b.addEventListener('click', () => pickMissed(+b.dataset.pick)));
  document.querySelectorAll('.call-ui .cb.end').forEach((b) => b.addEventListener('click', () => {
    const dev = b.closest('#tvCall') ? 'tv' : 'phone'; endCall(dev, true); toast(dev, L().callEnd);
  }));

  // ---------------- medicine reminders (Headspace / Flo pattern) ----------------
  const fmtHour = (sTime) => { const [hh, mm] = sTime.split(':').map(Number); const h12 = ((hh + 11) % 12) + 1; return mm ? `${h12}:${String(mm).padStart(2, '0')}` : `${h12}`; };
  const remLabel = (rm) => (state.lang === 'mr' ? rm.textMr || rm.text : rm.text);
  function medCard(dev) { return (dev === 'tv' ? $('tvScreen') : $('phoneScreen')).querySelector('.med-card'); }
  async function remind(rm) {
    if (!rm || ['busy', 'preview', 'record'].includes(state.mode) || state.speaking) { state.timers.remRetry = setTimeout(() => remind(rm), 15000); return; }
    clearTimer('silence'); clearTimer('preview');
    state.device = defaultDevice(); state.rem = rm;
    ['tv', 'phone'].forEach((dv) => medCard(dv).classList.remove('show'));
    const card = medCard(state.device);
    card.querySelector('.med-time').textContent = tx().medTime(fmtHour(rm.time));
    card.querySelector('.med-text').textContent = remLabel(rm);
    card.classList.add('show');
    state.mode = 'busy'; heard(''); setNaatu('doing'); duck(true);
    await speak(tx().remind(elder(), remLabel(rm), fmtHour(rm.time)));
    state.mode = 'reminder'; setNaatu('listening'); restartSilence();
  }
  async function medAnswer(taken) {
    const rm = state.rem; if (!rm) return;
    state.rem = null; clearTimer('silence');
    ['tv', 'phone'].forEach((dv) => medCard(dv).classList.remove('show'));
    if (state.mode === 'idle') { state.device = defaultDevice(); setNaatu('done'); }
    Store.addLog({ action: taken ? 'med_taken' : 'med_later', by: 'elder', label: rm.text });
    state.mode = 'busy'; setNaatu('done');
    await speak(taken ? tx().medTaken : tx().medLater);
    if (!taken) state.timers.snooze = setTimeout(() => remind(rm), 10 * 60 * 1000);
    followup();
  }
  async function answerReminder(r) {
    const raw = (r.heard || '').toLowerCase();
    if (r.action === 'yes' || /ho gay|hogay|le li|leli|kha li|khali|zhala|jhala|ghetl|done|हो गया|हो गई|ले ली|खा ली|झाल|घेतल/.test(raw)) return medAnswer(true);
    if (r.action === 'no' || /baad|bad me|later|thodi der|nantar|बाद|थोड़ी देर|नंतर/.test(raw)) return medAnswer(false);
    if (['cancel', 'end'].includes(r.action)) return medAnswer(false);
    setNaatu('listening'); await speak(tx().remind(elder(), remLabel(state.rem), fmtHour(state.rem.time))); setNaatu('listening'); restartSilence();
  }
  document.querySelectorAll('.med-card .med-btn').forEach((b) => b.addEventListener('click', () => medAnswer(b.classList.contains('done'))));
  const firedToday = new Set();
  function checkReminders(now) {
    const key = now.toDateString() + ' ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    (settings.reminders || []).forEach((rm) => {
      const k = now.toDateString() + ' ' + rm.time;
      if (k === key && !firedToday.has(k) && $('start').hidden) { firedToday.add(k); remind(rm); }
    });
  }
  function nextReminder() {
    const now = new Date(); const mins = now.getHours() * 60 + now.getMinutes();
    const toMin = (x) => { const [hh, mm] = x.split(':').map(Number); return hh * 60 + mm; };
    const list = (settings.reminders || []).slice().sort((a, b) => toMin(a.time) - toMin(b.time));
    return list.slice().reverse().find((rm) => toMin(rm.time) <= mins) || list[0];
  }

  function showPhotos(dev) {
    if (dev === 'phone') { $('phAppName').textContent = '🖼️ Photos'; showLayer('phone', 'app'); return; }
    const g = $('tvPhotoGrid'); g.innerHTML = '';
    settings.photos.slice(0, 6).forEach((p) => { const f = document.createElement('figure'); f.innerHTML = `<img src="${p.src}" alt=""><figcaption>${p.label}</figcaption>`; g.appendChild(f); });
    showLayer('tv', 'photos');
  }
  function raiseHelp() {
    try { localStorage.setItem('naatu_alert', JSON.stringify({ t: new Date().toISOString(), who: settings.elderName })); } catch (e) {}
    startHelpCountdown(state.device);   // the countdown card replaces the old toast
  }
  // Help escalation (Apple Help Message / Alexa Emergency Assist): if nobody answers, call the next person
  const HELP_SECONDS = 30;   // shortened for the demo; a real setting would be about 2 minutes
  const helpCard = (dev) => (dev === 'tv' ? $('tvScreen') : $('phoneScreen')).querySelector('.help-card');
  function startHelpCountdown(dev) {
    stopHelp(); try { localStorage.removeItem('naatu_ack'); } catch (e) {}
    const card = helpCard(dev); const f = familyDev();
    card.classList.remove('ack'); card.classList.add('show');
    card.querySelector('.help-title').textContent = tx().helpTitle;
    card.querySelector('.help-sub').textContent = tx().helpSub(f);
    state.help = { dev, t0: Date.now() };
    const prog = card.querySelector('.prog'); const C = 2 * Math.PI * 52; prog.style.strokeDasharray = C;
    const upd = () => {
      const left = Math.max(0, HELP_SECONDS - Math.floor((Date.now() - state.help.t0) / 1000));
      card.querySelector('.help-sec').textContent = left; prog.style.strokeDashoffset = C * (1 - left / HELP_SECONDS);
      if (left <= 0) escalateHelp();
    };
    upd(); state.timers.help = setInterval(upd, 500);
  }
  function stopHelp() { clearInterval(state.timers.help); state.help = null; }
  async function escalateHelp() {
    const h = state.help; if (!h) return; stopHelp();
    helpCard(h.dev).classList.remove('show');
    const first = settings.contacts.find((c) => c.name === settings.familyNotifyName) || settings.contacts[0];
    const next = settings.contacts.find((c) => c.id !== first.id && !noAnswer(c)) || first;
    Store.addLog({ action: 'help_escalated', target: next.id, by: 'elder' });
    clearTimer('silence'); state.device = h.dev; state.mode = 'busy'; setNaatu('doing');
    await speak(tx().helpEsc(first.dev, next.dev));
    startCall(h.dev, next); goIdle();
  }
  async function helpAcknowledged(who) {
    const h = state.help; if (!h) return; stopHelp();
    const card = helpCard(h.dev); const c = settings.contacts.find((x) => x.name === who); const n = c ? c.dev : who;
    card.classList.add('ack'); card.querySelector('.help-title').textContent = tx().helpAckTitle(n); card.querySelector('.help-sub').textContent = '';
    clearTimer('silence'); state.device = h.dev; state.mode = 'busy'; setNaatu('done');
    await speak(tx().helpAck(n));
    setTimeout(() => card.classList.remove('show', 'ack'), 4000); followup();
  }

  // family page actions arrive via browser storage; each is announced aloud at home
  window.addEventListener('storage', async (e) => {
    if (e.key === STORE_KEY) { settings = Store.load(); applySupport(); return; }
    if (e.key === 'naatu_ack' && e.newValue) { try { helpAcknowledged(JSON.parse(e.newValue).who); } catch (err) {} return; }
    if (e.key !== 'naatu_remote' || !e.newValue) return;
    let msg; try { msg = JSON.parse(e.newValue); } catch (err) { return; }
    markActive();
    if (msg.action === 'photo') return receivePhoto(msg);
    if (msg.action === 'check_in') return checkIn(msg);
    const t = L();
    if (msg.action === 'lights_off') { state.home.hall = false; flash('iotHallLight'); }
    if (msg.action === 'lights_on') { state.home.hall = true; flash('iotHallLight'); }
    if (msg.action === 'lock_door') { state.home.locked = true; flash('iotDoor'); }
    if (msg.action === 'routine_morning') {
      state.home.hall = true; flash('iotHallLight'); state.tvOn = true;
      const aarti = settings.songs.find((x) => x.id === 'aarti'); if (aarti) playMedia('tv', aarti, 'song');
    }
    if (msg.action === 'routine_night') {
      Object.assign(state.home, { hall: false, bedroom: false, fan: false, locked: true });
      ['iotHallLight', 'iotBedLight', 'iotFan', 'iotDoor'].forEach(flash);
    }
    renderHome();
    const wc = settings.contacts.find((x) => x.name === msg.who);
    const prev = state.device; state.device = defaultDevice();
    D[state.device].overlay.classList.add('show');
    await speak(t.remote(wc ? wc.dev : msg.who, t.remoteWhat[msg.action] || msg.action));
    setTimeout(() => { if (state.mode === 'idle') hideNaatu(); state.device = prev; }, 2500);
  });

  // ---------------- family sends a photo (Alexa "send photos to Echo") ----------------
  async function receivePhoto(msg) {
    const c = settings.contacts.find((x) => x.name === msg.who) || settings.contacts[0];
    state.tvOn = true; renderHome(); setAmbient(false);
    $('tvGiftImg').src = msg.src; $('tvGiftFrom').textContent = `📷 ${tx().photoFrom(c.dev)}`;
    $('tvGiftNote').textContent = msg.note ? `“${msg.note}”` : ''; $('tvGiftNote').hidden = !msg.note;
    showLayer('tv', 'gift');
    Store.addLog({ action: 'photo_seen', target: c.id, by: 'elder' });
    clearTimer('silence'); clearTimer('preview'); state.device = 'tv'; state.mode = 'busy'; heard(''); setNaatu('done');
    await speak(tx().photoAsk(c.dev));
    state.pending = { action: 'video_call', item: c, lang: state.lang, confidence: 1, heard: '' };
    state.mode = 'confirm'; setNaatu('listening'); restartSilence();
  }

  // ---------------- family asks Naatu to check in (Alexa Together-style) ----------------
  async function checkIn(msg) {
    const c = settings.contacts.find((x) => x.name === msg.who); const f = c ? c.dev : msg.who;
    clearTimer('silence'); clearTimer('preview'); state.device = defaultDevice(); setAmbient(false);
    state.mode = 'busy'; heard(''); setNaatu('doing'); duck(true);
    state.checkFrom = f;
    await speak(tx().checkIn(f, elder()));
    state.mode = 'checkin'; setNaatu('listening'); restartSilence();
  }
  async function answerCheckIn(r) {
    const raw = (r.heard || '').toLowerCase(); const f = state.checkFrom;
    if (r.action === 'help' || /nahi|नहीं|नाही|madad|मदद|मदत/.test(raw)) { state.mode = 'listening'; return preview(Object.assign({}, r, { action: 'help', confidence: 1 }), true); }
    Store.addLog({ action: 'checkin_ok', by: 'elder', heard: r.heard || '' });
    state.mode = 'busy'; setNaatu('done'); await speak(tx().checkOk(f)); followup();
  }

  // ---------------- far view on the TV (Nest ultrasound sensing / Echo proximity) ----------------
  state.lastActive = Date.now();
  function markActive() { state.lastActive = Date.now(); if ($('tvScreen').classList.contains('ambient')) setAmbient(false); }
  function upcomingReminder() {
    const now = new Date(); const mins = now.getHours() * 60 + now.getMinutes();
    const toMin = (x) => { const [hh, mm] = x.split(':').map(Number); return hh * 60 + mm; };
    return (settings.reminders || []).slice().sort((a, b) => toMin(a.time) - toMin(b.time)).find((rm) => toMin(rm.time) > mins);
  }
  function fillAmbient() {
    const now = new Date();
    $('tvAmbient').querySelector('.amb-time').textContent = now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s?(am|pm)/i, '');
    $('tvAmbient').querySelector('.amb-date').textContent = now.toLocaleDateString(state.lang === 'mr' ? 'mr-IN' : 'hi-IN', { weekday: 'long', day: 'numeric', month: 'long' });
    const rm = upcomingReminder();
    $('tvAmbient').querySelector('.amb-card').textContent = rm ? tx().nextMed(remLabel(rm), fmtHour(rm.time)) : tx().noMed;
  }
  function setAmbient(on) { if (on) fillAmbient(); $('tvScreen').classList.toggle('ambient', !!on); }
  setInterval(() => {
    if (state.mode === 'idle' && state.tvOn && D.tv.screen === 'home' && !state.speaking && Date.now() - state.lastActive > 60000) setAmbient(true);
    if ($('tvScreen').classList.contains('ambient')) fillAmbient();
  }, 5000);

  // ---------------- clocks ----------------
  function tick() {
    const now = new Date();
    const tm = now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
    $('tvClock').textContent = tm; $('phClock').textContent = tm.replace(/\s?(am|pm)/i, '');
    $('phBigClock').textContent = tm.replace(/\s?(am|pm)/i, '');
    checkReminders(now);
    $('phDate').textContent = now.toLocaleDateString(settings.language.startsWith('mr') ? 'mr-IN' : 'hi-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  // ---------------- controls ----------------
  const press = (dev) => { if (state.speaking) return; if (state.mode === 'idle' || state.mode === 'followup') wake(dev); };
  $('remoteMic').addEventListener('click', () => press('tv'));
  $('phoneMic').addEventListener('click', () => press('phone'));
  $('phoneMicBtn').addEventListener('click', () => press('phone'));
  document.addEventListener('keydown', (e) => {
    if (document.activeElement && ['INPUT', 'SELECT'].includes(document.activeElement.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); if ($('start').hidden) press('tv'); }
    if (e.key === 'p' || e.key === 'P') { if ($('start').hidden) press('phone'); }
    if (e.key === 'd' || e.key === 'D') { const p = $('devPanel'); p.hidden = !p.hidden; if (!p.hidden) $('devInput').focus(); }
  });

  const samples = ['Naatu', 'Naatu, Ramayan laga do', 'नातू, कल वाला लता जी का गाना लगाओ', 'Naatu, Lata ji ka gaana lagao', '2',
    'Naatu, YouTube kholo', 'Naatu, phone pe WhatsApp kholo', 'Naatu, Advait ko video call karo', 'Naatu, bedroom ki light jalao',
    'Naatu, pankha band karo', 'Naatu, AC chalu karo', 'Naatu, torch jalao', 'Naatu, darwaza kholo', 'haan', 'Naatu, dawai ka time ho gaya?',
    'Naatu, so raha hoon', 'Naatu, good morning', 'Naatu, sab band karo', 'Naatu, saari lights jalao', 'Naatu, TV band karo', 'Naatu, Riya ko video call karo', 'फिर से', 'sandesh bhejo', 'Riya, khana kha liya, shaam ko phone karna', 'ho gaya', 'baad mein', 'Naatu, TV chalu karo', 'नातू, कालचं गाणं लाव', 'Naatu madad', 'ruko', 'bas'];
  const box = document.querySelector('.dev-samples');
  [['⏰ Medicine reminder (demo)', () => remind(nextReminder())],
   ['🧍 Step away from TV (far view)', () => setAmbient(true)],
   ['🚶 Walk closer', () => markActive()]].forEach(([label, fn]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.className = 'demo'; b.addEventListener('click', fn); box.appendChild(b);
  });
  samples.forEach((s) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s; b.addEventListener('click', () => onHeard(s)); box.appendChild(b); });
  $('devForm').addEventListener('submit', (e) => { e.preventDefault(); const v = $('devInput').value.trim(); if (!v) return; $('devInput').value = ''; onHeard(v); });
  $('langSel').value = settings.language;
  $('langSel').addEventListener('change', (e) => {
    settings.language = e.target.value; Store.save(settings);
    state.lang = settings.language.startsWith('mr') ? 'mr' : 'hi'; startRec(); tick();
  });

  // CC button (Pi pattern): captions on/off, remembered for this browser
  try { if (localStorage.getItem('naatu_cc') === 'off') document.body.classList.add('cc-off'); } catch (e) {}
  document.querySelectorAll('.cc-btn').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation(); const off = document.body.classList.toggle('cc-off');
    try { localStorage.setItem('naatu_cc', off ? 'off' : 'on'); } catch (err) {}
  }));
  applySupport();

  // ---------------- start ----------------
  if (!SR) $('supportWarn').hidden = false;
  tick(); renderHome();
  $('startBtn').addEventListener('click', async () => {
    $('start').hidden = true;
    setInterval(tick, 10000);
    if (!SR) $('devPanel').hidden = false;
    startRec();
    state.device = 'tv';
    setNaatu('done');
    await speak(L().welcome(elder()));
    hideNaatu();
  });
})();
