# PlaySpot PK Web Frontend

Responsive React web app for player and venue-provider workflows. It is a separate application from the React Native frontend and Node.js backend.

## Requirements and commands

- Node.js 22.11 or newer
- npm

```sh
npm install
npm run start
```

Open `http://localhost:5173`. The webpack development server supports browser route fallback and proxies `/api` and `/socket.io` to `http://127.0.0.1:4000`.

```sh
npm run build
```

Webpack writes the production bundle to `dist/`. `npm run` currently exposes `start` and `build`; this project has no separate lint, test or typecheck script.

## Backend setup

For a first local backend setup, use the backend's setup script before starting the web server:

```sh
cd ../FYP_PlaySpot_Node_JS_BE
npm run setup
npm run dev
```

`npm run setup` provisions/configures the local database when needed, applies checked-in migrations, generates Prisma Client, seeds sports and amenities, and verifies access. Review the backend setup guide before using it with an existing or hosted database. After setup, keep the backend running on port `4000` and start this project in another terminal with `npm run start`.

Start the backend from `FYP_PlaySpot_Node_JS_BE` in a separate terminal. Its database and environment setup must be complete before account or data workflows can work. For a production build, set the API base URL (including `/api/v1`) in the shell, for example:

```sh
PLAYSPOT_API_BASE_URL=https://api.example.com/api/v1 npm run build
```

The backend `APP_ORIGINS` setting allows the local web app (`http://localhost:5173` and `http://127.0.0.1:5173`) and React Native development origin (`http://localhost:8081`). The local webpack proxy removes the browser `Origin` header for proxied API requests. If the frontend is opened through a LAN IP, a different port, or a deployed domain, add that exact browser origin (scheme, host and port) to the backend's comma-separated `APP_ORIGINS` value and restart the backend.

## Project structure

- `src/main.jsx` mounts React and the browser router.
- `src/App.jsx` owns public routes, the landing page and lazy page loading.
- `src/auth/` owns browser session restore and role checks.
- `src/services/apiClient.js` owns API envelopes, access-token refresh and JSON/multipart requests; conversation pages also pass its in-memory access token to Socket.IO.
- `src/services/uploads.js` owns payment-receipt validation and the multipart/signed-upload fallback.
- `src/components/` contains the shared workspace shell and UI primitives.
- `src/pages/` contains auth, player discovery/booking/community and activity pages; `src/pages/vendor/` holds separate vendor dashboard, venue, booking, analytics and tournament modules.
- `src/styles/` contains every application stylesheet: base tokens, account shell, discovery, player features, activity, vendor workspace and the shared mobile-parity/dark-appearance rules.
- `webpack.config.js` configures the development server and production build.

The app uses the exported design references in `PlaySpot PK — Web App Design/` for layout and visual direction. The React Native app and backend remain separate projects.

## Authentication and API behavior

The API client expects the backend `{ success, data }` success envelope and `{ success: false, error }` failure envelope. Access tokens remain in memory. A rotating refresh token is stored in tab-scoped `sessionStorage` so the same tab can restore a session after reload; closing the tab ends local restoration. The backend does not issue HttpOnly-cookie sessions, so the refresh token is readable by page JavaScript. Passwords are sent only during login and registration and are not stored by this app. Keep database URLs, JWT secrets, Geoapify keys, storage service keys and payment credentials in the backend environment; never bundle them into this frontend.

Public routes are `/login`, `/register`, `/register/player`, `/register/vendor` and `/forgot-password`. Protected player routes are under `/player/*`; protected vendor routes are under `/vendor/*`; `/profile` is shared by both roles. Client role checks guide navigation only. The backend remains authoritative for access, availability, prices, registration state and payment status.

Forgot-password is a truthful limitation page: the backend does not currently send a reset email or OTP. Vendor accounts stay pending verification until approved; the backend prevents pending providers from publishing venues.

## Player workflows

