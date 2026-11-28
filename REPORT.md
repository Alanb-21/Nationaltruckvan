# Report

## Personalised for Martin (VOR and utilisation)

Reworked after Alan's feedback that the first version was too vague to picture day to day. It now shows how the work runs: who does what, when, in which system, and how each change is confirmed in Keyloop.

### How it works in practice

- **Two connection phases, both shown.** Phase 1 runs on the reports Keyloop already produces, exported at 05:45, with nothing changed in Keyloop. Fixes go to the right person as tasks with the steps to follow in Keyloop, and the next import confirms each one. Phase 2 (Keyloop API) reads every 15 minutes and writes approved fixes back. The Keyloop button in the top bar switches the demo between them and can simulate tonight's import.
- **Cases with evidence.** Each mismatch on Reconcile opens a case showing:
  - what Keyloop says
  - the evidence: telematics geofence and mileage, check-in record, yard check, job card
  - the cost: invoice runs already billed, days to the next run
  - the owner: Aoife on the hire desk, Declan in Dublin, Siobhán in Cork
  - the exact Keyloop steps

  Cases move from to do, to done in Keyloop, to confirmed by the import. A "By person" view gives each owner their morning list.
- **Job card to agreement.** In Phase 1, a job card opened in Keyloop Workshop is picked up at the next import, and the hire desk gets a task to move the agreement. In Phase 2 it moves on its own. The demo makes clear which buttons stand in for actions in Keyloop.
- **Off road in detail.** Each row opens to show the job card status, the parts PO, supplier, status and every ETA change, labour hours left, an expected-back date worked out from part date plus labour plus QC, the customer and replacement, and the owner.
- **Idle is genuinely idle.** No agreement and no booking in the next 7 days. Vehicles booked out this week are excluded. The rest are split by what is holding them: ready to rent, valet, PDI, damage repair or defleet review. Every headline number has a written definition.
- **The next 8 weeks.** Expected demand per week from last year's pattern, against fleet free, and workshop hours needed against hours available after technician leave and Irish bank holidays. It flags the Christmas weeks as over capacity and books services due then into earlier weeks with room, idle vehicles first. It also flags vehicle types likely to run short at the peak.
- **Vehicle timeline.** Rental, Workshop, Parts, telematics and every change the layer made, on one line per vehicle. This is the record that settles a dispute.
- **How it works page.** What is read from each module and how often in each phase, how records are matched, a day with the layer hour by hour, Phase 1 against Phase 2, a proposed rollout, and data handling.

### Talk track for Martin's walkthrough (13 steps)

1. **05:45.** "Before anyone's in, last night's Keyloop reports have landed. Nothing changed in Keyloop to make that happen: it's the reports you already run, exported automatically."
2. **Morning check.** "Eight o'clock, this is your ten minutes. Off road for a fault, waiting on parts, idle. And every number has a definition, so the workshop and the hire desk are counting the same thing."
3. **Off road.** "Open any of them. This fridge truck is waiting on a compressor: there's the PO, the supplier, and the fact the date's moved twice. Expected back is worked out from the part plus the labour left. And the customer's already got a replacement."
4. **Idle.** "Idle means no agreement and nothing booked in the next week. So the ones going out on Tuesday aren't in here. The rest are split by what's holding them up."
5. **The 71 days.** "Here's your Google Sheet problem. Keyloop says this van's on rent. The tracker says it's been parked in Ballycoolin since September, and the yard check saw it Wednesday. It's been billed twice already."
6. **Hire desk.** "Aoife gets it on her list with the exact steps: check it in with that date and mileage, close it, credit the days. She ticks it. Tomorrow's import checks Keyloop to make sure it's really done."
7. **Job card.** "This van's at a dealer in Galway with no job card. When the workshop opens one in Keyloop, on Phase 1 we see it in the morning and Aoife gets a task to move the agreement."
8. **Next morning.** "Overnight import. Aoife's fix is confirmed, so that case closes. The new job card's come in, so the Galway van is on her list now. That's everyone's morning list, by person."
9. **Phase 2.** "Once Keyloop gives us API access, that same case just gets approved and it's written back. No task, no remembering."
10. **Timeline.** "And for any vehicle, the whole story across Rental, Workshop, Parts and the tracker on one line. That's what you need when a customer disputes something in March."
11. **Planning.** "Last year says December's the peak, and you've six lads off over Christmas. It shows you the weeks that won't fit and books the services into the weeks that have room, idle vans first."
12. **How it connects.** "Phase 1 can start with nothing changed in Keyloop. Phase 2 when the API's sorted. Your team's routine doesn't change between the two."
13. **Close.** "So every vehicle accounted for, every morning, on top of Keyloop."

## What was built

Fleet Command is a frontend-only demo for National Truck & Van Rental. It uses Vite, React 18, strict TypeScript, Tailwind, shadcn-style components, Framer Motion, Zustand with persist, React Router, Recharts, TanStack Virtual, and d3-geo with world-atlas.

