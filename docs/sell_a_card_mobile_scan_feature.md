# Feature Specification: Mobile Card Scanning for “Sell a Card” Search

## Overview
Add a **Scan Card** option to the existing **Sell a Card** search feature. Sellers should be able to use their phone camera to photograph a trading card, identify it, and populate the Sell a Card search with likely matches. When sellers are using the website on a desktop, they should also be able to connect their phone using a QR code and send photos directly into the active desktop session.

## Goals
- Make finding a card faster than manually typing its name, set, number, and year.
- Support iPhone and Android browsers without requiring a separate app.
- Work both when the seller is already on a phone and when the seller is using a desktop computer.
- Keep the seller in control: **never select a card or create a listing without confirmation**.

## Entry Point
On the existing **Sell a Card** search screen, add a prominent **📷 Scan Card** button next to the text search field. Preserve the existing manual search experience.

Suggested labels:
- **Scan Card** — primary camera action.
- **Upload Photo** — select an existing image.
- **Use Phone Camera** — desktop QR-code action.

## User Flows

### A. Seller is using a phone
1. Seller opens **Sell a Card** and taps **Scan Card**.
2. Website requests the rear camera immediately and displays a card-shaped guide.
3. Seller holds one card inside the guide. After the image is well lit, detailed, and steady for several frames, the site captures the **front** automatically.
4. The system analyzes the image and queues likely matches on the paired seller workspace.
5. Seller removes the card and places another card under the camera; a meaningful scene change rearms automatic capture so the same card is not repeatedly scanned.
6. Up to 12 successfully recognized cards can be queued in one short-lived session. The seller can pause at any time.
7. The seller confirms each exact printing and completes condition, finish, quantity, and listing-photo choices before adding inventory.

### B. Seller is using a desktop and wants to photograph with a phone
1. Seller opens **Sell a Card** on desktop and clicks **Use Phone Camera**.
2. Website generates a **short-lived, single-session QR code** and optional copyable link.
3. Seller scans the code with their phone; a mobile capture page opens, already linked to the desktop session.
4. The rear camera opens automatically. The seller holds a card inside the guide until it is captured, then replaces it with the next card.
5. Desktop receives each recognized card automatically and shows upload/processing progress **without a page refresh**.
6. The website appends suggested matches to a bounded desktop review queue while the phone keeps scanning.
7. Seller selects each correct printing and can add its inventory inline without interrupting the remaining scan queue.

### C. Seller prefers a manual fallback
If camera permission is denied, image analysis fails, or no confident match is found, show **Upload Photo** and **Search Manually**. Keep any entered information and uploaded photos so the seller does not have to start over.

## Functional Requirements

### Camera and image capture
- Support mobile Safari and Chrome, including iOS and Android.
- Request `getUserMedia` on the dedicated phone capture page so the rear-camera preview starts immediately after permission is granted.
- Sample only a low-resolution center crop to detect a detailed, steady card; capture the full-resolution card-shaped crop after five stable samples and require a scene change before rearming.
- Use a standard file input with `accept="image/*"` and `capture="environment"` as the fallback when live camera access is unavailable or denied. Camera behavior varies by browser.
- Allow front and back images, with the front required for scanning.
- Display image previews and allow retakes, deletion, and replacement.
- Compress/resize large images client-side when appropriate while preserving text and card-number readability.
- Show clear guidance: good lighting, card fully in frame, avoid glare, and focus on card number.

### Card identification and search
- Send images to a backend card-recognition service; do not put private API keys in browser code.
- Extract candidate attributes when possible: player/character, card title, brand/manufacturer, set, year, card number, variant/parallel, and grading information.
- Search the **existing Sell a Card card catalog/search API** using extracted attributes.
- Return multiple candidate matches with confidence indicators or match reasons.
- Ask sellers to confirm the exact card, especially parallels, serial-numbered variants, autographs, and graded cards.
- Never silently assume an exact match from a low-confidence scan.
- If recognition is unavailable, support a simpler first version that uploads the photo and lets the seller manually search.

