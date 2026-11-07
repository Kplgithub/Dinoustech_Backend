# DinousTech Backend

A modular Node.js / Express backend service powering DinousTech services, including the Admin Panel, Public API, and Employee API.

---

## 🏗️ Architecture & Services

The application consists of three primary services managed through PM2:

| Service | Entry File | Default Port | Description |
| :--- | :--- | :--- | :--- |
| **Admin Panel** | `index.js` | `7000` | Administrative dashboard & management |
| **Public API** | `api.js` | `7001` | Public endpoints, website features & views |
| **Employee API** | `server.js` | `5555` | Employee portal endpoints & `/health` check |

---

## 🚀 Getting Started

### Prerequisites

- **Node.js**: v18+ (v20+ recommended)
- **MongoDB**: Connection URI configured in environment
- **Redis**: Required for caching & background operations

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/Kplgithub/Dinoustech_Backend.git
   cd Dinoustech_Backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Setup environment variables:
   ```bash
   cp .env.example .env
   ```
   *Edit `.env` with your actual database URLs and API keys.*

---

## 🛠️ Available Scripts

### Development

```bash
# Run Admin Panel with nodemon
npm run dev

# Run Public API with nodemon
npm run start

# Run Employee API with nodemon
npm run employee

# Run syntax check / test
npm test
```

### Production with PM2

The project includes an `ecosystem.config.js` to manage all three backend processes together:

```bash
# Start all processes in production mode
npm run pm2:start

# Zero-downtime reload of all processes
npm run pm2:reload

# Stop all processes
npm run pm2:stop

# View consolidated live logs
npm run pm2:logs
```

---

## 🔄 CI/CD Pipeline (GitHub Actions)

An automated CI/CD pipeline is configured in `.github/workflows/deploy.yml`.

### How It Works

1. **Continuous Integration (CI)**:
   - Triggers on every **Pull Request** and **Push** to `main`.
   - Checks out the repository, caches npm dependencies, and runs `npm ci`.
   - Runs syntax validation (`npm test`) on all entry points and `ecosystem.config.js`.
   - Verifies the `.env.example` template exists.

2. **Continuous Deployment (CD)**:
   - Triggers automatically when code is pushed or merged into `main`.
   - Connects securely to your VPS / EC2 server via SSH.
   - Pulls the latest commits from `main`.
   - Installs production dependencies (`npm ci --omit=dev`).
   - Automatically reloads the PM2 services with zero downtime (`pm2 startOrReload ecosystem.config.js --env production`).
   - Saves the PM2 process list (`pm2 save`).

### Required GitHub Repository Secrets

To enable automated CD, navigate to **Settings > Secrets and variables > Actions** in your GitHub repository and add:

| Secret Name | Required | Example / Description |
| :--- | :--- | :--- |
| `SERVER_HOST` | **Yes** | Server IP address or domain (e.g. `13.228.140.21`) |
| `SERVER_USER` | **Yes** | SSH user (e.g. `ubuntu` or `root`) |
| `SERVER_SSH_KEY` | **Yes\*** | Private SSH Key (`-----BEGIN OPENSSH PRIVATE KEY-----...`) |
| `SERVER_PASSWORD`| **Yes\*** | Server password (if using password auth instead of SSH key) |
| `TARGET_DIR` | **Yes** | Destination folder on server (e.g. `/var/www/dinoustech-backend`) |
| `SERVER_PORT` | Optional | SSH port (defaults to `22` if omitted) |

*\* Provide either `SERVER_SSH_KEY` (recommended) or `SERVER_PASSWORD`.*

---

## 🔒 Security Best Practices

- Secret keys, `.env` files, and `firebase-service-account.json` are strictly excluded from git via `.gitignore`.
- Always store production credentials securely on the server in `.env` and never commit them to source control.

## Cold Email Manager

- **Admin panel** (super admin only): sidebar → **Cold Email Manager** (`/cold-email-manager`). Lists every cold-emailed contact with status, date sent and next follow-up; filter by status, search, or "Follow-up due only"; add, edit and delete records; "View email" shows the subject and full text of the email we sent, with an "Open in Gmail" link. The first time the page opens on an empty collection it adds the 7 emails sent on 2026-11-02.
- **API for the daily routine** (API server, `api.js`): set `COLD_EMAIL_API_KEY` in `.env` (random string, min 24 chars) and send it as `x-api-key` (or `Authorization: Bearer <key>`). Without the key set, the API answers 503.
  - `GET /cold-email/records?status=Sent&due=1&email=a@b.com` — list records.
  - `POST /cold-email/records` with `{ "records": [ { "company": "...", "contact": "...", "email": "...", "status": "Sent", "step": "E1", "sent_on": "2026-11-02", "next_date": "2026-11-05", "subject": "...", "emailBody": "...", "gmailLink": "https://mail.google.com/...", "notes": "..." } ] }` — creates new emails, updates existing ones (matched by email; only the fields sent are changed). Max 200 per call.
  - Statuses: Draft, Sent, Follow-up 1, Follow-up 2, Follow-up 3, Replied, Meeting Booked (also accepts "Call booked"), Not Interested, Bounced.
- **Gmail sync** (no Claude or API key needed): the API server reads kapil@dinoustech.com's Gmail (read-only) every hour at :17 and adds every sent email to the Cold Email Manager; a reply marks it Replied (bounce: Bounced). It never moves Replied / Meeting Booked / Not Interested / Bounced back, and never overwrites a reply note someone wrote.
  - Setup once: Google Cloud console → enable **Gmail API** → OAuth consent screen (Internal) → Credentials → OAuth client ID, type **Web application**, redirect URI `https://dinoustechadmin.dinoustech.com/gmail-oauth-callback`. Save the client ID and secret as GitHub secrets `GMAIL_CLIENT_ID` and `GMAIL_CLIENT_SECRET` (the deploy writes them to `.env`), deploy, then click **Connect Gmail** on the Cold Email Manager page and sign in as kapil@dinoustech.com. The first sync imports everything sent since `GMAIL_SYNC_START` (default 2026/10/18).
  - Optional `.env`: `GMAIL_SYNC_USER`, `GMAIL_SYNC_START`, `GMAIL_SYNC_SKIP_DOMAINS` (default `dinoustech.com,mycareersolution.com`), `ADMIN_URL`.