- **Seeded data.** One deterministic generator builds 1,312 vehicles with Irish registrations. It also builds 40 fictional customers, staff, technicians and mobile techs. Today's state has 9 VOR vehicles, 2 live breakdowns and 60 compliance items in the next 30 days (5 overdue or due within 48 hours). Both workshop boards are 75% full, 6 returns are waiting and there are unread messages. Every number on screen is computed from these records.
- **Operations lens.**
  - Today: greeting, four count-up tiles, and a "Needs you" feed where each item has one action and collapses when done.
  - Fleet: a virtualised list of all 1,312 vehicles with filters. Each vehicle opens a Spotify-style detail page with a compliance timeline, defects, history, documents and four actions.
  - Compliance radar: Book all proposes slots across both depots and a replacement matched to each, then notifies customers.
  - Workshop kanban for each depot: drag cards between columns or use the move menu. It shows bays and mobile techs.
  - Live: the Ireland map, the VOR list, and a breakdown flow you can step through.
  - Returns: before and after damage diagrams with tap-to-mark. The recharge builds itself and joins a queue with a running total.
  - Inbox: WhatsApp-style, with suggested replies and one-tap conversion to a job or booking.
  - Insights: charts with source chips.
- **Driver lens.** An iPhone-framed app: scan the code, see the vehicle, do the walkaround, flag a defect with fault, severity, photo and note, then submit. There is also a Breakdown button that shares location and shows recovery and the replacement.
- **Customer lens.** The Slaney Pharma Logistics portal with Fleet, Bookings, Requests (the website form options plus an extra vehicle) and Documents. Documents includes a generated compliance pack preview.
- **Walkthrough.** A welcome card and a 10-step story with a spotlight, a glass card and a visible tap indicator. Back, Next, Skip, the arrow keys and Esc all work. The ? button restarts it and Reset demo is in the profile menu. Every state change in the story is real, so the client can poke around afterwards.

## Checks run

- `npm run build`: passes with zero TypeScript errors.
- Playwright screenshots of every screen at 1440x900 and 390x844, plus every tour step at 1440x900. I looked at each one and fixed overflow, clipping and placement issues, then re-shot.
- The full tour runs three times in a row, with Reset demo between runs. The end state is checked after each run: defect, job, replacement, customer notice, bookings and recharge.
- Grep of UI strings for em dashes, lorem, TODO and the banned words: clean.
- All vehicle illustrations checked side by side at `/__art`.

## What I could not do

- **The NTVR logo files.** The network proxy blocked ntvr.ie, so the logo is a faithful stand-in wordmark and the yellow is #FFCD00 rather than sampled from the file. Both are a one-line swap (see DECISIONS.md).
- **ui-consistency-standard.md.** It was not on this machine. The build ran in a cloud container, not on your Mac. The UI follows section 3 of the brief.
- **The dev server on your Mac.** It was left running in the container on port 5173. On your Mac, run `npm install && npm run dev`.

## Talk track

1. **Today.** "This is Martin's morning. What's out working, what's off the road, what needs him. It's all on one screen and every number comes off the actual records, nobody typed them in."
2. **Driver lens.** "Now we're the driver, down in a yard in Naas at twenty to eight. He scans the sticker on the dash, no login, no app to set up. He goes down the checks, the tail-lift's not working, so he taps it, takes a photo and sends it. Under a minute."
3. **Back to Today.** "Back on Martin's screen, and there it is at the top already. No phone call, no paper sheet turning up on Friday. One tap and it's a workshop job."
4. **Workshop.** "It's landed on the Dublin board with a bay and a tail-lift tech on it. And it's already found the right replacement, a tail-lift rigid sitting in Ballycoolin. Hit dispatch and that's on the road."
5. **Customer lens.** "This is what Slaney see on their side. Replacement on the way, here's the ETA. They didn't have to ring anyone, and nobody had to ring them."
6. **Compliance.** "Here's everything due in the next month, CVRTs, 13-weeks, tachos, tail-lifts, fridge and probe calibrations, tax, colour-coded by week. Tick this week, book all, and it spreads them across both workshops and puts a matching replacement against each one. Customers get told automatically."
7. **Live.** "This is the live picture. Two breakdowns going on right now, and every vehicle that's off the road, why, how long it's been off, and when it's back. Nobody's surprised by downtime anymore."
8. **Returns.** "A van's just come back off hire. You've got how it went out and how it came back side by side. Tap the scuff on the side, and the fuel and the extra mileage are already worked out. Raise it and it's queued for invoicing. That's money that used to just disappear."
9. **Insights.** "And this is how the fleet's actually doing. Downtime, compliance on time, what we've clawed back in recharges, utilisation by vehicle type, and which units are worth looking at for defleet."
10. **Close.** "So that's it. One system for the whole operation, and it's built around the way National already works, sitting on top of the systems you've already got."
