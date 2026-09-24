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
