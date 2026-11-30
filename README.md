# Naatu · घर पे है

**A voice-first TV helper for Indian grandparents.** Theme: *Everyday access for all*.

My Nanaji can't find YouTube or the OTT apps on our smart TV. Tiny icons and deep menus don't work for him. In our house, help has always started with calling out someone's name, so Naatu (Marathi for "grandson") turns that habit into the interface: he says **"Naatu, Ramayan laga do"** and the TV does it, in Hindi or Marathi with English mixed in.

**Live demo:** https://naatu-sigma.vercel.app (Chrome, click Start, allow the mic) · Family page: https://naatu-sigma.vercel.app/family

## Run it

```bash
docker compose up --build
```

Open **http://localhost:8080** in **Google Chrome**, click **Start**, and allow the microphone.

- Simulation (smart TV + phone + smart home): `/`
- Full-screen TV: `/tv`
- Family page: `/family`

No API keys, no `.env`, no backend. `.env.example` lists the only setting, `PORT`.

## Try saying

| Say | What Naatu does |
| --- | --- |
| "Naatu" | Wakes up: "जी, अजोबा?" |
| "Ramayan laga do" | Plays Ramayan |
| "Lata ji ka gaana lagao" | Two songs match, so it asks which one |
| "Kal wala gaana lagao" | Remembers yesterday's song |
| "Advait ko video call karo" | Starts a video call |
| "Bedroom ki light band karo" | Switches the light |
| "Darwaza kholo" | Asks first, acts only on "haan" |
| "Naatu, so raha hoon" | Good night routine: lights, fan, AC off, door locked |
| "Ho gaya" | Confirms a medicine reminder to the family |
| "Naatu, madad" | Help alert with a 30 s countdown, then escalates |
| "नातू कालचं गाणं लाव" | Marathi works too |

You can also wake Naatu with the remote mic (**spacebar**) or the phone's side button (**P**). No mic? Press **D** for a testing panel where you can type phrases (for judges only; the grandparent never types).

## How it works

```
mic -> Chrome speech recognition (hi-IN / mr-IN) -> wake word "Naatu"
    -> intent engine (web/intents.js) -> one action + confidence
    -> unsure ? ask one choice question : show caption 1.5 s ("ruko" cancels)
    -> act on TV / phone / home -> spoken reply -> 8 s follow-up window
```

- **Forgiving:** fuzzy name matching, one clarifying question when unsure, four big picture cards after two misses. Never "I didn't understand".
- **Family side:** sets favourites, reminders and contacts remotely, gets a daily brief and help alerts. Every remote action is announced aloud on the TV.

## Files

```
web/index.html   simulation (TV + phone + smart home), web/sim.js
web/intents.js   intent engine (Hindi, Marathi, English, mixed)
web/family.html  family page
tests/           node tests/intents.test.js  (53 phrases)
```

## Prototype limits

- Speech uses Chrome's Web Speech API (needs Chrome and internet). Production plan: Sarvam / AI4Bharat.
- TV, phone, devices and calls are simulated on screen. Real devices would use Home Assistant or Matter.
- The family page syncs through browser storage, so open both pages in the same browser.
