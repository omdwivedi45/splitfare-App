# ⚡ SplitFare — Complete Deployment Guide

> Full-stack ride-sharing app: live matching, OTP boarding, in-ride chat, live tracking, SOS, direct UPI payments and an admin console.
>
> Designed & developed by **Omprakash Dwivedi** · AI Developer

---

## 📁 Project Structure

```
splitfare/
├── backend/                    # Node.js + Express + MongoDB API
│   ├── models/
│   │   ├── User.js             # User schema (auth, verification, stats)
│   │   ├── Vehicle.js          # Vehicle schema (RC, insurance, docs)
│   │   ├── Ride.js             # Ride schema (route, fare, matches)
│   │   └── Payment.js          # Payment schema (Razorpay integration)
│   ├── routes/
│   │   ├── auth.js             # Register, login, profile, verification
│   │   ├── rides.js            # Post ride, find matches, accept, start, complete
│   │   ├── vehicles.js         # Add/manage vehicles
│   │   ├── payments.js         # Razorpay order, verify payment
│   │   ├── matches.js          # Pending match requests
│   │   ├── users.js            # Public user profiles
│   │   └── admin.js            # Full admin CRUD + dashboard stats
│   ├── middleware/
│   │   └── auth.js             # JWT auth + admin guard
│   ├── server.js               # Express + Socket.IO entry point
│   ├── package.json
│   └── .env.example            # ← Copy to .env and fill values
│
└── frontend/                   # React + Vite SPA
    ├── src/
    │   ├── pages/
    │   │   ├── Landing.jsx     # Public landing page
    │   │   ├── Login.jsx       # Sign in
    │   │   ├── Register.jsx    # Sign up (rider/driver/both)
    │   │   ├── Dashboard.jsx   # User home with stats
    │   │   ├── BookRide.jsx    # Post ride with Google Maps
    │   │   ├── Matches.jsx     # Find/request live matches
    │   │   ├── MyRides.jsx     # Ride history with filters
    │   │   ├── RideDetail.jsx  # Live tracking + match management
    │   │   ├── Vehicles.jsx    # Add/manage vehicles
    │   │   ├── Payments.jsx    # Transaction history + Razorpay
    │   │   ├── Profile.jsx     # Edit profile + submit ID verification
    │   │   └── admin/
    │   │       ├── AdminDashboard.jsx   # KPIs + charts + recent activity
    │   │       ├── AdminUsers.jsx       # All users (search, filter, verify)
    │   │       ├── AdminUserDetail.jsx  # Full individual user deep-dive
    │   │       ├── AdminVehicles.jsx    # All vehicles + verify/reject
    │   │       ├── AdminRides.jsx       # All rides with filters
    │   │       └── AdminPayments.jsx    # All payments + totals
    │   ├── utils/
    │   │   ├── api.js           # Axios instance with auto auth token
    │   │   ├── AuthContext.jsx  # Global user auth state
    │   │   └── SocketContext.jsx # Socket.IO live updates
    │   ├── components/
    │   │   ├── Navbar.jsx       # Responsive nav with user menu
    │   │   └── Notifications.jsx # Real-time toast notifications
    │   ├── styles/
    │   │   └── global.css       # Design system (CSS variables, utilities)
    │   └── App.jsx              # Router with private/admin route guards
    ├── vercel.json              # Vercel deployment config
    ├── vite.config.js
    └── .env.example             # ← Copy to .env and fill values
```

---

## 🔑 Step 1 — Get Your API Keys (Free Tiers Available)

### 1a. MongoDB Atlas (Database) — FREE
1. Go to **https://cloud.mongodb.com**
2. Create account → New Project → Build a Cluster (free M0)
3. Create database user (username + password)
4. Whitelist IP: **0.0.0.0/0** (allow all, for deployment)
5. Click **Connect → Drivers → Copy connection string**
6. Replace `<password>` with your DB password
```
mongodb+srv://youruser:yourpassword@cluster0.xxxxx.mongodb.net/splitfare?retryWrites=true&w=majority
```

### 1b. Razorpay (Payments) — FREE test mode
1. Go to **https://razorpay.com** → Sign up
2. Dashboard → Settings → API Keys → Generate Test Keys
3. Copy `Key ID` and `Key Secret`
```
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx
```

### 1c. Google Maps API — FREE ($200/month credit)
1. Go to **https://console.cloud.google.com**
2. New Project → Enable these APIs:
   - Maps JavaScript API
   - Geocoding API
   - Directions API
   - Places API
3. Credentials → Create API Key → Copy it
4. **IMPORTANT**: Replace `YOUR_GOOGLE_MAPS_API_KEY` in `frontend/index.html`

### 1d. Cloudinary (Image uploads) — FREE
1. Go to **https://cloudinary.com** → Sign up
2. Dashboard → Copy Cloud Name, API Key, API Secret
```
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=123456789012345
CLOUDINARY_API_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx
```

### 1e. Generate JWT Secret
Run in terminal:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

---

## ⚙️ Step 2 — Configure Environment Variables

### Backend — create `backend/.env`:
```env
PORT=5000
NODE_ENV=production
MONGODB_URI=mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/splitfare
JWT_SECRET=your_64_char_random_hex_string_here
FRONTEND_URL=https://splitfare.vercel.app
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=123456789012345
CLOUDINARY_API_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx
GOOGLE_MAPS_API_KEY=AIzaSy_your_key
```

### Frontend — create `frontend/.env`:
```env
VITE_API_URL=https://your-backend.railway.app/api
VITE_SOCKET_URL=https://your-backend.railway.app
VITE_GOOGLE_MAPS_KEY=AIzaSy_your_key
```

---

