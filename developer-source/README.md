# Developer source (optional)

The finished site is in `../website`. You can edit and upload that folder directly; you don't need anything here.

This folder holds the source the site was built from. The shared header, menu and footer live only once, in `src/_partials/`.
To rebuild after editing the source:

    python3 build.py --relative     # writes ./preview — copy it over ../website

Warning: rebuilding replaces `../website`. If you edit `../website` directly, make the same edits here as well (or stop using this folder).
