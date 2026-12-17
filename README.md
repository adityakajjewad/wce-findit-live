# WCE FindIt — Live Campus Lost & Found (`@walchandsangli.ac.in`)

Full-stack dark-mode campus Lost & Found portal for Walchand students, powered by:
- **Frontend:** Plain HTML, CSS, and vanilla JavaScript (deployable on Vercel with `Other` preset)
- **Backend:** **Supabase** (Postgres database + `@walchandsangli.ac.in` Auth + Storage bucket for item photos)

## Files in This Folder

- `index.html` — Main web page (Login screen, Campus Board, Post/Claim modals)
- `styles.css` — Dark theme, glowing cards, responsive grid, smooth animations
- `app.js` — Auth (`@walchandsangli.ac.in` check), photo compression, database & claim logic
- `config.js` — Put your Website Owner Name and Supabase Project URL/Key here
- `supabase_setup.sql` — Run once in Supabase SQL Editor to create tables, security rules, and photo storage

---

## Step 1: Set Website Owner Name

Open `config.js` and replace `[Website Owner Name]` with your name:

```js
OWNER_NAME: "Your Name",
```

---

## Step 2: Set Up Free Supabase Backend (5 Minutes)

1. Go to [supabase.com](https://supabase.com) and sign in with GitHub (free tier, no credit card required).
2. Click **New Project**, name it `wce-findit`, set a database password, choose region **Mumbai (ap-south-1)**, and click **Create new project**.
3. Wait ~1 minute for setup, then open **SQL Editor** (left sidebar) -> **New Query**.
4. Copy the entire contents of `supabase_setup.sql`, paste it into the SQL Editor, and click **Run**.
   - This creates the `reports` and `claims` tables, the `item-photos` storage bucket, and backend security rules blocking any non-`@walchandsangli.ac.in` email.
5. Go to **Project Settings -> API** (or **Connect** / **Data API**):
   - Copy **Project URL**
   - Copy **`anon` `public` key** (safe for frontend; never share `service_role` key)
6. Open `config.js` and paste both values into `SUPABASE_URL` and `SUPABASE_ANON_KEY`.

---

## Step 3: Turn On `@walchandsangli.ac.in` Login

### Option A (Best for whole college): Continue with Google
Supabase's default email sender only allows a few emails per hour on the free tier. For the whole college to log in smoothly tomorrow, **Google Login** is strongly recommended:
1. In [Google Cloud Console](https://console.cloud.google.com), create a project -> **APIs & Services -> OAuth consent screen** (External -> add app name `WCE FindIt`) -> **Credentials -> Create OAuth Client ID (Web application)**.
2. Under **Authorized redirect URIs**, paste your Supabase callback URL (found in Supabase -> **Authentication -> Providers -> Google**, looks like `https://<your-project>.supabase.co/auth/v1/callback`).
3. Copy **Client ID** and **Client Secret** into Supabase -> **Authentication -> Providers -> Google** and enable it.
4. In Supabase -> **Authentication -> URL Configuration**, set **Site URL** to your Vercel URL (e.g. `https://wce-findit.vercel.app`) and add it to **Redirect URLs**.

### Option B (Quick fallback): Email + Password
1. In Supabase -> **Authentication -> Providers -> Email**, keep Email enabled.
2. If you want students to sign up immediately without waiting for verification emails during testing, toggle **Confirm email** OFF temporarily (note: anyone must still use a `@walchandsangli.ac.in` email, though turning Confirm email ON with Google Login is safest for production).

---

## Step 4: Deploy to Vercel

1. Upload all 5 web files (`index.html`, `styles.css`, `app.js`, `config.js`, `README.md`) to a GitHub repository (keep `supabase_setup.sql` too or just in your repo).
2. Open [vercel.com](https://vercel.com) -> **Add New... -> Project** -> Import your GitHub repo.
3. **Framework Preset:** `Other`
4. **Build Command:** Leave empty / disabled
5. Click **Deploy**.
6. Copy your new `.vercel.app` URL and paste it into Supabase -> **Authentication -> URL Configuration -> Site URL & Redirect URLs**.
