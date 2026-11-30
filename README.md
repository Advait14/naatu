# Naatu · घर पे है

**A voice-first TV helper for Indian grandparents.** Theme: *Everyday access for all*.

My Nanaji can't find YouTube on his phone, and he can't find the OTT apps on our smart TV. He's not unwilling. Tiny icons and deep menus just don't work for him. In our house, help has always started with calling out someone's name. Naatu (Marathi for "grandson") turns that habit into the interface. He says **"Naatu, Ramayan laga do"** and the TV does it, in Hindi or Marathi, with English words mixed in.

**Live demo:** https://naatu-sigma.vercel.app (open in Chrome, click Start, allow the mic). Family page: https://naatu-sigma.vercel.app/family

## Run it

```bash
docker compose up --build
```

Then open **http://localhost:8080** in **Google Chrome**, click **Start**, and allow the microphone.

- **Simulation** (smart TV + Nanaji's phone + smart home): `http://localhost:8080/`
- Full-screen TV mode: `http://localhost:8080/tv`
- Family page: `http://localhost:8080/family`

Naatu runs in the background of the TV and the phone, like Siri, Bixby or Gemini Live. It stays hidden until someone says **"Naatu"** (or presses the TV remote's mic / the phone's side button). It then appears on that device, does the task on the TV, the phone or a home device, confirms aloud, and disappears again.

No API keys, no `.env` file, no backend. `.env.example` lists the only setting, which is `PORT`.

## Try saying

| Say | What Naatu does |
| --- | --- |
| "Naatu" | Wakes up, faces you: "जी, अजोबा?" |
| "Ramayan laga do" | Shows the caption, then plays Ramayan |
| "Kal wala Lata ji ka gaana lagao" | Remembers yesterday's song and plays "लग जा गले" |
| "Lata ji ka gaana lagao" | Two Lata songs match, so it asks: "लग जा गले, या अजीब दास्तां है ये?" Answer with the name or "2" |
| "Advait ko video call karo" | Opens the video call screen |
| "Subah jisne phone kiya, usko call karo" | Finds this morning's caller from memory |
| "Bedroom ki light band karo" / "बत्ती जलाओ" | Switches the light |
| "Darwaza kholo" | Asks first: "दरवाज़ा खोलूँ?" and only acts on "haan" |
| "Aur zor se" / "आवाज़ कम करो" | Changes volume, with no wake word needed for 8 s after a reply |
| "Dawai ka time ho gaya?" | Answers from the reminders the family set |
| "Aaj kaunsa din hai?" | Tells the day and date |
| "Naatu, madad" | Alerts the family page |
| "Riya ko video call karo" | Riya doesn't pick up (demo), so Naatu asks: "फिर से कॉल करूँ, या आवाज़ संदेश भेज दूँ?" Say "फिर से" or "संदेश भेजो", then speak the message |
| "Naatu, bas" (during a call) | Hangs up |
| "Naatu, so raha hoon" / "good night" | Good night routine: lights, fan and AC off, door locked, one big confirmation |
| "Naatu, good morning" | Morning routine: hall light on, सुखकर्ता आरती on the TV |
| "Naatu, sab band karo" / "saari lights jalao" | Switches many devices at once |
| "Haan" (after a family photo arrives) | Naatu asks "अद्वैत को वीडियो कॉल करूँ?" and calls |
| "Ho gaya" / "baad mein" | Answers a medicine reminder. At each time the family set, Naatu appears by itself with a reminder card |
| "YouTube kholo" / "phone pe WhatsApp kholo" | Opens the app on the TV or the phone |
| "Bedroom ki light jalao" / "pankha band karo" / "AC chalu karo" | Controls lights by room, the fan and the AC |
| "Torch jalao" | Turns on the phone's torch |
| "TV band karo" / "TV chalu karo" | Switches the TV off or on (then Naatu answers on the phone) |
| "Ruko" (within 1.5 s) | Cancels before acting |
| "Bas" | Ends the conversation |
| "नातू कालचं गाणं लाव" | Marathi works too, and Naatu replies in Marathi |

You can also wake Naatu with the TV remote's 🎙️ (or **spacebar**) or the phone's side button (or **P**).

**No microphone, or a browser other than Chrome?** Press **D** to open the testing panel and type phrases. It's for judges and developers only. The grandparent never types.

## How it works

```
mic -> Chrome speech recognition (hi-IN / mr-IN) -> wake word "Naatu"
    -> intent engine (web/intents.js) -> ONE action + confidence
    -> confidence < 0.7 ? ask one choice question : show caption 1.5 s ("ruko" cancels)
    -> act (play / call / light / lock / volume / photos / reminders / help)
    -> spoken reply (Chrome speech synthesis, slow, respectful) -> 8 s follow-up window -> idle
```

- **Voice-first:** every action is started by speaking. The only key is the remote mic stand-in.
- **Mixed language:** Devanagari and Roman script, Hindi and Marathi verbs, and English words ("lagao", "laav", "chalu karo", "play" all mean play).
- **Accents and misrecognition:** names are fuzzy-matched against the family's saved favourites (edit distance), so "Ramayn" still finds रामायण.
- **When unsure:** Naatu asks one short choice question. After two failed tries it shows four big picture cards ("नंबर बोलिए"). It never says "I didn't understand".
- **TV noise:** in idle, Naatu only reacts to its wake word, so TV dialogue is ignored. Media volume drops while it listens, and it ignores audio for 1 s after it speaks.
- **Memory:** an activity log in the browser resolves "kal wala gaana" and "subah jisne phone kiya".
- **Family side (`/family`):** Today's brief (one-glance summary of the day), a no-activity alert with "Ask Naatu to check on him", send a photo to the TV, routines, extra-support setup, and help alerts that show a countdown at home: if nobody marks the alert as seen within 30 s, Naatu video-calls the next family member.
- **Far view on the TV:** after a minute of no use the TV shows a huge clock and the next medicine (like Nest Hub's distance sensing). Saying "Naatu" brings everything back.
- **Family page details:** set favourites, YouTube links, medicine reminders and contacts. See "Ajoba started his day at 7:40", get "Naatu, madad" alerts, and switch lights or lock the door remotely. Every remote action is **announced aloud on the TV**, so nothing happens behind the grandparent's back.

## Design references (Mobbin)

The UI patterns were chosen from real apps on Mobbin (iOS):

- **Listening:** edge glow (Google), warm "नातू सुन रहा है…" line (5 Minute Journal), what you said in big text (YouTube Music), pulse dots on the TV (WhatsApp Meta AI), phone sheet with "ऐसे बोलिए" examples and a waveform (Shopee voice search)
- **Conversation:** "और कुछ? बोलिए" follow-up prompt (Google Search Live), CC captions button (Pi)
- **Home:** big glowing confirmation after an action (Amazon Alexa)
- **Choices:** big picture tiles (Finch)
- **Calls:** ringing → connected screen with a big red end button (WhatsApp, FaceTime), "didn't pick up → call again / voice message" (FaceTime)
- **Medicine:** gentle reminder card with "हो गया" / "बाद में" (Headspace, Flo)
- **Family page:** routines (IKEA Home smart scenes), "Does Ajoba need extra support?" → bigger captions, slower voice (Lloyds)

Testing panel (D) has demo buttons: "⏰ Medicine reminder", "🧍 Step away from TV" (far view) and "🚶 Walk closer".

Also from Google Home, Alexa and Apple Home: daily brief (Google Home Brief), no-activity alert and check-in (Alexa Together), spoken routines and Night mode (Alexa), many devices in one command (Google Ask Home), photos sent to the TV (Alexa), help escalation (Apple Help Message, Alexa Emergency Assist), far view (Nest ultrasound sensing). Full evidence, decision log and state matrix: [docs/design-notes.md](docs/design-notes.md).

## Files

```
web/index.html   simulation: smart TV + phone + smart home
web/sim.js       voice loop for the simulation (device routing, IoT, apps)
web/tv.html      full-screen TV mode (web/app.js)
web/intents.js   intent engine (Hindi, Marathi, English, mixed)
web/data.js      default family data, browser storage, demo memory
web/family.html  family page
tests/           node tests/intents.test.js  (53 phrases)
docs/            design notes: evidence, decision log, state matrix
Dockerfile, docker-compose.yml, nginx.conf
```

## Prototype limits (stated honestly)

- Speech recognition and voices come from Chrome's built-in Web Speech API. They need Chrome and an internet connection. The production plan is Sarvam or AI4Bharat models for Indian languages.
- The TV, phone, apps, lights, fan, AC, door lock and video call are simulated on screen. Real devices would connect through Home Assistant or Matter.
- Songs and shows play from YouTube only when the family adds a link. Otherwise a prototype player is shown.
- Help escalation waits 30 seconds in the demo; a real setting would be about 2 minutes. The far view is triggered by idle time or the testing panel, not a real distance sensor.
- Voice messages are saved as text (Chrome's transcript) and read aloud on the family page. A real version would send the audio.
- The family page talks to the TV through browser storage, so open both in the same browser. A real version needs a small sync server.
