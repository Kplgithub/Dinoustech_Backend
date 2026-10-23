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
