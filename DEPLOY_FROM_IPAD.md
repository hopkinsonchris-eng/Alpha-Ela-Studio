# Deploying Alpha ELA Scenario Studio from an iPad — step by step

You can do this entirely from Safari on your iPad. No computer, no terminal, no
coding. The result is a real URL you (and partners) open from any browser.

Two free accounts are needed, both sign-up-with-email:
  1. GitHub  (github.com)  — stores the code
  2. Render   (render.com)  — runs it and gives you the URL

The 10 files in this folder are already arranged flat (no sub-folders) so they
upload to GitHub in one go from the iPad. Don't rearrange them.

────────────────────────────────────────────────────────────────────────
PART 1 — Get the files onto your iPad
────────────────────────────────────────────────────────────────────────
1. Download this `Alpha_ELA_Deploy` folder so all 10 files are saved in the
   iPad's Files app (e.g. in iCloud Drive or On My iPad). You should see:
   index.html, engine.js, econ.js, field_econ.js, api.js, app.js,
   server.js, db.js, package.json, render.yaml

────────────────────────────────────────────────────────────────────────
PART 2 — Put the code on GitHub
────────────────────────────────────────────────────────────────────────
2. In Safari, go to github.com and sign in (or create a free account).
3. Tap the "+" near the top-right → "New repository".
4. Repository name: alpha-ela-studio   (anything is fine).
   Set it to Private. Leave everything else as-is. Tap "Create repository".
5. On the new repo page, tap the "uploading an existing file" link
   (it's in the line: "…or push an existing repository / uploading an existing file").
6. Tap "choose your files". The iPad Files picker opens.
7. Go to the Alpha_ELA_Deploy folder, tap "Select" (top right), tap all 10
   files, then "Open" / "Add". They'll appear in the upload list.
8. Scroll down, tap "Commit changes".
   ✓ Your repo now has all 10 files at the top level.

────────────────────────────────────────────────────────────────────────
PART 3 — Deploy on Render
────────────────────────────────────────────────────────────────────────
9.  In Safari, go to render.com and sign up. Choose "Sign up with GitHub" —
    this links the two accounts so Render can see your repo.
10. In the Render dashboard, tap "New +" → "Web Service".
11. Find and select your "alpha-ela-studio" repo. (If asked, grant Render
    access to the repo.)
12. Render reads the included render.yaml and pre-fills most settings.
    Confirm/Set:
      • Name:           alpha-ela-studio   (becomes part of the URL)
      • Runtime:        Node
      • Build Command:  (leave blank)
      • Start Command:  node server.js
      • Instance Type:  Free
13. Open the "Environment" / "Environment Variables" section and add YOUR real
    login credentials (this is how you avoid the demo passwords):
      ELA_ADMIN_EMAIL      = your-email@yourcompany.com
      ELA_ADMIN_PASSWORD   = (a strong password you choose)
      ELA_PARTNER_EMAIL    = partner-email@theircompany.com
      ELA_PARTNER_PASSWORD = (a strong password for the partner)
    (ELA_SECRET is generated automatically — leave it.)
14. Tap "Create Web Service". Render builds and starts it (1–2 minutes).
15. When it shows "Live", your URL is at the top, e.g.
      https://alpha-ela-studio.onrender.com
    Open it on the iPad, sign in with the admin email/password you set. Done.

────────────────────────────────────────────────────────────────────────
GIVING PARTNERS ACCESS
────────────────────────────────────────────────────────────────────────
• Send them the URL plus the partner email/password you set in step 13.
• Partners can run the model, save their own scenarios, and export — but they
  see only scenarios you've marked "shared", can't publish to others, and can't
  edit your team's scenarios. You (admin) see and edit everything.
• To add more users later, see "Adding users" below.

────────────────────────────────────────────────────────────────────────
IMPORTANT LIMITATIONS — read these
────────────────────────────────────────────────────────────────────────
• FREE TIER SLEEPS: a free Render service goes to sleep after ~15 min idle and
  takes ~30 sec to wake on the next visit. Fine for occasional use / demos. For
  always-on, upgrade to Render's cheapest paid instance.

• SAVED SCENARIOS RESET ON REDEPLOY: on the free tier the storage file is
  temporary, so scenarios saved in the app are lost whenever the service
  restarts or you push an update. Logins are unaffected (they come from the
  environment variables). For durable scenarios you need a database — see below.
  In the meantime, the app's "Export Excel" gives every scenario a permanent file.

────────────────────────────────────────────────────────────────────────
WHEN YOU'RE READY TO MAKE IT PRODUCTION-GRADE (needs a developer, ~half a day)
────────────────────────────────────────────────────────────────────────
1. Durable storage: add a Render PostgreSQL database and reimplement the six
   functions in db.js against it (userByEmail, listScenarios, getScenario,
   createScenario, updateScenario, deleteScenario). Nothing else changes —
   db.js is the only file that touches storage.
2. Always-on: move off the free tier so it doesn't sleep.
3. Adding users: with the database in place, add a small "users" admin screen,
   or insert rows directly. (On the current file storage, users are seeded from
   the environment variables only.)

────────────────────────────────────────────────────────────────────────
UPDATING THE APP LATER
────────────────────────────────────────────────────────────────────────
Re-upload the changed file(s) to the GitHub repo (Add file → Upload files,
same as Part 2). Render notices the change and re-deploys automatically.
────────────────────────────────────────────────────────────────────────