### Desktop-to-phone pairing
- Create a unique pairing session on the server for each desktop request.
- Encode only an opaque, short-lived token/link in the QR code; never embed account credentials or sensitive item data.
- Pair the mobile capture page with the correct desktop session.
- Use WebSockets or Server-Sent Events for live desktop updates, with polling as a fallback.
- Show connection status: **Waiting for Phone → Phone Connected → Uploading → Identifying → Ready**.
- Allow QR-code regeneration and cancellation.
- Expire sessions after a configurable short period (suggested: 10 minutes), invalidate them on cancellation, and bound each session to 12 recognized cards and 32 MB of temporary image data.
- Require appropriate authorization before attaching photos to a seller's account or listing; prevent another user from hijacking a pairing session.

### Sell a Card integration
- Keep the current Sell a Card search and listing process intact.
- Once a match is confirmed, populate existing fields with recognized/catalog data, but leave all fields editable.
- Attach uploaded card images to the draft listing **only after the seller confirms**; allow removal/reordering.
- Clearly distinguish **reference images used for identification** from **listing photos** if the current platform handles them differently.
- Do not automatically publish, price, or submit a card for sale.

## Suggested Interface

**Desktop Sell a Card**

```text
Sell a Card
[ Search for a card by name, set, or number... ] [Search]

[📷 Scan Card]  [📱 Use Phone Camera]  [Upload Photo]

When Use Phone Camera is selected:
+-----------------------------------------+
| Scan this QR code with your phone       |
|                                         |
|               [ QR CODE ]               |
|                                         |
| Waiting for phone...                    |
| [Copy Link] [Cancel]                    |
+-----------------------------------------+

After upload:
[Front photo] [Back photo, optional]
Finding matching cards...
[Possible match 1] [Select]
[Possible match 2] [Select]
[Search Manually]
```

**Mobile Capture Page**

```text
Scan cards hands-free

[Live rear camera with card guide]
[ Hold still — automatic capture progress ]
[ 4 of 12 cards scanned ]

[Capture now] [Choose camera photo] [Finish scanning]
```

## Suggested Technical Architecture

1. **Frontend:** Add scan actions to the existing Sell a Card page and a responsive mobile capture route.
2. **Image storage:** Upload to private object storage using authenticated requests or short-lived signed upload URLs.
3. **Recognition:** Backend service performs image processing/OCR and/or visual card identification.
4. **Catalog matching:** Convert recognized attributes into queries against the existing card-search service.
5. **Pairing service:** Create and manage short-lived desktop/mobile pairing sessions.
6. **Realtime updates:** Notify the desktop when mobile photos arrive and when recognition results are ready.
7. **Draft integration:** Populate the current Sell a Card form after explicit match confirmation.

