# Naatu · design notes (round 2 build, 30 Nov 2026)

A compressed run of the UX process (discovery → research → scope → IA → prototype) done on the day of the deadline. Gates were short because the user (designer) picked every feature himself; Claude did the legwork and logged decisions.

## Problem

Indian grandparents can't reach what they want on a smart TV or phone (tiny icons, deep menus, English UIs). Their children and grandchildren live in other cities and want to know the day is going fine, without watching over them.

Two sides of one story:
- **Ajoba runs his home by voice.** He calls "Naatu" (Marathi for grandson) and says what he wants in Hindi or Marathi.
- **The family stays close without surveillance.** Every remote action is announced aloud at home; the family sees a summary, not a camera.

## Evidence from what big tech ships (web + Mobbin, 30 Nov 2026)

| Pattern | Seen in | Naatu feature |
|---|---|---|
| Daily summary of home activity | Google Home "Home Brief" (Oct 2025) | Today's brief on the family page |
| First-interaction / no-activity alert for caregivers | Alexa Together (discontinued, May 2025) | No-activity alert + "Ask Naatu to check on him" |
| Routines triggered by a spoken phrase | Alexa routines ("When anyone says…") | "Naatu, so raha hoon" / "good morning" |
| One-tap Home / Away / Night | Echo Show with Alexa+ (Nov 2025) | Good night routine locks the door, switches everything off |
| Many devices in one command | Google "Ask Home" | "Naatu, sab band karo" |
| Family sends photos to the home screen | Alexa "Send photos to Echo devices" | Send a photo → full-screen on TV → Naatu offers a call |
| Emergency escalation | Apple Help Message, Alexa Emergency Assist | 30-second countdown, then Naatu calls the next family member |
| Screen adapts to distance | Nest Hub ultrasound sensing, Echo Visual ID | Far view: huge clock + next medicine |

Market gap: Alexa Together was shut down (Amazon, update dated 21 May 2025). Gemini for Home's April 2026 expansion did not include India or Hindi. Alexa+ reached India on 16 Sep 2026 in Hindi and English, with no family or elder features in the launch coverage.

## Mobbin references used

Listening: Google "Listening…", 5 Minute Journal "Eva is listening", YouTube Music voice search, WhatsApp Meta AI voice, Shopee "Try to say" sheet. Conversation: Google Search Live, Pi captions. Home: Amazon Alexa "Turning on lights" flow. Choices: Finch tiles. Calls: WhatsApp video call, FaceTime "unavailable → Call again / Record video". Medicine: Headspace, Flo reminders. Summary: Garmin Connect "Today's activity", timespent "Recap / Moments". Help: Citizen SOS / Check-in, Oura countdown ring. Far view: iOS Lock Screen Live Activities. Photos: Retro share card, WhatsApp photo sheet. Family page: IKEA Home smart scenes, Lloyds accessibility question.

## Decision log

| Decision | Why | What changed |
|---|---|---|
| Removed the "Design options" panel; patterns are built in | Designer picked them; judges should see one product, not a toggle board | `options.js` deleted |
| Left out room cards, "Try saying" home card, "Connected" label | Designer's call | Not built |
| Phone listening sheet uses a waveform; the TV keeps pulse dots | Both were chosen; one indicator per device avoids double motion | `sim.css` |
| Riya never answers (demo data) | Lets the demo show the missed-call → voice message path every time | `data.js` `answers: false` |
| Help escalation waits 30 s, not 2 min | Fits a 3-minute demo video; a real setting would be about 2 minutes | `HELP_SECONDS` in `sim.js` |
| Far view triggers after 60 s idle, or by the testing panel | No real distance sensor in a browser; the panel stands in for walking away | `setAmbient()` |
| Voice messages are stored as text and read aloud on the family page | Prototype keeps no audio; stated in README limits | Family log ▶ Play |
| "Good night" locks the door without asking | Locking is the safe direction; unlocking still asks "haan?" | `routine_night` |

## State matrix (TV)

| Screen | Default | Listening | Busy / speaking | Edge |
|---|---|---|---|---|
| Home | launcher | Naatu overlay, glow, dots, warm line | caption + big confirmation | far view after 60 s idle |
| Player | song / show | overlay on top, media ducked | caption | no YouTube link → prototype player |
| Call | ringing → connected (timer) | "बस" hangs up | — | no answer → call again / voice message → recording → sent |
| Photo from family | photo + "अद्वैत ने फ़ोटो भेजी" | "हाँ" → video call | — | silence → stays on photo, Naatu hides |
| Medicine card | 💊 time + name | "हो गया" / "बाद में" | — | silence → card stays; snooze 10 min |
| Help card | countdown ring 30 s | — | — | family acknowledges → green ✓; timeout → calls next person |
| Check-in | "सब ठीक है?" | "हाँ" → family told | — | "नहीं" / "मदद" → help flow; silence → "no reply" on family page |
