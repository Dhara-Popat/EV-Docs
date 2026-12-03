# EV-Docs

All HTML documentation for the EV project in one place: QA execution reports, trackers and other generated pages.

- **Browse (rendered):** https://dhara-popat.github.io/EV-Docs/
- **Link list:** [LINKS.csv](LINKS.csv).
- **Google Drive:** HTML files are not stored in Drive. Each document has one Google Doc named
  `<file-name> (GitHub link)` in the matching Drive folder, and it links here.

## Folder structure

The folders mirror the EV Google Drive folder (`1pfv_htsauxYUaMXOxs0S44UmV6FK0pnh`):

```
EV-QA-Doubts-and-Bugs-Tracker.html        Drive folder root
EV-Automation-Docs/
  DO/                                     DO module reports
                                          (evidence screenshots are NOT stored here: they live in the private repo
                                           Dhara-Popat/evergreen-automation under docs/qa/<module>/evidence/)
  Quotation/                              Quotation module reports
  <Module>/                               new modules: short module code, same as the Drive folder name
```

## Adding or updating a document

1. Put the `.html` file in the folder that matches its Drive location, using the same file name. To update a
   document, overwrite the existing file. Never add a second copy under a new name.
2. Run `node scripts/build-index.js`. It embeds every screenshot in the report as a compressed JPEG
   (`scripts/embed-evidence.js` + `scripts/compress-images.ps1`, 1100 px, quality 60; Windows PowerShell needed), adds a GitHub link under every evidence screenshot
   (`scripts/add-evidence-links.js`), pointing at the private evergreen-automation repo
   (`https://github.com/Dhara-Popat/evergreen-automation/blob/main/docs/qa/<module>/evidence/…`, collaborators only),
   and regenerates `index.html` and `LINKS.csv`. Commit and push the evidence images to evergreen-automation first: the
   script warns about any image it can't find there.
3. Commit and push to `main`. GitHub Pages publishes the change within about a minute.
4. For a new document, add its `<file-name> (GitHub link)` Google Doc to the matching Drive folder. An update keeps the same link, so the doc doesn't change.

Links follow changes automatically: `build-index.js` rebuilds every evidence link from its current path on each run.

**Delete guard:** the pre-commit hook (`scripts/hooks/pre-commit`, which runs `scripts/check-deletes.js`) blocks a commit
that deletes or renames a report, or an evidence file a report still uses. It lists the reports that use each file.
Ask first; only after confirmation commit with `EV_DOCS_CONFIRM_DELETE=1 git commit …`.
After a fresh clone, enable the hook once: `git config core.hooksPath scripts/hooks`.

Document links:
- Rendered: `https://dhara-popat.github.io/EV-Docs/<path>`
- Source: `https://github.com/Dhara-Popat/EV-Docs/blob/main/<path>`

> This repository is **public**. Before you push, check that a document contains no credentials, tokens or other private data.
