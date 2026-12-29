# Football Research Library

## Run locally
In this folder: `python -m http.server 8000`, then open http://localhost:8000

## Publish on GitHub Pages
1. Create a repository and upload all these files to its root.
2. Settings > Pages > Source: "Deploy from a branch", branch `main`, folder `/ (root)`, Save.
3. Open the address GitHub shows. On Android, Chrome menu > Install app.

## Using it
- "Edit mode" shows reorder, rename and delete controls.
- Move a player with "Transfer player". Change his position with "Edit player".

## Cloud sync (one time)
1. Create a project at supabase.com (a separate one from other apps is safest).
2. SQL Editor: paste all of setup.sql and Run.
3. Copy the Project URL and the publishable key into config.js. Upload the files to GitHub.
4. Open the site on the laptop (where your data is), press Connect, choose a long secret code.
5. Open it on the phone, press Connect, enter the same code.

Anyone with the code can read and change your library. Keep it private. If you forget it, the data on your devices is still there.
If the same item is edited on two devices before they sync, the newest edit wins.
Free Supabase projects pause after about a week of inactivity: restore it from the Supabase dashboard. Nothing is guaranteed forever.

## Backup and restore
Download backup from the dashboard regularly (includes images). Restore offers Merge or Replace; once connected, Replace also applies to your other devices.
Keep backup files out of your public repository.
