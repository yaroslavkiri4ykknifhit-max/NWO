# Mentorship workspace

Member page: `/mentorship/cabinet/`. Owner page: `/mentorship/admin/`.

Use the **existing NWO mentorship Apps Script project owned by yaroslav.paraonov@gmail.com**, not another connected Google account. Keep the existing private Script Properties, spreadsheet and web-app URL. The checkout and receipt flow remain available.

## Deployment

1. Combine `mentorship-apps-script.js` and `mentorship-booking.gs` into Code.gs, or keep them as two files in the same project. Do not include a second `doPost` handler.
2. Run `setupMentorshipWorkspace` in the editor once. It creates three private tabs and enables the workspace. It creates no availability, real members, access codes or reservations.
3. Optional: run `testMentorshipWorkspace`. It uses isolated temporary sheets and removes only those sheets on completion. No real user data or availability is touched, no login codes are emailed.
4. Update the **existing** web-app deployment to a new version. Keep execution as the owner and its existing access configuration. Do not create another deployment URL or make the underlying spreadsheet public.
5. Publish the Next.js export to GitHub Pages. The public API URL is reused from `lib/mentorship.ts`.

## Owner workflow

1. Open the admin page. Request a one-time login code; it goes only to `yaroslav.paraonov@gmail.com`. Six-digit codes expire in ten minutes, allow six attempts and are consumed after successful use. There are per-window and daily request limits.
2. In **Участники и коды**, add a name, optional Telegram and access end date. Copy the personal code or the prepared message and send it to the participant yourself. Plaintext access codes are shown once, never stored in the database, URLs, frontend source or logs. Reissue a code if lost.
3. In **Открыть время**, choose a Minsk date or inclusive date range, daily time window, call duration and optional break. If the end time is earlier than the start time, the window ends on the following day (21:00–00:00 means evening to midnight). A range repeats this window each day, including the final date. Batches are limited to 31 days and 512 slots. An optional HTTPS meeting link can be added now or later. The preview shows how many slots will be created. Overlapping times are rejected.
4. View booked names, Telegram contacts and call topics in the schedule. Add meeting links, reschedule to free times or cancel a reservation. Tell the participant about an owner-initiated change in Telegram; the cabinet itself updates automatically.

No calendar dates are pre-published on behalf of the owner. Students cannot create availability or see other members' names, topics, contacts or meeting links.

## Member workflow

Enter the personal code. Select a date (first available day is preselected), tap a free time and confirm. A topic is optional. The personal booking shows time in Minsk and also the browser's local zone when different. The member can download an `.ics` calendar event, open the meeting link, move to another free time or cancel before the call starts. Only one upcoming booking is allowed; after a call finishes, the next can be booked.

A new booking must start at least 15 minutes in the future and before membership expiry. A failed reschedule keeps the existing booking. Revoking access does not automatically cancel existing bookings; manage them separately in the schedule.

## Storage and authorization

- `MentorshipMembers`: member identity, code HMAC, access state/expiry and session version.
- `MentorshipSlots`: UTC intervals, open/closed state and private meeting URLs.
- `MentorshipBookings`: member and slot IDs, topic, status, version and bounded operation history.
- Records are JSON string cells, so user-entered names do not become spreadsheet formulas.
- Every API action validates server-signed role/session state. Sessions last 12 hours and are stored in sessionStorage. Member revocation, expiry or code rotation invalidates existing member sessions. Set `MB_ADMIN_VERSION` to a new value in private Script Properties to revoke owner sessions.
- All reservation/cancellation/availability/member mutations run under the same ScriptLock. A reschedule changes the slot ID in one booking row, rather than cancelling and creating separate records. Repeated request IDs do not create duplicate reservations.
- The static login page and admin UI can be downloaded publicly; all protected data and operations remain server-authorized. `noindex` is only a search-engine preference, never an access-control mechanism.
- Members see only occupancy and their own current booking. Meeting URLs are disclosed only to the booked member and owner.
- Administrative data requests are read-only. No automatic emails or Telegram messages are sent to participants. The owner login code is the only new email flow.
- Keep private sheets private. Review personal data and cancelled booking retention under the provider's existing data policy; never publish or export the member list to public files.

Checks: `node --test scripts/tests/mentorship-*.test.cjs`, `pnpm exec tsc --noEmit`, `pnpm build`.