- `/player/venues` uses `GET /api/v1/venues` for filters and `GET /api/v1/venues/nearby` when the player grants browser location permission or chooses a mapped search area. Nearby results use PostGIS distance ordering and show the returned distance. `/player/map` adds an interactive, tile-backed map with place geocoding, venue markers, draggable map center, radius selection and quick Lahore areas. The manual area flow uses the backend Geoapify geocoder; no Geoapify key is bundled in the web app.
- `/player/venues/:venueId` loads venue details, courts, add-ons, facilities, reviews and a Geoapify-backed tile preview when the venue has coordinates and the backend map service is configured. The preview credits OpenStreetMap and Geoapify. Players can open or resume the venue-vendor conversation from this page.
- Court availability uses `GET /api/v1/courts/:courtId/availability?date=YYYY-MM-DD`; booking creation uses `POST /api/v1/bookings` with server-validated court, time, matching rental add-ons and payment mode. The server calculates the final total.
- Bank-transfer checkout loads the vendor's bank instructions before creating the booking, then holds the slot while the player submits a receipt. The app tries the authenticated multipart receipt route first and falls back to the backend signed-upload/confirm flow when multipart storage is unavailable. The final button opens booking details only after receipt submission; receipt proof remains pending until the vendor reviews it.
- `/player/bookings` and `/player/bookings/:bookingId` use the player's booking APIs. The player can refresh payment status, cancel only eligible future bookings and open the vendor chat from booking details.
- `/player/rooms` filters upcoming public and joined private rooms by sport, visibility, date and search text. `/player/rooms/new` can search venues by area, check a selected court's live date availability, choose an open venue-local slot and show the server-derived group share estimate before room creation. `/player/rooms/:roomId` supports invite-code joining, membership, close/leave, persisted group chat and the backend's per-seat share plan.
- `/player/tournaments` and `/player/tournaments/:tournamentId` display server team counts and registration state. Team registration enforces the exact team size, then supports online checkout, pay-at-venue and bank transfer. Bank details can be shared with teammates through WhatsApp; receipt upload does not claim payment success. Team withdrawal reflects refund-pending state from the backend.
- `/player` is a personalized player home with live sports, popular venues, the next eligible booking, and links into rooms and tournaments. `/settings` switches the browser appearance between light and dark and stores the choice locally; `/profile` retains profile and sports preferences.
- `/player/notifications` has Updates and Chats tabs. Updates use persisted notifications and receive `notification:new` events while the activity page is open; Chats sort by latest message and show server unread counts. Opening a chat or marking a category read updates backend state. `/player/chat/:conversationId` loads persisted history, joins the backend Socket.IO conversation room for live messages, and falls back to REST sending if the socket is unavailable. The development server proxies `/socket.io` to the backend.
- `/player/leaderboards` uses the global leaderboard endpoint and its sport filter.

## Vendor workflows

- `/vendor` shows live vendor venue, court and booking counts with direct links to all operations.
- `/vendor/venues`, `/vendor/venues/new` and `/vendor/venues/:venueId` create and edit venues, sports, facilities, coordinates, courts and opening schedules. Browser geolocation can fill venue latitude/longitude after permission. Publishing remains subject to backend vendor approval.
- Venue photos/video use the backend signed-upload then confirm API. The web app does not label a local preview as uploaded media. Backend storage must be configured for this action to succeed.
- `/vendor/add-ons` manages active rental and sale equipment per venue. Player checkout filters sport-specific items against the selected court.
- `/vendor/availability` displays the backend's live court slots. The backend currently exposes availability reads but no vendor court-block/unblock route, so the page does not claim to create schedule blocks.
- `/vendor/bookings` shows the player/customer name, booking source, court, time and payment status. `/vendor/bookings/new` records a walk-in through the shared availability route; `/vendor/bookings/:bookingId` can complete eligible bookings, record cash and review bank-transfer receipts.
- `/vendor/payment-instructions` saves vendor bank details and returns to the venue list with a success notice. Players use those details for booking and tournament bank transfers.
- `/vendor/reviews` reads feedback for all vendor-owned venues.
- `/vendor/analytics` loads backend bookings, settled revenue and occupancy. The default range is the current month; custom ranges are limited to the vendor registration date through today and at most one calendar year. Daily charts use API response values.
- `/vendor/tournaments` and its create/detail routes reserve owned venue courts, reopen or close registration, review entry payments, open the tournament group chat and save player wins/points. Scores feed the tournament and common leaderboards.
- `/vendor/notifications` provides the same persisted Updates/Chats behavior as the player inbox, with direct-customer and group conversation labels, unread counts and backend read state.

## Current service limits

- Browser push notifications are not enabled. Chat history remains REST-backed; live delivery uses the authenticated Socket.IO connection while a conversation is open.
- Live map tiles and geocoding require `GEOAPIFY_API_KEY` in the backend environment. Browser geolocation also requires user permission and a secure browser context (localhost is allowed for development).
- Safepay hosted checkout needs the backend's sandbox credentials. A development mock is labelled as a simulation and cannot represent a real payment.
- Venue media and private receipt storage require the backend storage provider configuration. Upload failures are shown to the user; the app does not claim a file was saved when storage rejects it.
