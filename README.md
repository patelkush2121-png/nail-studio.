**New here? Read `HOW-TO-GO-LIVE.md` first — it is a step-by-step beginner guide.**

# The Nail Boutique Shivu — Website

Full-stack project: static frontend (`public/`) + Node.js/Express backend (`server.js`).

## Run
1. Install Node.js 18+
2. `cp .env.example .env` and edit the password and JWT_SECRET
3. `npm install`
4. `npm start` → http://localhost:3000  (admin: http://localhost:3000/admin)

## Structure
- `server.js` – API, login (JWT + bcrypt), image uploads, bookings
- `data/db.json` – all content (auto-created; back this up)
- `uploads/` – uploaded photos
- `public/index.html`, `css/style.css`, `js/app.js` – website
- `public/admin.html`, `js/admin.js` – admin dashboard

## Admin can
Edit business info (name, phone, WhatsApp, Instagram), add/edit/delete services with photos and prices, upload/delete gallery photos, manage bookings, change password.

## Booking flow
Form → saved on the server (visible in Admin → Bookings) → WhatsApp opens with the message pre-filled.

## Put it live (deploy)
1. Create a free GitHub account and upload this folder to a new repository (do NOT upload `.env`).
2. Create a Web Service on a Node host such as Render or Railway and connect the repository.
   - Build command: `npm install`   Start command: `npm start`
3. Add environment variables: `ADMIN_PASSWORD`, `JWT_SECRET` (long random text), `DATA_DIR=/var/data`.
4. Attach a **persistent disk/volume** mounted at `/var/data` (paid on most hosts). Without it, your services, photos and bookings are erased whenever the server restarts.
5. Open the URL the host gives you. Admin is at `/admin`. Log in, then change the password.
6. Optional: connect your own domain in the host's settings (HTTPS is automatic).

Cheaper alternative: any small VPS (Ubuntu) with Node 18+, run with `pm2 start server.js`, and Nginx + free Let's Encrypt HTTPS in front.
