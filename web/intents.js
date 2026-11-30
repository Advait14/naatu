/* Naatu intent engine.
   Turns what the grandparent said (Hindi, Marathi, English, mixed, Devanagari or Roman script)
   into ONE action from a fixed list. Works fully offline, with no API key.
   Returns a confidence score so the app can ask a short question instead of guessing. */

const Intents = (() => {
  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  // ---------- text helpers ----------
  function normalize(s) {
    return (s || '')
      .toLowerCase()
      .normalize('NFC')
      .replace(/़/g, '')            // nukta: ज़ -> ज
      .replace(/ँ/g, 'ं')      // chandrabindu -> anusvara
      .replace(/[.,!?।॥"'“”‘’()\-:;]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  const N = (arr) => arr.map(normalize);

  function has(text, list) {
    const padded = ` ${text} `;
    return list.some((kw) => {
      if (!kw) return false;
      if (kw.length <= 3) return padded.includes(` ${kw} `);
      return text.includes(kw);
    });
  }
  function tokens(t) { return t.split(' ').filter(Boolean); }

  function lev(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
    if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n];
  }
  const sim = (a, b) => 1 - lev(a, b) / Math.max(a.length, b.length);

  // ---------- vocabulary (normalized) ----------
  const V = {
    wake: /^(arre |are |अरे |ए |oye )?(naatu|natu|nattu|naatoo|natoo|naathu|नातू|नातु|नाटू|नाथू|नट्टू|नत्तू|नाटु)( |$)/,
    play: N(['lagao', 'laga do', 'lagado', 'lga do', 'chalao', 'chala do', 'chalu karo', 'chalu kar', 'play', 'sunao', 'suna do', 'dikhao', 'dikha do', 'laav', 'lava', 'laava', 'bajao', 'baja do', 'लगाओ', 'लगा दो', 'लगादो', 'लगा', 'चलाओ', 'चला दो', 'चालू करो', 'चालू कर', 'सुनाओ', 'सुना दो', 'दिखाओ', 'दिखा दो', 'लाव', 'लावा', 'ऐकव', 'दाखव', 'बजाओ', 'बजा दो']),
    song: N(['gaana', 'gana', 'gaane', 'song', 'geet', 'bhajan', 'gaan', 'gaani', 'गाना', 'गाने', 'गीत', 'भजन', 'गाणं', 'गाणे', 'गाण']),
    showWord: N(['serial', 'show', 'episode', 'सीरियल', 'शो', 'मालिका']),
    off: N(['band', 'bandh', 'bujhao', 'bujha do', 'off', 'बंद', 'बुझाओ', 'बुझा दो', 'घालव']),
    on: N(['jalao', 'jala do', 'on', 'chalu', 'laga do', 'lagao', 'चालू', 'जलाओ', 'जला दो', 'लगाओ', 'लाव', 'ऑन']),
    light: N(['light', 'lights', 'batti', 'bulb', 'diva', 'लाइट', 'लाईट', 'बत्ती', 'बल्ब', 'दिवा', 'लाइट्स']),
    door: N(['darwaza', 'darwaja', 'darvaja', 'darvaza', 'door', 'gate', 'दरवाजा', 'दरवाज़ा', 'दरवाजे', 'दार', 'गेट']),
    lock: N(['lock', 'band', 'bandh', 'लॉक', 'बंद', 'कुलूप', 'kulup']),
    unlock: N(['kholo', 'khol do', 'unlock', 'ughad', 'ughda', 'खोलो', 'खोल दो', 'उघड', 'उघडा', 'अनलॉक']),
    volUp: N(['zor se', 'jor se', 'zyada awaz', 'awaaz badhao', 'awaz badhao', 'volume up', 'tez karo', 'aur zor', 'louder', 'मोठ्याने', 'जोर से', 'ज़ोर से', 'आवाज बढ़ाओ', 'आवाज़ बढ़ाओ', 'आवाज बढाओ', 'तेज करो', 'आवाज वाढव', 'वाढव', 'वॉल्यूम बढ़ाओ']),
    volDown: N(['dheere', 'dhire', 'dheeme', 'dhime', 'awaaz kam', 'awaz kam', 'volume down', 'kam karo', 'धीरे', 'धीमे', 'आवाज कम', 'आवाज़ कम', 'हळू', 'आवाज कमी', 'कमी कर', 'kami kar', 'halu']),
    photo: N(['photo', 'photos', 'foto', 'tasveer', 'tasvir', 'फोटो', 'फ़ोटो', 'तस्वीर', 'तस्वीरें', 'फोटोज']),
    call: N(['call', 'phone', 'fon', 'video call', 'baat karni', 'baat karao', 'baat kara do', 'baat karwa', 'फोन', 'कॉल', 'वीडियो कॉल', 'बात करनी', 'बात कराओ', 'बात करा दो', 'बात करवा', 'बोलायचं', 'बोलायचे', 'बोलणं']),
    morningCaller: N(['subah jisne', 'subah jis ne', 'subah wala', 'subah wale', 'jisne phone kiya', 'jisne call kiya', 'सुबह जिसने', 'सुबह जिस ने', 'सुबह वाला', 'सुबह वाले', 'जिसने फोन किया', 'जिसने कॉल किया', 'सकाळी ज्यांनी', 'सकाळी ज्याने', 'ज्याने फोन केला', 'सकाळी फोन']),
    yesterday: N(['kal wala', 'kal vala', 'kal wali', 'kal wale', 'kal ka', 'kalwala', 'kal jo', 'कल वाला', 'कल वाली', 'कल वाले', 'कल का', 'कल जो', 'कालचं', 'कालचे', 'कालचा', 'काल लावलेलं', 'kalcha', 'kaalcha']),
    help: N(['madad', 'help', 'bachao', 'madat', 'emergency', 'मदद', 'बचाओ', 'मदत', 'हेल्प']),
    med: N(['dawai', 'dawa', 'davai', 'davaa', 'goli', 'medicine', 'aushadh', 'tablet', 'दवाई', 'दवा', 'गोली', 'औषध', 'गोळी', 'टैबलेट']),
    time: N(['kitne baje', 'kitna baja', 'time kya', 'kiti vajle', 'किती वाजले', 'कितने बजे', 'कितना बजा', 'टाइम क्या', 'समय क्या', 'क्या समय']),
    date: N(['kaunsa din', 'konsa din', 'kaun sa din', 'aaj kya din', 'tarikh', 'kaunsa vaar', 'konta vaar', 'कौनसा दिन', 'कौन सा दिन', 'कोनसा दिन', 'कोनसा वार', 'तारीख', 'कोणता वार', 'कोणता दिवस', 'दिनांक', 'आज क्या है', 'कौनसी तारीख']),
    greet: N(['kaise ho', 'kaisa hai', 'kasa aahes', 'kasa ahes', 'namaste', 'namaskar', 'कैसे हो', 'कैसा है', 'कसा आहेस', 'नमस्ते', 'नमस्कार', 'राम राम', 'ram ram']),
    // routines spoken by the elder (Alexa 'When anyone says…'), and 'sab' for many devices at once (Google Ask Home)
    night: N(['so raha', 'so rahi', 'sone ja', 'sone jaa', 'good night', 'goodnight', 'shubh ratri', 'shubhratri', 'सो रहा', 'सो रही', 'सोने जा', 'गुड नाइट', 'शुभ रात्रि', 'शुभ रात्री', 'झोपतो', 'झोपते', 'झोपायला', 'jhopto', 'zopto', 'zhopto']),
    morning: N(['good morning', 'suprabhat', 'uth gaya', 'uth gayi', 'uth gaye', 'सुप्रभात', 'गुड मॉर्निंग', 'उठ गया', 'उठ गई', 'उठ गए', 'उठलो', 'uthlo']),
    all: N(['sab', 'saari', 'sari', 'saare', 'sare', 'sagla', 'sagle', 'sagli', 'सब', 'सारी', 'सारे', 'सगळे', 'सगळं', 'सगळी', 'सगळा', 'everything']),
    yes: N(['haan', 'han', 'ha', 'haa', 'ho', 'ji', 'ji haan', 'yes', 'हाँ', 'हां', 'हा', 'हो', 'जी', 'जी हां', 'हाँ जी', 'karo', 'करो', 'kar do', 'कर दो', 'लगा दो', 'laga do', 'चालेल']),
    no: N(['nahi', 'nahin', 'na', 'naa', 'no', 'mat', 'nako', 'नहीं', 'नही', 'ना', 'मत', 'नको', 'नाही']),
    cancel: N(['ruko', 'ruk jao', 'rukho', 'ruk', 'stop', 'thamb', 'thamba', 'rehne do', 'रुको', 'रुक जाओ', 'रुक', 'थांब', 'थांबा', 'स्टॉप', 'रहने दो']),
    end: N(['bas', 'theek hai', 'thik hai', 'ja ab', 'jao ab', 'bas ho gaya', 'dhanyavad', 'thank you', 'बस', 'ठीक है', 'जा अब', 'जाओ अब', 'धन्यवाद', 'पुरे', 'ठीक आहे', 'बरं']),
    next: N(['doosra', 'dusra', 'agla', 'next', 'aur koi', 'aur ek', 'दूसरा', 'दुसरा', 'अगला', 'दुसरं', 'दुसरे', 'और कोई', 'और एक']),
    tvWord: N(['tv', 'टीवी', 'टी वी', 'television', 'टीव्ही', 'टेलीविजन']),
    phoneWord: N(['phone pe', 'phone par', 'phone me', 'mobile', 'फोन पे', 'फोन पर', 'फोन में', 'मोबाइल', 'मोबाईल', 'फोनवर', 'phone var']),
    fan: N(['pankha', 'pankhaa', 'pankhe', 'fan', 'पंखा', 'पंखे', 'पंख']),
    ac: N(['ac', 'a c', 'एसी', 'ए सी', 'एसीला', 'air conditioner']),
    torch: N(['torch', 'tourch', 'flashlight', 'टॉर्च', 'टार्च', 'बैटरी']),
    open: N(['kholo', 'khol do', 'open', 'chalu karo', 'chalao', 'ughad', 'ughda', 'खोलो', 'खोल दो', 'खोल', 'ओपन', 'उघड', 'उघडा', 'चालू करो', 'चलाओ', 'लगाओ', 'लगा दो', 'लाव']),
    bedroom: N(['bedroom', 'kamre', 'kamra', 'kamre ki', 'बेडरूम', 'कमरे', 'कमरा', 'खोली', 'खोलीतला', 'शयनकक्ष']),
    hall: N(['hall', 'baithak', 'living', 'drawing room', 'हॉल', 'बैठक', 'हॉलमधला', 'लिविंग']),
    marathi: N(['लाव', 'लावा', 'आहे', 'काय', 'कसा', 'दाखव', 'सांग', 'उघड', 'थांब', 'पाहिजे', 'वाजले', 'गोळी', 'कालचं', 'कालचा', 'बोलायचं', 'घालव', 'वाढव', 'कमी कर', 'ऐकव', 'नको', 'नाही', 'laav', 'aahe', 'kay', 'kasa', 'dakhav', 'sang', 'ughad', 'thamb', 'pahije', 'vajle', 'kalcha', 'nako'])
  };
  const APPS = [
    { id: 'youtube', name: 'YouTube', dev: 'यूट्यूब', device: 'tv', aliases: N(['youtube', 'you tube', 'utube', 'यूट्यूब', 'यू ट्यूब', 'युट्युब']) },
    { id: 'netflix', name: 'Netflix', dev: 'नेटफ्लिक्स', device: 'tv', aliases: N(['netflix', 'net flix', 'नेटफ्लिक्स']) },
    { id: 'prime', name: 'Prime Video', dev: 'प्राइम वीडियो', device: 'tv', aliases: N(['prime video', 'amazon prime', 'prime', 'प्राइम', 'प्राइम वीडियो']) },
    { id: 'hotstar', name: 'JioHotstar', dev: 'हॉटस्टार', device: 'tv', aliases: N(['hotstar', 'jiohotstar', 'jio hotstar', 'हॉटस्टार', 'जियो हॉटस्टार']) },
    { id: 'whatsapp', name: 'WhatsApp', dev: 'व्हाट्सऐप', device: 'phone', aliases: N(['whatsapp', 'whats app', 'watsapp', 'व्हाट्सएप', 'व्हाट्सऐप', 'वॉट्सऐप', 'व्हॉट्सॲप']) },
    { id: 'camera', name: 'Camera', dev: 'कैमरा', device: 'phone', aliases: N(['camera', 'कैमरा', 'कॅमेरा', 'कॅमेरा']) },
    { id: 'gallery', name: 'Photos', dev: 'फ़ोटो', device: 'phone', aliases: N(['gallery', 'गैलरी', 'गॅलरी']) },
    { id: 'calculator', name: 'Calculator', dev: 'कैलकुलेटर', device: 'phone', aliases: N(['calculator', 'कैलकुलेटर', 'कॅल्क्युलेटर', 'hisab', 'हिसाब']) }
  ];
  const NUMBERS = [
    N(['1', 'ek', 'pehla', 'pahla', 'pahila', 'pehle', 'एक', 'पहला', 'पहिला', 'पहिले', 'पहले', 'one', 'first']),
    N(['2', 'do', 'doosra', 'dusra', 'don', 'दो', 'दूसरा', 'दुसरा', 'दोन', 'two', 'second']),
    N(['3', 'teen', 'tisra', 'तीन', 'तीसरा', 'तिसरा', 'three', 'third']),
    N(['4', 'char', 'chaar', 'chautha', 'चार', 'चौथा', 'four', 'fourth'])
  ];

  // ---------- matching favourites, contacts ----------
  function matchItems(text, items) {
    const tks = tokens(text);
    const scored = items.map((item) => {
      let best = 0;
      const aliases = [item.title, item.dev, item.name, ...(item.aliases || [])].filter(Boolean).map(normalize);
      for (const a of aliases) {
        if (!a) continue;
        if (has(text, [a])) { best = Math.max(best, 0.97); continue; }
        // fuzzy: every alias token should be close to some spoken token (accents, ASR spelling)
        const ats = tokens(a);
        let total = 0;
        for (const at of ats) {
          let b = 0;
          for (const t of tks) b = Math.max(b, sim(at, t));
          total += b;
        }
        const avg = total / ats.length;
        if (avg >= 0.72) best = Math.max(best, avg * 0.85);
      }
      return { item, score: best };
    });
    return scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score);
  }

  function lastPlayed(log, action, opts = {}) {
    const now = opts.now || new Date();
    const list = log.filter((e) => e.action === action).slice().reverse();
    if (opts.yesterday) {
      const y = new Date(now); y.setDate(now.getDate() - 1);
      const hit = list.find((e) => sameDay(new Date(e.t), y));
      if (hit) return hit;
    }
    return list[0];
  }

  function recencyRank(log, id) {
    for (let i = log.length - 1; i >= 0; i--) if (log[i].target === id) return i;
    return -1;
  }

  function detectLang(raw, fallback) {
    const t = normalize(raw);
    if (has(t, V.marathi)) return 'mr';
    return fallback && fallback.startsWith('mr') ? 'mr' : 'hi';
  }

  function chooseNumber(text) {
    for (let i = 0; i < NUMBERS.length; i++) if (has(text, NUMBERS[i])) return i;
    return -1;
  }

  // ---------- main parser ----------
  function parse(raw, ctx) {
    const { settings, log, mode } = ctx;
    const now = ctx.now || new Date();
    let text = normalize(raw);
    const lang = detectLang(raw, settings.language);
    const device = has(text, V.phoneWord) ? 'phone' : (has(text, V.tvWord) ? 'tv' : null);
    const room = has(text, V.bedroom) ? 'bedroom' : (has(text, V.hall) ? 'hall' : null);
    const out = (o) => Object.assign({ heard: raw, lang, woke: false, confidence: 0.95, device, room }, o);

    let woke = false;
    const w = text.match(V.wake);
    if (w) { woke = true; text = text.slice(w[0].length).trim(); }
    if (!text) return out({ action: 'wake', woke: true });

    const short = tokens(text).length <= 4;

    // replies to an open question come first
    if (mode === 'confirm') {
      if (has(text, V.no) || has(text, V.cancel)) return out({ action: 'no', woke });
      if (has(text, V.yes)) return out({ action: 'yes', woke });
    }
    if (mode === 'choice') {
      const n = chooseNumber(text);
      if (n >= 0 && short) return out({ action: 'choose', index: n, woke });
    }
    if (short && has(text, V.cancel)) return out({ action: 'cancel', woke });
    if (short && has(text, V.end) && !has(text, V.play)) return out({ action: 'end', woke });

    // safety and care
    if (has(text, V.help)) return out({ action: 'help', woke });
    if (has(text, V.med)) return out({ action: 'medicine', woke });
    if (has(text, V.time)) return out({ action: 'time', woke });
    if (has(text, V.date)) return out({ action: 'date', woke });

    // routines and many devices at once
    if (has(text, V.night)) return out({ action: 'routine_night', woke });
    if (has(text, V.morning)) return out({ action: 'routine_morning', woke });
    if (has(text, V.all) && has(text, V.off)) return out({ action: 'all_off', woke });
    if (has(text, V.all) && has(text, V.light) && has(text, V.on)) return out({ action: 'all_lights_on', woke });

    // home devices
    if (has(text, V.torch)) return out({ action: has(text, V.off) ? 'torch_off' : 'torch_on', woke, device: 'phone' });
    if (has(text, V.fan)) return out({ action: has(text, V.off) ? 'fan_off' : 'fan_on', woke });
    if (has(text, V.ac)) return out({ action: has(text, V.off) ? 'ac_off' : 'ac_on', woke });
    if (has(text, V.light)) {
      if (has(text, V.off)) return out({ action: 'lights_off', woke });
      return out({ action: 'lights_on', woke, confidence: has(text, V.on) ? 0.95 : 0.8 });
    }
    if (has(text, V.door)) {
      if (has(text, V.unlock)) return out({ action: 'unlock_door', woke });
      if (has(text, V.lock)) return out({ action: 'lock_door', woke });
      return out({ action: 'lock_door', woke, confidence: 0.6 });
    }
    if (has(text, V.volUp)) return out({ action: 'volume_up', woke });
    if (has(text, V.volDown)) return out({ action: 'volume_down', woke });
    if (has(text, V.photo)) return out({ action: 'show_photos', woke });

    // apps: "YouTube kholo", "phone pe WhatsApp kholo"
    const app = APPS.find((a) => has(text, a.aliases));
    if (app && (has(text, V.open) || short)) return out({ action: 'open_app', item: app, woke, device: device || app.device });

    // TV power, only when nothing else was asked for
    if (has(text, V.tvWord) && short && !has(text, V.song) && !matchItems(text, settings.shows).length) {
      if (has(text, V.off)) return out({ action: 'tv_off', woke, device: 'tv' });
      if (has(text, V.on) || has(text, V.open)) return out({ action: 'tv_on', woke, device: 'tv' });
    }

    // calls
    const contactHits = matchItems(text, settings.contacts);
    const wantsCall = has(text, V.call);
    if (has(text, V.morningCaller)) {
      const caller = lastPlayed(log, 'call_in');
      const c = caller && settings.contacts.find((x) => x.id === caller.target);
      if (c) return out({ action: 'video_call', item: c, woke, memory: 'morning' });
    }
    if (wantsCall) {
      if (contactHits[0] && contactHits[0].score >= 0.7) return out({ action: 'video_call', item: contactHits[0].item, woke, confidence: contactHits[0].score });
      const choices = (contactHits.length ? contactHits.map((h) => h.item) : settings.contacts).slice(0, 2);
      return out({ action: 'ask_clarification', kind: 'video_call', choices, woke, confidence: 0.4 });
    }

    // memory: "kal wala gaana"
    const yest = has(text, V.yesterday);
    const songWord = has(text, V.song);
    const showWord = has(text, V.showWord);
    if (yest && !showWord) {
      const hit = lastPlayed(log, 'play_song', { yesterday: true, now });
      const item = hit && settings.songs.find((s) => s.id === hit.target);
      if (item) return out({ action: 'play_song', item, woke, memory: 'yesterday' });
    }
    if (yest && showWord) {
      const hit = lastPlayed(log, 'play_show', { yesterday: true, now });
      const item = hit && settings.shows.find((s) => s.id === hit.target);
      if (item) return out({ action: 'play_show', item, woke, memory: 'yesterday' });
    }

    // "doosra wala" right after a song
    if (has(text, V.next) && ctx.lastAction && ctx.lastAction.action === 'play_song') {
      const songs = settings.songs;
      const idx = songs.findIndex((s) => s.id === ctx.lastAction.item.id);
      const sameSinger = songs.filter((s) => s.singer === ctx.lastAction.item.singer && s.id !== ctx.lastAction.item.id);
      const item = sameSinger[0] || songs[(idx + 1) % songs.length];
      return out({ action: 'play_song', item, woke });
    }

    // shows and songs by name
    const showHits = matchItems(text, settings.shows);
    const songHits = matchItems(text, settings.songs);
    const bestShow = showHits[0], bestSong = songHits[0];
    if (bestShow && (!bestSong || bestShow.score >= bestSong.score) && bestShow.score >= 0.7) {
      return out({ action: 'play_show', item: bestShow.item, woke, confidence: bestShow.score });
    }
    if (bestSong && bestSong.score >= 0.7) {
      const close = songHits[1] && songHits[1].score >= bestSong.score - 0.05 && bestSong.score < 0.95;
      if (!close) return out({ action: 'play_song', item: bestSong.item, woke, confidence: bestSong.score });
      return out({ action: 'ask_clarification', kind: 'play_song', choices: [bestSong.item, songHits[1].item], woke, confidence: 0.5 });
    }

    // singer only: "Lata ji ka gaana" -> which one?
    for (const [singer, names] of Object.entries(settings.singers || {})) {
      if (has(text, N(names))) {
        const theirs = settings.songs.filter((s) => s.singer === singer)
          .sort((a, b) => recencyRank(log, b.id) - recencyRank(log, a.id));
        if (theirs.length === 1) return out({ action: 'play_song', item: theirs[0], woke, confidence: 0.85 });
        if (theirs.length > 1) return out({ action: 'ask_clarification', kind: 'play_song', choices: theirs.slice(0, 2), woke, confidence: 0.5 });
      }
    }

    // weaker fuzzy hits still count, but as a question
    const weak = [...showHits.map((h) => ({ ...h, kind: 'play_show' })), ...songHits.map((h) => ({ ...h, kind: 'play_song' }))]
      .sort((a, b) => b.score - a.score);
    if (weak.length && weak[0].score >= 0.55) {
      const c = weak.slice(0, 2);
      return out({ action: 'ask_clarification', kind: 'mixed', choices: c.map((h) => Object.assign({ _kind: h.kind }, h.item)), woke, confidence: 0.5 });
    }

    if (has(text, V.greet)) return out({ action: 'greet', woke });

    // a grandchild is mentioned without asking for a call: offer the real person
    if (contactHits[0] && contactHits[0].score >= 0.8) return out({ action: 'offer_call', item: contactHits[0].item, woke });

    // asked to play something, but not what
    if (has(text, V.play) || songWord || showWord) {
      const pool = showWord ? settings.shows : settings.songs;
      const kind = showWord ? 'play_show' : 'play_song';
      const choices = pool.slice().sort((a, b) => recencyRank(log, b.id) - recencyRank(log, a.id)).slice(0, 2);
      return out({ action: 'ask_clarification', kind, choices, woke, confidence: 0.4 });
    }

    return out({ action: 'unknown', woke, confidence: 0 });
  }

  return { parse, normalize, detectLang, chooseNumber, matchItems, APPS };
})();

if (typeof module !== 'undefined') module.exports = Intents;
