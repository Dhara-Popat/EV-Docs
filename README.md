# EV-Docs

General, reusable EV Automation documentation only: processes, global rules, automation guidelines, testing approach
and flows, agent and command references. This repo is public: module-specific QA reports (quotation/DO, test
execution, bug reports, trackers) and anything with client data are never pushed here; they stay in Google Drive only.

- **Browse (rendered):** https://dhara-popat.github.io/EV-Docs/
- **Link list:** [LINKS.csv](LINKS.csv).
- **Google Drive:** HTML files are not stored in Dr```
EV-Agent-Model-Guide.html                 Drive folder root
EV-Commands-Reference.html                Drive folder root
EV-Automation-Docs/
  EV-Testing-Approach-FE-BE.html          testing approach (Drive: EV-Automation-Old-Process-Docs)
EV-Testing-Flows/                         EV QA Testing Flow, versioned (old versions in versions/)
```t/evergreen-automation under docs/qa/<module>/evidence/)
  Quotation/                              Quotation module reports
  <Module>/                               new modules: short module code, same as the Drive folder name
```

## Adding or updating a document

1. Put the `.html` file in the folder that matches its Drive location, using the same file name. To update a
   document, overwrite the existing file. Never add a second copy under a new name.
2. Run `node scripts/build-index.js`. It removes every screenshot image from the reports (`scripts/strip-screenshots.js`;
   reports never embed screenshots, they keep only the screenshot links), adds a GitHub link under every evidence screenshot caption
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
