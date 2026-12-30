# Extra files: short design

**Status:** approved by the owner on 2026-12-30, with the 50 MB limit, and built.

## Why

Future downloads will vary in size and medium. The owner should be able to add one without a code
change, and without putting it in this public repository.

## What it does

- An admin form takes a file, title, web address, phase, who can open it (zine password or anyone),
  whether it shows on the download page, and an on/off switch that starts off.
- Files are served at `/files/<name>`. The address is fixed once added, so printed links keep working.
- A file opens in its phase and stays open in later ones. Readers with early Phase 1.5 access also
  get files set to the first Phase 1.5 drop.
- Off, too early and missing files all get the same held-back page.
- The four zine downloads keep their own fixed slots.

## Not in this version

- Files over 50 MB, such as longer video. Uploads pass through the small web server.
- Web page types (HTML, SVG), which could run script on the site.

## Approaches

- **Upload through the server, 50 MB (chosen):** no extra setup, and covers documents, art and audio.
- **Upload straight to storage, 500 MB:** needs a cross-origin setting in Upstash, and one large video
  would use up the free download allowance in about 20 downloads. Can be added later without changing
  any addresses.
