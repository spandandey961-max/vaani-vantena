# Submission guide

## Start the application

Install Docker Desktop (or Docker Engine with Compose), then run from this directory:

```sh
docker compose up --build
```

Open **http://localhost:4317**. No API key, npm installation or `.env` file is needed for the main screen. Port 4317 must be free. First-use voice downloads still require internet. Microphones require localhost or HTTPS; an HTTP LAN address on another device does not qualify.

The named volume keeps demo records across restarts. Stop with `docker compose down`. Do not commit `.data` or real `.env` files. The optional variables and the demo staff PIN are documented in `.env.example`. Optional integrations are not connected by default.

Without Docker: install Node.js 22+ and run `node server.mjs`, or double-click `Start-Vaani.cmd` on Windows. `node --test test.mjs` runs the automated checks. `ARCHITECTURE.md` describes components/storage; `MECHANISM.md` explains every voice-processing step; `training/README.md` explains exactly what was trained.

## Upload checklist

1. Extract the ZIP and upload this complete tree, including `Dockerfile`, `docker-compose.yml`, `.dockerignore` and `.env.example`, into your public GitHub repository. Do not upload only the ZIP if judges need to clone and run the project.
2. Confirm Docker startup on a machine with Docker. Docker was not available in the preparation workspace, so actual container execution is not claimed.
3. Record an actual product walkthrough using `submission/DEMO-SCRIPT.md`. Upload it to YouTube as public or unlisted, maximum three minutes. No video recording or YouTube upload is included or claimed.
4. Upload `submission/Vaani-Vantena-Pitch.pdf` as the deck. Its market and commercial model are labelled hypotheses, not established traction or revenue.
5. Complete your theme, state and team member details in the hackathon portal, then enter the GitHub/YouTube links and upload the PDF. Account eligibility and final submission must be checked by you.
6. The live demo is optional. The existing hosted Site is owner-private; do not present that URL as a public demo unless its access has been changed and tested separately.

## Review limits

This is a working prototype with demo inventory and provider handoffs, not live transport aggregation or ticket issuance. The base speech recognizer is pretrained and can misidentify languages. Local MMS voices use a noncommercial licence. The deck documents these dependencies. Confirm attribution/licences and replace those voices before commercial deployment.
