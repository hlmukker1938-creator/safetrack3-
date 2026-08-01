# SafeTrack

A device tracker: a public map page plus a code-free admin panel for adding
devices and moving markers. Built to deploy straight to Netlify.

## What's in here

- `index.html`, `app.js`, `styles.css` — the public map. Anyone with the link
  can view devices; nobody can edit anything here.
- `admin.html`, `admin.js`, `admin.css` — the admin panel. Requires signing
  into an account. From here you add devices, click the map to place a pin,
  drag it to fine-tune, edit existing devices, or delete them.
- `netlify/functions/devices.js` — the backend. Reads/writes device data to
  Netlify Blobs (a small built-in database, no external service needed).
  GET is public; POST/DELETE require a signed-in account.
- `netlify.toml`, `package.json` — Netlify configuration.

## Deploying

1. Push this folder to a GitHub repo (or drag-and-drop the folder into
   Netlify's deploy UI if you don't want to use git).
2. In Netlify: **Add new site → Import an existing project**, connect the
   repo. Build command `npm install`, publish directory `.` — both are
   already set in `netlify.toml`, so you can usually just click Deploy.
3. Once deployed, go to **Site configuration → Identity** and click
   **Enable Identity**. This turns on the "Create account / Log in" flow
   used by the admin panel. Under Identity → Registration, you can choose
   "Open" (anyone can sign up) or "Invite only" (you send invites) —
   invite-only is recommended once you've created your own account.
4. Netlify Blobs works automatically on any Netlify site — no setup step
   needed. The devices data is stored there the first time you save a
   device from the admin panel.
5. Visit `yoursite.netlify.app` for the public map, and
   `yoursite.netlify.app/admin.html` to sign up and manage devices.

## Changing a device's location without touching code

This is the main point of the admin panel:

1. Go to `/admin.html` and sign in (or create an account the first time).
2. To move an existing device: find it in the "Existing devices" table,
   click **Edit** — its marker appears on the map. Click a new spot on the
   map (or drag the pin) to update its position, or type new latitude/
   longitude values directly. Click **Save device**.
3. To add a new device: leave the form in "Add a device" mode, type a name,
   click its location on the map (a pin drops where you clicked), set its
   status, and click **Save device**.
4. To remove a device: click **Delete** in its table row.

All of this happens through the browser — nothing to redeploy, no files to
edit, no code involved. Changes show up on the public map page within 30
seconds (it auto-refreshes), or immediately if you hit **Refresh**.

## Notes on the map

The map uses Leaflet.js with OpenStreetMap tiles and a custom teardrop pin
styled to match the familiar Google Maps look — no Google API key or
billing account required. If you'd rather use the real Google Maps SDK
instead, that's a small swap in `app.js`/`admin.js`, but it requires you to
create a Google Cloud project, enable billing, and generate your own API
key.

## Notes on accounts

Sign-up and login are handled by Netlify Identity, which gives you a real
account system (email/password, password reset, etc.) with no backend code
to write. You can manage users under **Site configuration → Identity →
Users** in the Netlify dashboard — invite people, revoke access, or delete
accounts from there.
