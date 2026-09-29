# TickerAI — Mobile Event Platform (PRD)

## Original Problem Statement
"Build a mobile version of my TickerAI event platform. Use the existing database and backend from my recent Oauth Integration 11 job. Keep the Red and Black branding and optimize for phones."

Note: The referenced "Oauth Integration 11" backend/database was NOT present in this workspace (empty `test_database`, template server.py). A full TickerAI backend + MongoDB schema was built fresh with the requested feature set.

## Architecture
- Frontend: Expo (SDK 57) + expo-router, React Native, @tanstack/react-query, react-native-keyboard-controller, @gorhom/bottom-sheet, phosphor-react-native, react-native-qrcode-svg, expo-image.
- Backend: FastAPI (`/api` prefix) + Motor/MongoDB.
- Auth: Email/Password (bcrypt + 7-day Bearer session tokens) AND Emergent-managed Google OAuth (POST /api/auth/session).
- AI: Emergent LLM key (OpenAI gpt-5.4) for recommendations + chat assistant.
- Design: Brutalist Mobile LIGHT — red (#E50000) + black on white, 0px radius, 1.5pt borders, Space Grotesk (display) + JetBrains Mono (metadata). Tokens in `/app/frontend/src/theme.ts`.

## User Personas
- Event-goer: discovers concerts/tech/sports/arts/comedy/food events, buys tickets, keeps them in a wallet.
- Explorer: uses AI chat + personalized recommendations to find niche events fast.

## Core Requirements (static)
- Browse & search events, filter by category.
- Event details + reserve/buy tickets (quantity, section).
- My Tickets wallet with scannable QR codes.
- Auth: Google OAuth + email/password.
- AI event recommendations + conversational AI assistant.
- Light theme, red & black branding, phone-optimized.

## Implemented (2026-06)
- [x] Backend: auth (register/login/me/logout/session/interests), events (list/search/filter/detail/categories), tickets (reserve/list), AI (recommendations/chat). 12 seeded events + startup indexes.
- [x] Auth gate in root layout (loading / authenticated / unauthenticated).
- [x] Login screen: sign in / sign up tabs + Google button.
- [x] Discover tab: sticky search + category chips, AI "For You" picks strip, event feed.
- [x] Event detail: hero, info, sticky GET TICKETS CTA, checkout bottom sheet (section + quantity).
- [x] My Tickets wallet with QR codes + empty state.
- [x] Ticker AI chat tab with quick prompts + inline event suggestions.
- [x] Profile: interests editor (personalizes AI picks), sign out.
- [x] Tested: 21/21 backend pytest + full frontend E2E, all green.

## UI Sync to web app "Eventra" (2026-06)
- Source of truth: https://eventverse.raybotixdigital.online/ (brand "Eventra").
- [x] Rebranded TickerAI → Eventra across app.
- [x] Replaced brutalist theme with Eventra soft-modern LIGHT theme: bg #FAFAFA, surface #FFFFFF, text #0A0A0B, brand red #E63746, rounded corners (8–20px, pill buttons), light borders.
- [x] Fonts swapped to match web: Clash Display (headings) + Satoshi (body), loaded via expo-font from Fontshare TTFs.
- [x] Currency changed to INR (₹), "₹X onwards" pricing, Indian cities seed data (v2), featured flag + ratings.
- [x] EventCard redesigned to web parity: rounded card, Featured badge, heart(favorite)+share circular buttons, date/city with icons, ₹ price, star rating.
- [x] NEW favorites feature: backend GET /api/favorites + POST /api/events/{id}/favorite (users.favorites); heart toggle on cards + event detail; Profile "Saved" stat.
- [x] All screens re-skinned (login, discover, ask AI, tickets, profile, event detail) + tab bar.
- [x] Tested: 26/26 backend pytest + full frontend E2E (incl. favorites), all green.

## Native redesign to reference image (2026-09)
- Source: user-provided 3-screen native concept (Discover/Home, Event details, Booking).
- [x] Restructured bottom tabs to Home / Explore / Tickets / Profile; AI assistant moved to a pushed screen (/assistant) accessed from Explore's "Ask Eventra AI" banner.
- [x] New Home screen: Eventra logo + location selector (city modal, filters feed), search bar, category chips (active = red), "Make tonight a memory." headline, full-bleed hero card with floating red arrow, "Weekend picks" 2-col grid, heart favorites.
- [x] Refined Event details: circular back/heart/share, Eventra watermark, category+tag chips, date/venue rows, About, "Good to know" 4-icon row, sticky "Select tickets" → Booking.
- [x] New full Booking screen: event summary, date dropdown, General/VIP ticket steppers, live Price details (subtotal + ₹50 fees + total), Apply coupon, attendee name + mobile (+91), sticky "Continue to payment · ₹total".
- [x] Backend: GET /api/cities, city filter on /api/events, POST /api/events/{id}/book (creates ticket, computes subtotal/fees/total).
- [x] Tested: 34/34 backend pytest + full frontend E2E, all green.

## Auth + Dashboard redesign to reference image (2026-09)
- Source: user-provided 3-screen concept (Login, Sign Up, Dashboard).
- [x] Added editorial serif (Fraunces) for hero headlines; kept Clash Display (section titles) + Satoshi (body).
- [x] New Login: Mobile OTP + Email toggle (segmented), +91 field, "Send OTP" → inline OTP verify, "Continue with Google", "Create account" link.
- [x] New Sign Up screen: brand banner (garba image + "More events, brighter tomorrows" script), full name + mobile (+91) + email + Terms checkbox, OTP-based account creation, Google.
- [x] Profile tab rebuilt as Dashboard: greeting + avatar + notification bell, "Events bring people closer" blush banner, 3 stat cards (Upcoming events / My tickets / ₹Wallet), Next event card, Quick actions (My bookings, Saved events, Payments, Help), interests editor + sign out.
- [x] New /saved screen for favorited events (Quick action).
- [x] Backend: mobile OTP auth — POST /api/auth/otp/request + /verify (secure hashed code, 5-min expiry, attempt + 30s rate limits). Dev mode returns code (no SMS provider); auto-uses Twilio when TWILIO_* env set. Users gain mobile + wallet_balance (default ₹1500).
- [x] Tested: 39/39 backend pytest + full frontend E2E, all green.

## Rebrand to EventVexa (2026-09)
- [x] App display name → "EventVexa" (app.json) and all in-app "Eventra" text → "EventVexa".
- [x] Generated new app icon, Android adaptive icon, splash image, and favicon from the EventVexa "EV" logo (navy + purple→orange gradient) on white; splash + adaptive backgrounds set to #FFFFFF.
- [x] Verified: web title = EventVexa, login wordmark + copy updated. Icon/splash render on device builds.
- Note: in-app logo mark still uses the existing red ticket glyph; only name/icon/splash were rebranded per request.

## Backlog / Remaining
- P1: Save/favorite events; filter by city/date.
- P1: Ticket transfer / add-to-wallet (Apple/Google Wallet — needs native build).
- P2: Streaming AI chat responses (SSE) for token-by-token typing.
- P2: Real payment (Stripe/Razorpay) instead of instant reserve.
- P2: Event sharing / deep links.

## Next Tasks
- Await user feedback on preview; iterate on requested features.

## Branding: app icon everywhere + Razorpay payments (2026-06)
- [x] In-app logo now uses the real EventVexa "EV" app-icon mark (new `src/components/BrandMark.tsx` from `assets/images/ev-mark.png`) on Login, Sign Up (white chip on banner) and Home header — replaced the old ticket-glyph square.
- [x] Splash screen shows the EV app icon centered on white (`assets/images/splash-image.png` regenerated; app.json imageWidth 300, resizeMode contain).
- [x] Razorpay LIVE payments at checkout. Backend: `POST /api/payments/razorpay/order` (server-computed amount from event price: general=price, VIP=price×2, +₹50 fees; creates Razorpay order, stores in `payment_orders`) and `POST /api/payments/razorpay/verify` (HMAC signature check against server-stored order id, idempotent ticket issue, cross-user blocked). Keys in backend/.env (RAZORPAY_KEY_ID/SECRET). razorpay==2.0.1.
- [x] Frontend booking screen: "Continue to payment" creates an order then opens Razorpay Checkout. Platform-specific `RazorpayCheckout` — web uses hosted checkout.js; native uses react-native-webview (works in Expo Go). Free events (₹0) still use instant `/book`.
- [x] Verified: order creation + live checkout opens from app; verify/idempotency/cross-user/bad-signature paths tested via crafted HMAC (no real charge).
- Note: LIVE keys — real money is charged on completed payments. UPI-intent apps may not launch inside the WebView on device; card/netbanking work. Swap to rzp_test_* keys in backend/.env to test without charges.

## Profile editing + Payment history + Booking confirmation (2026-06)
- [x] **Edit Profile** (`app/profile/edit.tsx`): reached from dashboard (tap avatar or "Edit profile"). Change name, pick city (modal from /api/cities), and upload a profile photo. Photo uses expo-image-picker (with permission handling + Open Settings fallback) and Emergent Object Storage. Backend: `POST /api/auth/profile` (name/city), `POST /api/auth/avatar` (multipart → object storage, stores storage path on user.picture), `GET /api/files/{path}` (auth via Bearer or ?token=, ownership-checked). Added `city` to user model/user_public. Frontend `resolveImageUrl()` builds the token'd file URL (Google avatars stay full https).
- [x] **Payment History** (`app/payments.tsx`): dashboard Quick action "Payments". `GET /api/payments/history` returns purchases (amount, date, method Razorpay/Free, qty) + total_spent. Shows total-spent summary card + list; empty state otherwise.
- [x] **Booking Confirmation** (`app/confirmation/[id].tsx`): after a successful payment/verify (or free book), booking navigates to `/confirmation/{ticket_id}`. Shows animated success check, event hero, QR code, tickets/qty/amount, and "View my tickets" / "Back to home". Backend `GET /api/tickets/{ticket_id}` (owner-only).
- [x] AuthContext gained `updateProfile` + `uploadAvatar`; client gained `uploadFile` + `resolveImageUrl`. app.json: photo-library permission strings (iOS NSPhotoLibraryUsageDescription, Android READ_MEDIA_IMAGES). expo-image-picker installed.
- [x] Tested: 61/61 backend pytest + frontend E2E (profile edit+persist, payments empty→populated, confirmation screen). Razorpay checkout only opened, never charged (live keys).

## Final logo + gradient + dark splash + ticket download (2026-06)
- [x] New master EventVexa logo applied. Generated transparent PNGs from it: `ev-logo-full.png` (mark + wordmark) and `ev-mark.png` (mark only), background keyed out.
- [x] `BrandMark` now supports `variant="full"|"mark"`. Login uses the full logo; Home header + Sign Up use the mark. All transparent.
- [x] Splash: light `splash-image.png` (logo on white) + NEW dark variant `splash-dark.png` (dark indigo bg #110D26, colored mark, WHITE "EventVexa" wordmark) wired via expo-splash-screen `dark` config for night mode.
- [x] Primary buttons now use the purple→orange brand gradient (LinearGradient absolute-fill with pointerEvents="none" so taps still fire — verified no tap regression). Accent stays orange.
- [x] **Download Ticket**: confirmation screen has "Save / share ticket" — captures the ticket card via react-native-view-shot; native shares via expo-sharing, web downloads a PNG. Installed react-native-view-shot, expo-sharing, expo-media-library.

## Cinematic auth screens (2026-06)
- [x] Login & Sign Up redesigned onto a full-screen cinematic Garba image (`assets/images/garba-bg.jpg`) with a subtle baked-in horizontal motion blur (sense of dance) + a dark-indigo vertical gradient overlay (`AuthBackground` component) for readability.
- [x] Fields restyled as glass (translucent white, white text, light placeholders); logo = EV mark + white "EventVexa" wordmark; Google button stays solid white/sharp.
- [x] Primary CTAs (Send OTP / Create account) keep the purple→orange logo gradient; verified taps still fire on the image background.

## Migration to eventvexa.com backend + organizer role (2026-06) — IN PROGRESS
- Decision: mobile will call the eventvexa.com API directly (skip mobile FastAPI). Base API = https://eventvexa.com/api. Auth = Bearer token.
- API discovered (from web bundle): auth `/api/auth/login`, `/auth/register`, `/auth/google` (POST {code, redirect_uri, role} → {token, user}), `/auth/mobile/request|verify`, `/auth/me`; data `/api/events` (schema: id, banner, images, city/cities, genre/category, min_price, is_free, date/dates, capacity, sold, rating…), `/api/cities`; organizer suite `/api/organizer/dashboard|events|attendees|analytics|coupons|checkin…` (all 401 without Bearer). Google uses auth-code flow, web client_id `40709551994-…`, redirect_uri `<origin>/auth/google`.
- [x] Added `role` ("user"|"organizer") to app `AppUser` type and backend User model + user_public (additive, safe).
- Plan: Phase 1 = point mobile to eventvexa.com + role-gated Organizer dashboard (events/attendees/counts) + all auth (Google/OTP/email) on eventvexa.com; Phase 2 = migrate consumer screens (booking, tickets, favorites) to the new schema.
- BLOCKERS (waiting on user): (1) mobile Google client_id + backend configured to accept it (they'll update backend to accept a new mobile client's secret) — client_id NOT yet provided; (2) CORS not yet enabled for the preview origin and no test organizer login/token yet (needed to test in web preview). Base-swap NOT started to avoid breaking the working app before it can be tested.
- Organizer create-event form: minimal fields (title, category, city, venue, date, price/capacity) per user.

### Phase 1 migration IMPLEMENTED (2026-06, verification pending CORS + org creds)
- API base repointed to eventvexa.com via `EXPO_PUBLIC_VEXA_API=https://eventvexa.com` (client.ts BASE prefers it; still `${BASE}/api${path}`).
- Auth rewired to eventvexa (src/context/AuthContext.tsx): login `{email,password}`→`{token,user}`; mobile OTP `/auth/mobile/request`+`/auth/mobile/verify` (existing users); `/auth/me`; token field = `token`; `mapUser()` maps id/name/avatar/mobile/role. Logout is client-side. Role values: customer/organizer/admin.
- Google login guarded (throws friendly msg) until backend accepts `{id_token}` (currently `/auth/google` requires `code`). Register kept but backend returns 500 (pending their fix).
- Role routing in app/_layout AuthGate: organizer → `/organizer`, else `/(tabs)`; organizer route group added.
- Organizer screens built: app/organizer/{_layout,index(dashboard),events,attendees}.tsx using `/organizer/dashboard|events|attendees` (defensive rendering for unknown shapes).
- Event browsing migrated to eventvexa schema via src/api/adapters.ts `vexaEventToItem` (home, explore, event/[id], booking/[id]). List = `{events,count}`; detail returned unwrapped.
- Consumer Phase-2 features (booking POST, tickets, favorites, wallet, payments, profile edit, ai) still call old paths that don't exist on eventvexa → they show graceful error/empty states until Phase 2 migration.
- App boots clean; login renders. NOT yet E2E-verified (CORS for preview not enabled; no organizer account provided).
- PENDING USER: (1) enable CORS for preview origin; (2) organizer test email/password (or Bearer); (3) fix /auth/register 500; (4) deploy id_token support on /auth/google. Also: the Play demo account demo@eventvexa.app was seeded on the OLD backend — needs to exist on eventvexa now (create once register is fixed).

### Phase 1 FINALIZED (2026-06 later)
- Backend fixes confirmed via curl: register works (returns dev_otp), verify-email-otp returns {token,user}, /auth/google accepts {id_token} (verifies server-side), /auth/me shape = {id,email,role,name,first_name,last_name,mobile,email_verified,...}.
- Wired Google ID-token login: src/hooks/useGoogleSignIn.ts (expo-auth-session Google.useIdTokenAuthRequest, clientId EXPO_PUBLIC_GOOGLE_CLIENT_ID=40709551994-5pg27a68fknsnig9p4d4lniubqndiaan...), AuthContext.loginGoogleIdToken → POST /auth/google {id_token, role}. Login & Signup use the hook. NOTE: real Google sign-in needs a dev/prod build (Expo Go/web can't complete native Google).
- Email register+verify + mobile OTP + email login all wired to eventvexa; verified server-side.
- Created + email-verified eventvexa accounts: demo@eventvexa.app/EventVexa@2026 (Play reviewer), mobiletest@eventvexa.app/Test@1234.
- Added /api/health readiness endpoint to THIS project's backend (server.py) → {status, checks:{database,object_storage,razorpay}, timestamp}. Verified 200.
- BLOCKER (still): CORS. Browser fetch from preview origin returns "Failed to fetch".

### Phase 2 consumer migration + organizer tools (2026-06)
- Consumer screens fully migrated to eventvexa.com schema:
  - Booking (`booking/[id].tsx`): real occurrences + ticket categories with steppers, live server quote via `POST /bookings/quote` (subtotal/discount/convenience_fee/gst/total + earn points), coupon apply, "use reward points" toggle. Checkout: `POST /payments/order` → free/instant `POST /bookings` OR Razorpay checkout → `POST /bookings {...payload, razorpay_*}`. Navigates to `/confirmation/{booking.id}`.
  - Tickets wallet (`(tabs)/tickets.tsx`): `GET /tickets`; renders server QR PNG (`ticket.qr` data-uri) via <Image>, code, category, holder.
  - Confirmation (`confirmation/[id].tsx`): `GET /bookings/{id}`; booking summary + first ticket QR + save/share.
  - Payments (`payments.tsx`): derived from `GET /bookings` (total spent, method Razorpay/Free/Card, status).
  - Favorites/Saved (`useFavorites`): `GET /me/likes` + toggle `POST /events/{id}/like`.
  - Home/Explore: categories via `GET /genres` (mapped), cities via `GET /cities` (array of {id,name}), event filter param is `genre` (not category) + `q`/`city`.
  - Profile edit (`profile/edit.tsx`): name only → `PUT /account/profile {first_name,last_name}`. (eventvexa exposes no avatar upload / city field / interests API, so photo+city+interests+AI recommendations were removed to avoid dead controls.) Dashboard stat "Rewards points" from `rewards_balance`.
  - AuthContext: `updateProfile` → PUT /account/profile; mapUser adds first/last name + rewards_balance; removed uploadAvatar/updateInterests.
- Organizer tools added:
  - Create event (`organizer/create.tsx`): POST /organizer/events (draft) → PUT details (occurrence + ticket category, genre/city pickers, free toggle) → submit-review → publish. Verified end-to-end via curl.
  - Coupons (`organizer/coupons/[id].tsx`): list `GET /organizer/events/{id}/coupons`, create `POST .../coupons` ({code,discount_type,value,usage_limit...}), delete via `DELETE /organizer/coupons/{couponId}` (fetch, since client has get/post/put only).
  - Check-in (`organizer/checkin/[id].tsx`): `GET /organizer/events/{id}/checkin-info` → shows check-in code + PIN + checkpoints (share with gate staff; full scanner is separate native feature).
  - Events list gained a Create button + per-event Coupons/Check-in actions; dashboard gained a Create link.
- NOTE: `/categories` and `/recommendations` do NOT exist on eventvexa (use /genres). Legacy `assistant.tsx` AI chat still hits old paths (not migrated; out of scope).

### Google sign-in fix for native builds (2026-06)
- ROOT CAUSE: `useGoogleSignIn.ts` passed the single WEB client id as androidClientId/iosClientId to expo-auth-session — a web client can't authorize a native build, so Google login only worked on web/Expo Go and failed on the compiled APK/IPA.
- FIX: switched to `@react-native-google-signin/google-signin@16.1.5`. `useGoogleSignIn.ts` (native) calls `GoogleSignin.configure({ webClientId, iosClientId? })` then `signIn()` and returns the ID token to `loginGoogleIdToken` → `POST /auth/google {id_token}`. Because `webClientId` = the existing web client (EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, same value as EXPO_PUBLIC_GOOGLE_CLIENT_ID), the id_token audience stays the web client id, so eventvexa.com's /auth/google needs NO change.
- `useGoogleSignIn.web.ts` added so the web bundle never imports the native module (web button throws a friendly "use the installed app" message). Interface unchanged: `{ promptAsync, ready }`.
- app.json: installer added the `@react-native-google-signin/google-signin` config plugin. For iOS builds it also needs `iosUrlScheme` (reversed iOS client id) — pending user's iOS client.
- USER ACTION REQUIRED (native-only; needs a fresh build):
  1. Google Cloud Console (same project as web client 40709551994-…): create an **Android** OAuth client with package `com.emergent.tickerphoneapp.a3laqn` + the build's signing SHA-1 (from Emergent build / Play App Signing). No android client id goes in code — its existence + SHA-1 is what enables Google. USER-PROVIDED SHA-1: `5D:07:28:47:F4:26:19:33:EA:87:44:E2:76:43:F1:54:6B:AD:D0:0F`.
  2. (iOS) create an **iOS** OAuth client with the same bundle id; set `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` and add `iosUrlScheme` (reversed iOS client id) to the config plugin in app.json.
  3. Publish/redeploy and generate a NEW build. Cannot be tested in Expo Go / web preview.
- DEBUG (2026-06): user reports account picker appears then error right after choosing an account on a NEW build with a saved Android OAuth client. This pattern = Google `DEVELOPER_ERROR (code 10)` → the installed APK's signing SHA-1 does not match the SHA-1 registered on the Android OAuth client (user side-loads a direct APK and was unsure which SHA-1 is correct). Fix: register the APK's ACTUAL signing SHA-1 (`keytool -printcert -jarfile app.apk` or `apksigner verify --print-certs app.apk`); Google allows adding multiple fingerprints to one Android client. Added error surfacing in `login.tsx`/`signup.tsx` google() so the on-screen toast now shows the exact code/message (e.g. `[DEVELOPER_ERROR]`) — rebuild to see it. (Less likely: if toast says idToken/null → EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID not inlined in the build.)

### Branded animated splash + wallet/organizer/AI enhancements (2026-06) — iteration_10 PASS

- Animated launch splash (`src/components/AnimatedSplash.tsx`, mounted in `app/_layout.tsx` over AuthGate; native splash held via expo-splash-screen preventAutoHide→hide on fontsLoaded): white screen with EV icon fade-in + scale 0.8→1, "EventVexa" wordmark slide-up, subtle light-grey Ticket + MusicNotes corner silhouettes (~6% opacity), bottom tagline "THE APEX OF EVENT DISCOVERY" (Satoshi, letter-spaced), then 500ms fade-out revealing the dark indigo login. Static native splash set to contain + imageWidth 200 for generous horizontal padding (app.json).
- Wallet Event Reminders (`(tabs)/tickets.tsx`): per-ticket badge from show_date/time — "In X days" / "In Xh" / "Starting soon" (<3h, filled) / "Ended".
- Wallet Ticket Share: "Send to a friend" opens a modal rendering the ticket (QR image + details) captured via react-native-view-shot → expo-sharing (native share sheet / web PNG download). No new deps.
- Organizer Coupon Share (`organizer/coupons/[id].tsx`): ShareNetwork button per coupon → RN Share.share with code + discount message (WhatsApp/any). Web no-ops silently.
- Splash-on-return: full intro plays only on the first launch each day; repeat opens the same day get a shortened ~0.7s replay. Gated via AsyncStorage key `ev_splash_day` (YYYY-MM-DD) read in `app/_layout.tsx`; `AnimatedSplash` takes a `mode="full"|"short"` prop. Native splash is held until fonts + mode are resolved to avoid a flash.



- CORS fixed by client; browser fetch to eventvexa.com now 200 (events, login, me, organizer/*).
- testing_agent 6/6 GREEN: customer email login → tabs with real events; organizer login → role-gated /organizer dashboard (Events=12, Tickets sold=6912, Fill rate=40%), My events (12), Attendees (real names); logout; Google button initiates flow (native completion only on device build); no CORS errors.
- Fixed dashboard revenue "₹0" display (was showing "Free"). Provided accounts stored in test_credentials.md.
- Google native sign-in completes only on a real device / APK build (not Expo Go / web preview) — backend id_token path verified. API responses include access-control-allow-credentials:true + allow-methods/headers but NO access-control-allow-origin for https://ticker-phone-app.preview.emergentagent.com, and OPTIONS preflight returns 400. Fix needed on eventvexa: add that exact origin to allow_origins (can't use * with credentials) and make OPTIONS return 200/204 with ACAO. Until then, in-app (web) E2E can't be verified; native build has no CORS.
