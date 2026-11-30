# Vaani Vantena — Setup & Pilot Guide

## Quick Start (Seeded Demo Flows)
1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment variables** (optional for local seeded flows; required for live Gemini AI & fixed staff PIN):
   - Copy `.env.example` to `.env` (or configure in **Settings > Secrets**):
     - `GEMINI_API_KEY`: Enables live server-side Gemini speech transcription (`gemini-3.5-transcribe`), multilingual translation (`gemini-4-hydrogen`), and TTS (`gemini-3.8-flash-lite-tts`).
     - `STAFF_DEMO_PIN`: Optional numeric PIN (4–8 digits) protecting **Staff Updates**. If omitted in preview, **Staff Updates** renders a one-time server-hashed prototype PIN setup form.
3. **Run development server** (runs Express API + Vite frontend on port 3000):
   ```bash
   npm run dev
   ```
4. **Run automated unit & security rules tests**:
   ```bash
   npm test
   npx tsx --test firestore.rules.test.ts
   ```
5. **Production build & start**:
   ```bash
   npm run build
   npm start
   ```

## Seeded Test Flows Included
- **Multilingual & Mixed Speech**: Try *"River Hostel with two bags"*, *"दो बैग के साथ रिवर हॉस्टल"*, *"రెండు బ్యాగులతో రివర్ హాస్టల్"*, or *"River hostel do bag ke saath, sasta wala chahiye"* via typing or **Voice Simulation (Developer Transcript Testing)**.
- **Ambiguity & Noise Recovery**: Try *"Take me to Gandhi"* (shows 3 landmarks) or *"[noise] ??? with two bags"* (retains 2 bags and asks only destination).
- **Transport Comparison & Maps**: Seeded Bus (₹30, 10m wait, 400m walk), Auto (₹150, 5m wait, 100m walk), Cab (₹220, 8m wait, 50m walk), destination-based Train Platform search, Local Providers directory, and Terminal Map with Water Points, Toilets, and Stalls.
- **Continue on Mobile (QR) & Print Slip**: Generates 30-minute expiring HTTPS QR handoff links (excluding transcripts/audio/payments), supports **Delete Shared Journey**, **End Kiosk Session** (preserves QR), expiry check, and script-deduplicated compact print slips marked invalid for travel.
- **Supermarket Guide & Shop Staff Handoff**: Search *"Washing liquid below ₹200"* or descriptions like *"soap for washing clothes"* to view 2 stocked matches, 1 unavailable product, unverified stock notices, store floor map, and preserved product handoff into **Conversation Help**.
- **Protected Staff Updates**: Open **Staff Updates (Prototype Protection)** in the footer, claim/enter the server-checked PIN, and publish fare, train platform, or stock changes to see them reflected immediately in subsequent traveller answers.
