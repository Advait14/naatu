/* Design options: every pattern borrowed from the Mobbin references, each behind an on/off switch.
   All start OFF, so the default build is unchanged. Choices are saved in this browser and shared
   between the simulation and the family page. ?opts=glow,dots in the URL sets a combination directly. */
(function () {
  const M = 'https://mobbin.com/';
  const OPTIONS = [
    { k: 'glow', group: 'Listening', name: 'Edge glow while listening', src: 'Google · Listening', url: M + 'screens/6446a9af-3532-4ed8-b83f-614e6963d748' },
    { k: 'warmword', group: 'Listening', name: 'Warm listening line “नातू सुन रहा है…”', src: '5 Minute Journal · Eva', url: M + 'screens/99119daa-b9fa-40c4-abb2-264279823eca' },
    { k: 'bigheard', group: 'Listening', name: 'What you said, in big text', src: 'YouTube Music · voice search', url: M + 'screens/fcad3e60-207a-4444-94a7-baf3537e73ba' },
    { k: 'dots', group: 'Listening', name: 'Speech-pulse dots', src: 'WhatsApp · Meta AI voice', url: M + 'screens/459508b3-1561-4379-b8b8-12670f89824a' },
    { k: 'followhint', group: 'Conversation', name: 'Follow-up prompt “और कुछ? बोलिए”', src: 'Google · Search Live', url: M + 'screens/b1ede01b-db3f-432e-8df6-2c659f1e96eb' },
    { k: 'cc', group: 'Conversation', name: 'Captions on/off (CC) button', src: 'Pi', url: M + 'screens/f48e6b80-8691-4783-91a0-c308408bba6c' },
    { k: 'confirm', group: 'Smart home', name: 'Big glowing confirmation after an action', src: 'Amazon Alexa · Turning on lights', url: M + 'flows/2abb8e57-c408-4972-894f-c2881aec8757' },
    { k: 'rooms', group: 'Smart home', name: 'Coloured room cards with “updating” status', src: 'IKEA Home smart', url: M + 'flows/d1fbdde1-70c6-4655-a89a-60191e98be21' },
    { k: 'connected', group: 'TV', name: '“Living room · Connected” TV label', src: 'Roku remote', url: M + 'screens/927dd97a-852a-4e68-9775-0c7d6261a403' },
    { k: 'guide', group: 'Elder-friendly', name: '“Try saying” card on TV and phone home', src: 'Meta AI · quick controls guide', url: M + 'screens/1b8a063b-bf6b-4e18-912c-c1f3a6ea496a' },
    { k: 'tiles', group: 'Elder-friendly', name: 'Big picture tiles for choices', src: 'Finch', url: M + 'screens/79a1402a-8f73-498b-95a5-1340d0dde8b7' },
    { k: 'routines', group: 'Family page', name: 'Routines: “Rise and shine”, “Good night”', src: 'IKEA Home smart · scenes', url: M + 'flows/184d298d-b83d-4851-9aeb-35573b779fac' },
    { k: 'support', group: 'Family page', name: '“Does Ajoba need extra support?” setup', src: 'Lloyds · accessibility support', url: M + 'screens/d690f1dd-b9ed-404d-9826-d6bce8892873' }
  ];
  const KEY = 'naatu_opts';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const write = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };

  let opts = read();
  const qp = new URLSearchParams(location.search).get('opts');
  if (qp !== null) { opts = {}; qp.split(',').map((s) => s.trim()).filter(Boolean).forEach((k) => { if (k === 'all') OPTIONS.forEach((o) => (opts[o.k] = true)); else opts[k] = true; }); write(opts); }

  function apply() {
    OPTIONS.forEach((o) => document.body.classList.toggle('opt-' + o.k, !!opts[o.k]));
    document.querySelectorAll('[data-opt]').forEach((el) => (el.hidden = !opts[el.dataset.opt]));
    document.querySelectorAll('[data-opt-off]').forEach((el) => (el.hidden = !!opts[el.dataset.optOff]));
    document.querySelectorAll('.opt-panel input[data-k]').forEach((i) => (i.checked = !!opts[i.dataset.k]));
    const n = OPTIONS.filter((o) => opts[o.k]).length;
    document.querySelectorAll('.opt-count').forEach((el) => (el.textContent = n ? ` (${n})` : ''));
    window.dispatchEvent(new CustomEvent('naatu-opts', { detail: opts }));
  }
  function set(k, v) { opts[k] = v; if (!v) delete opts[k]; write(opts); apply(); }

  function buildPanel() {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'opt-open'; btn.innerHTML = '🎨 Design options<span class="opt-count"></span>';
    const slot = document.querySelector('[data-opt-slot]') || document.body;
    slot.prepend(btn);

    const p = document.createElement('aside');
    p.className = 'opt-panel'; p.hidden = true; p.setAttribute('aria-label', 'Design options');
    let html = `<div class="opt-head"><b>Design options</b><button type="button" class="opt-x" aria-label="Close">✕</button></div>
      <p class="opt-note">Patterns from Mobbin references. Switch each on to try it, then wake Naatu (Space or P). Your picks are saved in this browser.</p>
      <div class="opt-bulk"><button type="button" data-bulk="on">All on</button><button type="button" data-bulk="off">All off</button><button type="button" data-bulk="link">Copy link to this mix</button></div>`;
    let g = '';
    OPTIONS.forEach((o) => {
      if (o.group !== g) { g = o.group; html += `<div class="opt-group">${g}</div>`; }
      html += `<label class="opt-row"><input type="checkbox" data-k="${o.k}"><span><span class="opt-name">${o.name}</span>
        <a class="opt-src" href="${o.url}?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp" target="_blank" rel="noopener">from ${o.src} ↗</a></span></label>`;
    });
    p.innerHTML = html + '<p class="opt-msg" aria-live="polite"></p>';
    document.body.appendChild(p);

    btn.addEventListener('click', () => { p.hidden = !p.hidden; });
    p.querySelector('.opt-x').addEventListener('click', () => { p.hidden = true; btn.focus(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !p.hidden) { p.hidden = true; btn.focus(); } });
    p.querySelectorAll('input[data-k]').forEach((i) => i.addEventListener('change', () => set(i.dataset.k, i.checked)));
    p.querySelectorAll('[data-bulk]').forEach((b) => b.addEventListener('click', () => {
      const m = b.dataset.bulk;
      if (m === 'link') {
        const on = OPTIONS.filter((o) => opts[o.k]).map((o) => o.k).join(',');
        const url = `${location.origin}${location.pathname}?opts=${on}`;
        const msg = p.querySelector('.opt-msg');
        (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => (msg.textContent = 'Link copied.'), () => (msg.textContent = url));
        return;
      }
      opts = {}; if (m === 'on') OPTIONS.forEach((o) => (opts[o.k] = true)); write(opts); apply();
    }));
  }

  window.addEventListener('storage', (e) => { if (e.key === KEY) { opts = read(); apply(); } });
  window.NaatuOpts = { on: (k) => !!opts[k], list: OPTIONS };
  const init = () => { buildPanel(); apply(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