## 🚀 Step 3 — Deploy Backend to Railway (FREE)

1. Go to **https://railway.app** → Sign up with GitHub
2. New Project → Deploy from GitHub repo → Select your repo
3. Set the **Root Directory** to `backend`
4. Add all environment variables from `backend/.env` above
5. Railway auto-detects Node.js and deploys
6. Copy your Railway URL: `https://splitfare-backend.railway.app`

**OR deploy to Render (also free):**
1. Go to **https://render.com** → New Web Service
2. Connect GitHub → Root Directory: `backend`
3. Build Command: `npm install`
4. Start Command: `node server.js`
5. Add environment variables

---

## 🌐 Step 4 — Deploy Frontend to Vercel (FREE)

1. Push code to GitHub
2. Go to **https://vercel.com** → New Project → Import repo
3. Set **Root Directory** to `frontend`
4. Add environment variables:
   - `VITE_API_URL` = your Railway backend URL + `/api`
   - `VITE_SOCKET_URL` = your Railway backend URL
5. Click Deploy → Get your URL: `https://splitfare.vercel.app`
6. Update `FRONTEND_URL` in your Railway backend env to this Vercel URL

---

## 💻 Step 5 — Run Locally (Development)

```bash
# 1. Clone / download the project
git clone https://github.com/yourname/splitfare.git
cd splitfare

# 2. Install backend dependencies
cd backend
npm install
cp .env.example .env
# Edit .env with your keys

# 3. Install frontend dependencies
cd ../frontend
npm install
cp .env.example .env
# Edit .env - set VITE_API_URL=http://localhost:5000/api

# 4. Start backend (terminal 1)
cd backend
npm run dev

# 5. Start frontend (terminal 2)
cd frontend
npm run dev

# Open http://localhost:5173
```

---

## 👑 Step 6 — Create Your Admin Account

After deployment, create your admin user directly in MongoDB:

1. Go to **MongoDB Atlas → Browse Collections → splitfare → users**
2. Find your registered user document
3. Edit → change `"role": "rider"` to `"role": "admin"`
4. Save

**OR** use MongoDB Compass or this script:
```bash
# Run from backend folder
node -e "
const mongoose = require('mongoose');
require('dotenv').config();
mongoose.connect(process.env.MONGODB_URI).then(async () => {
  await mongoose.connection.db.collection('users').updateOne(
    { email: 'your-email@example.com' },
    { \$set: { role: 'admin' } }
  );
  console.log('Admin role set!');
  process.exit();
});
"
```

---

## ✅ Features

**Riders & drivers**
- Offer seats (driver) or request a lift (rider), with live route preview, road distance and fare split
- Address autocomplete (OpenStreetMap), "use my current location", saved places (Home / Work …)
- Smart route matching — score combines pickup/drop distance, timing and driver rating
- Browse feed of upcoming rides with text, day and role filters
- Request → accept / decline → **4-digit OTP boarding** verified by the driver
- **In-ride chat** with quick replies and typing indicator
- **Live GPS tracking** during the trip (Socket.IO)
- **SOS** — alerts admins + co-travellers with live location, then offers to call your emergency contact / 112
- Share trip link (Web Share API / copy)
- Direct **UPI payments** (QR + deep link + UTR proof), driver confirms; cash settlement; payment reminders
- Two-way **ratings & reviews** after completion, public profiles
- Dashboard with upcoming trips, seat requests, money owed / to receive, 6-month activity chart
- In-app **notification centre** (persisted + live), women-only rides, ID verification with image upload
- Light / dark / auto theme, mobile bottom navigation, installable web-app manifest

**Admin console**
- KPIs and charts, verification queue (user IDs + vehicle documents with image preview)
- Enable/disable users, force-cancel rides, **broadcast announcements**, CSV exports

**Security**
- Signup can never self-assign `admin`; `/api/auth/seed-live` requires `SEED_KEY`
- Socket.IO connections are JWT-authenticated; ride rooms only for participants
- Phone numbers hidden from non-participants; OTPs only shown to the rider
- Server-side checks for seats, ride state transitions, duplicate UTRs, one rating per person

---

## 📞 API Endpoints Reference

```
AUTH        POST /api/auth/register | /login       GET /api/auth/me
            PUT  /api/auth/update-profile | /submit-verification
            POST /api/auth/change-password         GET /api/auth/seed-live?key=SEED_KEY

RIDES       POST /api/rides                        GET /api/rides/find | /browse | /my | /joined | /upcoming | /:id
            POST /api/rides/:id/request | /leave | /start | /complete | /cancel | /rate | /sos
            POST /api/rides/:id/accept/:userId | /reject/:userId | /board/:userId   (OTP)
            GET|POST /api/rides/:id/messages       (ride chat)

PAYMENTS    GET  /api/payments/my | /for-ride/:rideId
            POST /api/payments/initiate | /submit-reference | /confirm/:id | /cash/:id | /remind/:id

USERS       GET  /api/users/me/insights | /:id     NOTIFICATIONS  GET /api/notifications, PUT /read-all, PUT /:id/read, DELETE /
VEHICLES    POST /api/vehicles, GET /my, PUT /:id, DELETE /:id
ADMIN       GET  /api/admin/dashboard | /users | /users/:id | /vehicles | /rides | /payments
            PUT  /api/admin/users/:id/verify | /users/:id/toggle | /vehicles/:id/verify
            POST /api/admin/rides/:id/cancel | /broadcast
```

Maps use free OpenStreetMap tiles + OSRM routing — no Google Maps key needed.

---

*Built with Node.js · MongoDB · Express · React · Vite · Socket.IO · Leaflet/OpenStreetMap · UPI — by Omprakash Dwivedi, AI Developer*
