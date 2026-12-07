# Field Attendance — GPS + Selfie (Serverless)

A zero-cost, mobile-first web app for marking and monitoring attendance of field and support-center staff. Staff pick their name, verify their registered mobile number, and punch In/Out with **GPS location and a selfie**. Admins get a live dashboard and CSV export.

Built for a real-world banking-sector rollout (67 staff, 28 districts). This repo contains a cleaned, generic version with no real data.

## Features
- **No app, no passwords** for staff: cascading DCCB → District → Name selection, then mobile-number verification
- **GPS + selfie capture** on every punch (browser camera and geolocation APIs)
- **Modes:** Support Center, Client Visit (with place name), WFH
- **Punch In / Out** with one record per person per day; duplicate punches blocked
- **Admin dashboard:** present, support center, client visits, WFH and absent counts; table with map and selfie links; "no punch yet" list; date picker; CSV download
- **Mobile numbers never reach the browser** — verification happens on the server
- **Free to run:** static page on Netlify/GitHub Pages, backend on Google Apps Script, data in Google Sheets and Drive

## Architecture
```
Phone browser (index.html, vanilla JS)
        │  fetch (JSON over HTTPS)
        ▼
Google Apps Script Web App (Code.gs)
        ├── Google Sheets  → Roster tab, Attendance tab
        └── Google Drive   → selfie images (private folder)
```

## Tech stack
HTML, CSS, vanilla JavaScript (MediaDevices and Geolocation APIs) · Google Apps Script · Google Sheets · Google Drive · Netlify / GitHub Pages

## Setup
1. Create a Google Sheet → **Extensions → Apps Script**, paste `Code.gs`.
2. **Project Settings → Script Properties**, add:
   - `ADMIN_USER`, `ADMIN_PASS` (choose your own)
   - `SELFIE_FOLDER_ID` (the ID of a private Drive folder)
3. Run `authorize()` once and accept the permissions.
4. Import `sample-roster.csv` into the **Roster** tab (File → Import → Replace current sheet).
5. **Deploy → New deployment → Web app** (Execute as: *Me*, Access: *Anyone*). Copy the `/exec` URL.
6. Paste that URL into `index.html` (`const API=...`) and host the file on Netlify or GitHub Pages (HTTPS is required for camera and GPS).

After changing `Code.gs`, always use **Deploy → Manage deployments → Edit → New version**.

## Security notes
- Staff are verified against the roster on the server; the public staff list excludes mobile numbers
- Admin credentials live in Script Properties, not in the page
- Selfies are stored in a private Drive folder; attendance rows are append-only
- Known limitations: no admin lockout after failed attempts, and a person who knows a colleague's name and number could punch for them (the selfie and GPS are logged for review)

## Roadmap
- WFH approval workflow
- Geofence check against office/branch locations
- Roster management screen
- Face matching against a reference photo

## Screenshots
_Add screenshots here (staff screen, selfie punch, admin dashboard)._

## License
MIT
