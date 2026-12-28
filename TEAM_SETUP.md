# AgroSeason — Complete Team Setup Guide (From Scratch)

Welcome! Follow these steps to run **AgroSeason** on your computer.  
> **Note:** This project **does not require any external database setup** (no MongoDB/MySQL installation needed).

---

## Step 1: Install Required Software (One-Time)

Install these tools in order:

1. **Git** — [git-scm.com/downloads](https://git-scm.com/downloads)
2. **Python 3.11** *(recommended for prebuilt ML packages)* — [python.org/downloads](https://www.python.org/downloads/)
   - **Windows important:** Check **"Add python.exe to PATH"** during installation.
3. **Node.js (v18 LTS or newer)** — [nodejs.org](https://nodejs.org/)
4. **pnpm** — After installing Node.js, open a terminal and run:
   ```bash
   npm install -g pnpm
   ```

Verify everything is installed:
```bash
git --version
python --version
node -v
pnpm -v
```

---

## Step 2: Clone the Repository

```bash
git clone <YOUR_GITHUB_REPO_URL>
cd Crop-Prediction-System
```

---

## Step 3: Create Environment Files (`.env`)

Copy the provided `.env.example` files to `.env`:

### 1. `backend/.env`
- **Git Bash / macOS / Linux:** `cp backend/.env.example backend/.env`
- **PowerShell:** `Copy-Item backend\.env.example backend\.env`

It contains:
```env
DEBUG=True
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1
CORS_ALLOW_ALL_ORIGINS=True
```

### 2. `frontend/.env`
- **Git Bash / macOS / Linux:** `cp frontend/.env.example frontend/.env`
- **PowerShell:** `Copy-Item frontend\.env.example frontend\.env`

Then create your own free Clerk Publishable Key:
1. Go to [dashboard.clerk.com](https://dashboard.clerk.com) and create a free account + new application (enable **Email** & **Password** sign-in).
2. Under **API Keys**, copy your **Publishable Key** (`pk_test_...`).
3. *(Optional)* To skip OTP during login while keeping OTP for sign-up & password reset, turn **OFF** *Client Trust* / *Email verification code* under **Multi-factor** in Clerk Dashboard.
4. Open `frontend/.env` and paste your key:
```env
VITE_API_URL=http://localhost:8000/api
VITE_CLERK_PUBLISHABLE_KEY=pk_test_your_own_clerk_publishable_key
```

---

## Step 4: Start the Backend (Terminal 1)

Open your first terminal inside `Crop-Prediction-System`:

```bash
cd backend
python -m venv backend-env
```

Activate the virtual environment:
- **Windows (PowerShell):**
  ```powershell
  .\backend-env\Scripts\Activate.ps1
  ```
  *(If PowerShell blocks scripts, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once and retry.)*
- **Windows (Git Bash):**
  ```bash
  source backend-env/Scripts/activate
  ```
- **Windows (Command Prompt):**
  ```cmd
  backend-env\Scripts\activate
  ```
- **macOS / Linux:**
  ```bash
  source backend-env/bin/activate
  ```

Install Python dependencies and start Django:
```bash
pip install -r requirements.txt
python manage.py runserver
```

Leave this terminal open. The backend runs at **`http://localhost:8000`**.

---

## Step 5: Start the Frontend (Terminal 2)

Open a **second** terminal inside `Crop-Prediction-System`:

```bash
cd frontend
pnpm install
pnpm dev
```

Leave this terminal open. Open the URL shown in the terminal (usually **`http://localhost:5173`**) in your browser.

---

## Step 6: Try the App

1. Click **Sign Up** to create an account (or **Login**).
2. Open **Prediction** → click a **Regional Climate Preset** or **Use Location** → click **Generate Prediction**.
3. Open **Training** → upload any CSV from the `realistic_datasets/` folder (e.g., `kaggle_india_22_crops_realistic.csv` or `large_xgboost_22_crops_12k.csv`) → pick **Random Forest** or **XGBoost** → click **Train & Evaluate**.
4. Open **My Profile** (top-right user pill) to view your saved predictions, trained models, and account settings.