### Illustrative API Endpoints
These are examples; adapt them to the existing backend conventions.

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/card-scan/sessions` | Create a desktop/mobile pairing session |
| `GET` | `/api/card-scan/sessions/{id}` | Read session status with authorization |
| `POST` | `/api/card-scan/sessions/{id}/photos` | Upload front/back card photos using pairing authorization |
| `POST` | `/api/card-scan/sessions/{id}/identify` | Start card identification |
| `GET` | `/api/card-scan/sessions/{id}/matches` | Fetch suggested catalog matches |
| `POST` | `/api/card-scan/sessions/{id}/confirm` | Confirm selected catalog card |
| `POST` | `/api/card-scan/capture/{token}/next` | Re-arm a paired session for the next card |
| `DELETE` | `/api/card-scan/sessions/{id}` | Cancel/expire session and clean up temporary data |

A mobile-only scan can reuse the same photo-identification pipeline without needing a desktop pairing session.

## Privacy, Security, and Reliability
- Use HTTPS for all capture, upload, and pairing pages.
- Use unpredictable, expiring pairing tokens; rate-limit pairing and uploads.
- Validate file type, actual image content, file size, and upload count on the server.
- Restrict who can view photos, scan results, and listing drafts.
- Delete temporary images after a defined retention window unless the seller explicitly saves them to a listing.
- Avoid storing more personal/device information than necessary.
- Handle network interruptions, expired QR codes, unsupported browsers, camera denial, and recognition timeouts with actionable messages.
- Provide accessible buttons, labels, keyboard support, and progress announcements.

## Implementation Phases

### Phase 1 — Camera capture and upload (MVP)
- Add **Scan Card** and **Upload Photo** to Sell a Card.
- Capture front/back photos on mobile.
- Show previews and attach images to the current draft/search context.
- Keep manual card search available.

### Phase 2 — Scan-to-search recognition
- Identify likely cards from images.
- Query the existing catalog and show possible matches.
- Populate Sell a Card fields after seller confirmation.

### Phase 3 — QR-connected desktop workflow
- Add **Use Phone Camera** and secure QR pairing.
- Sync photos and scan results back to desktop in near real time.
- Add session expiration, reconnect, and retry handling.

## Acceptance Criteria
- [x] A seller on iPhone or Android can open Sell a Card, take a card photo, and preview it.
- [x] A seller can optionally photograph the back and retake either image.
- [x] A seller can upload existing images instead of using the camera.
- [x] A scan produces suggested matches from the existing card catalog when recognition is available.
- [x] A seller must confirm the correct match before fields are populated.
- [x] A desktop seller can scan a QR code and send phone photos to the correct open desktop session.
- [x] The paired phone camera opens immediately, captures a steady card automatically, and rearms after the card is replaced.
- [x] A seller can queue and review multiple cards in one bounded scan session.
- [x] The desktop updates without a manual refresh when photos arrive.
- [x] Expired or unauthorized pairing links cannot access another seller's session.
- [x] Failed scans and denied camera permissions always offer manual search.
- [x] No card is listed or published automatically.

## Open Questions for Development
1. Which framework and backend power the current Sell a Card feature?
2. Does the site already have a card catalog/search API and image-recognition provider?
3. Should uploaded photos become listing photos automatically **after confirmation**, or only be used for identification?
4. Are the cards primarily sports cards, Pokémon/TCG cards, or multiple categories?
5. Should QR phone pairing work only for signed-in sellers or also for guest users?

## Implemented Decisions

1. The feature is implemented in the Next.js 14 `tcg-main` seller inventory finder and its same-origin App Router APIs.
2. Exact-printing suggestions use the existing MTGCubeRec-backed catalog client. `CARD_RECOGNITION_URL` and `CARD_RECOGNITION_API_KEY` optionally connect a server-side OCR/visual provider; seller-entered hints and manual search remain available when it is absent or fails.
3. Scan images are temporary identification references by default. After confirming a match, the seller may explicitly opt in to promote front/back scans to listing photos through the existing object-storage adapter.
4. The current seller catalog is Magic-focused. The recognition response retains general title, brand, year, set, number, variant, and grading attributes so additional catalogs can use the same boundary later.
5. Creating, reading, confirming, and retaining a scan requires the authenticated seller. The paired phone uses only a rate-limited, 256-bit opaque, single-session token that expires after 10 minutes or cancellation. It can upload and identify a bounded batch but cannot read the seller account or confirm/list a card.
6. The paired capture page uses a continuous rear-camera preview, automatic steady-frame capture, scene-change rearming, a manual capture control, and a native camera/file fallback. Browser camera streams require a secure context: production must use HTTPS, while a phone visiting a raw LAN `http://` address uses the fallback picker. Local continuous-camera testing is available through `npm run dev:https`, which generates a localhost/LAN certificate, selects or accepts `TCGREC_DEV_HOST`, configures the phone QR origin, and prints the development CA path that must be installed and trusted on the phone once.
7. A paired session retains at most 12 successful scan results and 32 MB of validated temporary image data. Results and images remain process-private and are deleted on expiry or cancellation.

Pairing state and temporary images are process-private and deleted on expiry or cancellation. Production deployments should use a single TCGRec instance or sticky routing for the 10-minute pairing window. Desktop updates prefer SSE and automatically fall back to polling.

## Definition of Done
The seller can continuously scan several cards from the paired phone page without tapping a shutter for each one, receive a live review queue on the desktop, confirm every exact printing, and add each card to inventory. Manual capture, photo upload, and catalog search remain available fallbacks.
