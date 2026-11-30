// Run: node tests/intents.test.js  — checks the intent engine against real phrases.
const fs = require('fs'); const vm = require('vm'); const path = require('path');
const ctx = { localStorage: { _s: {}, getItem(k){return this._s[k]||null}, setItem(k,v){this._s[k]=v}, removeItem(k){delete this._s[k]} }, console, encodeURIComponent };
vm.createContext(ctx);
for (const f of ['data.js', 'intents.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../web', f), 'utf8'), ctx);
const { Store, Intents } = vm.runInContext('({Store, Intents})', ctx);
const settings = Store.load(); const log = Store.log();
const cases = [
  ['Naatu, Ramayan laga do', 'play_show', 'ramayan'],
  ['नातू रामायण लगा दो', 'play_show', 'ramayan'],
  ['Naatu kal wala Lata ji ka gaana lagao', 'play_song', 'lagjagale'],
  ['नातू कल वाला लता जी का गाना लगाओ', 'play_song', 'lagjagale'],
  ['Lata ji ka gaana lagao', 'ask_clarification'],
  ['Advait ko video call karo', 'video_call', 'advait'],
  ['अद्वैत को वीडियो कॉल करो', 'video_call', 'advait'],
  ['subah jisne phone kiya usko call lagao', 'video_call', 'advait'],
  ['नातू कालचं गाणं लाव', 'play_song', 'lagjagale'],
  ['bedroom ki light band karo', 'lights_off'],
  ['बत्ती जलाओ', 'lights_on'],
  ['darwaza band karo', 'lock_door'],
  ['दरवाजा उघड', 'unlock_door'],
  ['aur zor se', 'volume_up'],
  ['आवाज़ कम करो', 'volume_down'],
  ['aaj kaunsa din hai', 'date'],
  ['dawai ka time ho gaya', 'medicine'],
  ['नातू मदद', 'help'],
  ['ruko', 'cancel'],
  ['bas', 'end'],
  ['Naatu', 'wake'],
  ['अरे नातू', 'wake'],
  ['Ramayn lagao', 'play_show', 'ramayan'],
  ['lag ja galey sunao', 'play_song', 'lagjagale'],
  ['aarti laav', 'play_song', 'aarti'],
  ['kuch lagao', 'ask_clarification'],
  ['Advait kab aayega', 'offer_call', 'advait'],
  ['photo dikhao', 'show_photos'],
  ['kaise ho naatu', 'greet'],
  ['Naatu, so raha hoon', 'routine_night'],
  ['नातू, शुभ रात्रि', 'routine_night'],
  ['Naatu good night', 'routine_night'],
  ['नातू, झोपतो आता', 'routine_night'],
  ['Naatu good morning', 'routine_morning'],
  ['नातू, उठ गया', 'routine_morning'],
  ['Naatu, sab band karo', 'all_off'],
  ['नातू, सब बंद करो', 'all_off'],
  ['नातू, सगळं बंद कर', 'all_off'],
  ['Naatu, saari lights jalao', 'all_lights_on'],
  ['bas', 'end'],
  ['asdf qwerty', 'unknown'],
  ['YouTube kholo', 'open_app', 'youtube'],
  ['phone pe WhatsApp kholo', 'open_app', 'whatsapp'],
  ['नातू कैमरा खोलो', 'open_app', 'camera'],
  ['pankha chalu karo', 'fan_on'],
  ['पंखा बंद करो', 'fan_off'],
  ['AC band karo', 'ac_off'],
  ['torch jalao', 'torch_on'],
  ['TV band karo', 'tv_off'],
  ['TV pe Ramayan laga do', 'play_show', 'ramayan'],
  ['बेडरूम की लाइट बंद करो', 'lights_off'],
];
let pass = 0;
for (const [say, action, target] of cases) {
  const r = Intents.parse(say, { settings, log, mode: 'listening' });
  const ok = r.action === action && (!target || (r.item && r.item.id === target));
  if (ok) pass++; else console.log('FAIL', JSON.stringify(say), '->', r.action, r.item && r.item.id, r.choices && r.choices.map(c=>c.id||c.name));
}
const c = Intents.parse('2', { settings, log, mode: 'choice' }); if (c.action==='choose'&&c.index===1) pass++; else console.log('FAIL choice', c.action);
const y = Intents.parse('haan', { settings, log, mode: 'confirm' }); if (y.action==='yes') pass++; else console.log('FAIL yes', y.action);
console.log(`${pass}/${cases.length + 2} passed`);
process.exit(pass === cases.length + 2 ? 0 : 1);
