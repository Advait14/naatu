/* Naatu: default family data and browser-storage helpers.
   Everything lives in localStorage so the prototype needs no backend or keys. */

const STORE_KEY = 'naatu_settings_v1';
const LOG_KEY = 'naatu_log_v1';

function svgPhoto(label, c1, c2, emoji) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300'>
    <defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>
      <stop offset='0' stop-color='${c1}'/><stop offset='1' stop-color='${c2}'/></linearGradient></defs>
    <rect width='400' height='300' fill='url(#g)'/>
    <text x='200' y='160' font-size='110' text-anchor='middle'>${emoji}</text>
    <text x='200' y='260' font-size='26' text-anchor='middle' fill='white' font-family='sans-serif'>${label}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function svgAvatar(initial, color) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'>
    <rect width='200' height='200' fill='${color}'/>
    <circle cx='100' cy='82' r='42' fill='rgba(255,255,255,.85)'/>
    <path d='M30 200 C40 140 160 140 170 200 Z' fill='rgba(255,255,255,.85)'/>
    <text x='100' y='98' font-size='44' font-family='sans-serif' font-weight='700' text-anchor='middle' fill='${color}'>${initial}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

const DEFAULT_SETTINGS = {
  elderName: 'Ajoba',          // how Naatu addresses the grandparent
  elderNameDev: 'अजोबा',
  language: 'hi-IN',           // speech recognition language: hi-IN or mr-IN
  familyNotifyName: 'Advait',
  checkInBy: '10:00',          // family is alerted if there is no activity by this time
  contacts: [
    { id: 'advait', name: 'Advait', dev: 'अद्वैत', relation: 'पोता', aliases: ['advait', 'adwait', 'advaith', 'अद्वैत', 'अद्वेत', 'अदवैत'], photo: svgAvatar('A', '#e2643a') },
    { id: 'mummy', name: 'Mummy', dev: 'मम्मी', relation: 'बेटी', aliases: ['mummy', 'mumy', 'मम्मी', 'aai', 'आई', 'beti', 'बेटी'], photo: svgAvatar('M', '#7a5cc4') },
    { id: 'riya', name: 'Riya', dev: 'रिया', relation: 'पोती', answers: false, aliases: ['riya', 'ria', 'रिया', 'रिया'], photo: svgAvatar('R', '#2f8f6a') }
  ],
  songs: [
    { id: 'lagjagale', title: 'Lag Ja Gale', dev: 'लग जा गले', singer: 'lata', aliases: ['lag ja gale', 'lag jaa gale', 'lagja gale', 'लग जा गले', 'लगजा गले'], youtube: '' },
    { id: 'ajeeb', title: 'Ajeeb Dastan Hai Yeh', dev: 'अजीब दास्तां है ये', singer: 'lata', aliases: ['ajeeb dastan', 'ajib dastan', 'ajeeb dasta', 'अजीब दास्तां', 'अजीब दास्ता', 'अजीब दास्तान'], youtube: '' },
    { id: 'aarti', title: 'Sukhkarta Dukhharta Aarti', dev: 'सुखकर्ता दुखहर्ता आरती', singer: 'aarti', aliases: ['aarti', 'arti', 'aarati', 'sukhkarta', 'आरती', 'सुखकर्ता', 'गणपती आरती', 'ganpati aarti'], youtube: '' },
    { id: 'abhang', title: 'Vitthal Abhang', dev: 'विठ्ठल अभंग', singer: 'bhajan', aliases: ['abhang', 'vitthal', 'अभंग', 'विठ्ठल', 'bhajan', 'भजन'], youtube: '' }
  ],
  singers: {
    lata: ['lata', 'लता', 'lata ji', 'लता जी', 'लताजी', 'lataji', 'lata mangeshkar', 'लता मंगेशकर']
  },
  shows: [
    { id: 'ramayan', title: 'Ramayan', dev: 'रामायण', aliases: ['ramayan', 'ramayana', 'ramayan serial', 'रामायण', 'रामायन'], youtube: '' },
    { id: 'news', title: 'Marathi News', dev: 'मराठी बातम्या', aliases: ['news', 'samachar', 'khabar', 'batmya', 'बातम्या', 'समाचार', 'खबर', 'न्यूज़', 'न्यूज'], youtube: '' },
    { id: 'cricket', title: 'Cricket Match', dev: 'क्रिकेट मैच', aliases: ['cricket', 'match', 'क्रिकेट', 'मैच', 'मॅच'], youtube: '' }
  ],
  reminders: [
    { time: '09:00', text: 'BP की दवाई', textMr: 'BP ची गोळी' },
    { time: '14:00', text: 'शुगर की दवाई', textMr: 'शुगरची गोळी' },
    { time: '21:00', text: 'रात की दवाई', textMr: 'रात्रीची गोळी' }
  ],
  photos: [
    { label: 'दिवाळी 2025', src: svgPhoto('दिवाळी 2025', '#e2643a', '#f2a33a', '🪔') },
    { label: 'गणपती', src: svgPhoto('गणपती', '#b8442c', '#f4c95d', '🌺') },
    { label: 'अद्वैत, IIT Hyderabad', src: svgPhoto('अद्वैत, IIT Hyderabad', '#2f5d8f', '#7fb3d9', '🎓') },
    { label: 'घर का आँगन', src: svgPhoto('घर का आँगन', '#2f8f6a', '#a7d38f', '🌳') },
    { label: 'रिया का जन्मदिन', src: svgPhoto('रिया का जन्मदिन', '#7a5cc4', '#e39ad6', '🎂') },
    { label: 'पंढरपूर यात्रा', src: svgPhoto('पंढरपूर यात्रा', '#8f5b2f', '#e0b27a', '🛕') }
  ]
};

const Store = {
  load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return Object.assign({}, DEFAULT_SETTINGS, JSON.parse(raw));
    } catch (e) { /* storage unavailable: use defaults */ }
    return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  },
  save(s) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e) {}
  },
  reset() {
    try { localStorage.removeItem(STORE_KEY); localStorage.removeItem(LOG_KEY); } catch (e) {}
  },
  log() {
    try {
      const raw = localStorage.getItem(LOG_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return seedLog();
  },
  saveLog(l) {
    try { localStorage.setItem(LOG_KEY, JSON.stringify(l.slice(-300))); } catch (e) {}
  },
  addLog(entry) {
    const l = Store.log();
    l.push(Object.assign({ t: new Date().toISOString() }, entry));
    Store.saveLog(l);
    return l;
  }
};

/* Demo history so memory works from the first run:
   yesterday evening Ajoba listened to "Lag Ja Gale", and this morning Advait called him. */
function seedLog() {
  const now = new Date();
  const y = new Date(now); y.setDate(now.getDate() - 1); y.setHours(20, 10, 0, 0);
  const y2 = new Date(now); y2.setDate(now.getDate() - 1); y2.setHours(19, 30, 0, 0);
  const m = new Date(now); m.setHours(8, 15, 0, 0);
  if (m > now) m.setDate(m.getDate() - 1);
  const log = [
    { t: y2.toISOString(), action: 'play_show', target: 'ramayan', by: 'elder' },
    { t: y.toISOString(), action: 'play_song', target: 'lagjagale', by: 'elder' },
    { t: m.toISOString(), action: 'call_in', target: 'advait', by: 'family' }
  ];
  try { localStorage.setItem(LOG_KEY, JSON.stringify(log)); } catch (e) {}
  return log;
}

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
