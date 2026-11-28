# Decisions

One line each, for anything the brief left open.

- Built in a Linux cloud container, not on the Mac. `mdfind` does not exist there and a full filesystem search found no `ui-consistency-standard.md`, so the UI follows section 3 of the brief alone. If you drop the standard into `docs/`, the tokens to bring into line are all in `tailwind.config.ts` and `src/index.css`.
- The proxy blocked ntvr.ie, so the logo files could not be downloaded. `src/components/Logo.tsx` is a stand-in wordmark in NTVR navy and yellow. Swap in `logo-white.webp` when you have it.
- Accent yellow set to #FFCD00 (a close match for NTVR livery yellow) because the logo could not be sampled. It is one token (`--accent`) in `src/index.css`.
- shadcn/ui pattern used (Radix primitives, cva, tailwind-merge) with the components written into `src/components/ui`, not pulled in by the CLI. Same result, fully restyled.
- Added `topojson-client` to turn the world-atlas TopoJSON into GeoJSON for d3-geo. The 50m atlas is lazy-loaded, so it only downloads when the map is opened.
- The demo clock is today's date, starting at 07:44 machine local time and moving forward in real time. The morning story, the 07:42 driver report and "Morning, Martin" always line up.
- The seed is rebuilt from a fixed seed on every load and only changes are saved to localStorage, which keeps storage small. Saved state resets itself on a new calendar day, so the relative dates stay right.
- Starting the walkthrough, from the welcome card or the ? button, resets the demo first. That way the script always lines up, whatever someone clicked beforehand.
- Breakdown vehicles keep the status "On hire" and are counted as live breakdowns, separate from the 9 VOR. The Today tile reads "9 off road, 2 live breakdowns on top".
- Returns waiting for check-in stay "On hire" until check-in finishes, then become "Available".
- 4x4 commercials and dropsides are folded into the existing families (dropside sits with tipper) so the illustration set stays at the nine drawings the brief lists. The refrigerated van reuses the high-roof van drawing with a roof-mounted fridge unit.
- Motor tax is renewed by the office. Booking it creates no workshop job and needs no replacement vehicle, and it shows as "Renewal filed, no downtime".
- Recharge amounts (damage, fuel, excess mileage) are shown in EUR because the brief asks for a running total recovered. Rental rates and pricing are never shown.
- Registrations use non-breaking hyphens so they never wrap across lines. Search accepts normal hyphens.
- Tabular figures go on every number through the `.num` class. Registrations are left proportional because Inter's tabular set makes hyphens noticeably wider.
- The nearside diagram shows the vehicle facing left, because the nearside is the left side in Ireland.
- Commits were made locally after each phase. The branch was pushed to GitHub only when you asked. A private claude.ai page hosts the hash-router build (`VITE_HASH_ROUTER=1 npx vite build --base ./ --outDir dist-artifact`) so it can be viewed without running anything.

## Personalised for Martin (after the 27 November call)

- Availability is now the landing screen. It counts off road for mechanical reasons, off road awaiting parts, and idle (not on an agreement), the two metrics Martin asked for.
- "Mechanical" covers VOR vehicles without a parts hold plus live breakdowns. Routine servicing is counted separately so it does not inflate the failure number.
- Seasonality uses 24 months of seeded monthly history (each month against the same month the year before), with workshop holiday weeks shaded, because Martin said staff holidays matter.
- The Keyloop rental record is modelled per vehicle. Where it disagrees with the yard, Reconcile flags it. Opening a job card today moves the record to a maintenance agreement automatically and logs it in Keyloop activity.
- An off-road vehicle with no job card is fixed by opening one, because that also moves the rental record. Returned vehicles still on rent are fixed by closing the agreement, and the days are flagged for credit.
- Service actions (overdue on rent, due while idle) are listed on Reconcile as opportunities. They are left out of the headline "records to fix" count so that number stays about Keyloop being wrong.
- How it works describes the three connection routes Alan gave on the call (nightly export, Keyloop API, Snowflake) without promising what Keyloop's API allows. With the nightly export, write-backs become one-click tasks for the hire desk.
- No money figures on the new screens. Idle is shown in vehicles and days.
- No past client example is shown in the demo. A real one should go in Alan's email.

## Second pass for Martin (more depth)

- The demo starts in Phase 1 (nightly export), because that is what can run on day one without Keyloop changes. Phase 2 is one click away and the walkthrough switches to it.
- In Phase 1 the layer never changes Keyloop. People make the fix in Keyloop and tick done, and the next import confirms it. Buttons that stand in for actions in Keyloop (for example "Workshop opens the job card in Keyloop") are labelled as demo controls.
- Keyloop does not move a VOR vehicle off its agreement by itself, so a VOR vehicle with no maintenance agreement reads as "on rent". That is what turns a new job card into a hire desk task in Phase 1.
- "In the yard" is backed by telematics (inside the depot geofence, ignition off, no mileage) and a weekly yard check. The demo assumes trackers are fitted. If some are not, the yard check carries it.
- The exact Keyloop menu paths are not known, so steps are written in plain terms ("open the agreement, check it in, close it") rather than naming screens.
- Expected back is part ETA plus labour left (7.5-hour days) plus QC, rounded to midday or 16:00. Where there is no job card, the dealer's estimate is shown and marked as not on a job card.
- Workshop capacity is 12 technicians, 7.5 hours a day at 85% productive, less leave and weekday Irish bank holidays (St Stephen's Day on a Saturday moves to the Monday). Services take 2.5 hours, 13-week inspections 1.5 hours, other compliance checks an hour each.
- Demand for the next 8 weeks is today's on-hire count scaled by last year's utilisation for that month. Parcel and retail types get a small extra uplift at the peak.
