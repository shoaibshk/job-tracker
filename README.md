# Job Tracker

[Open the live tracker](https://shoaibshk.com/job-tracker/)

A personal application workspace by [Shoaib Shaikh](https://shoaibshk.com/). I designed it around my job search: shortlist an opening, pair its résumé, track the submission, then check what to do next.

## What it does

- Overview tab with an interactive pipeline and tracked, applied, queued and remaining counts.
- Jobs tab with company, job link, résumé PDF, a private Cover Letter column, advertised hiring contact when available, and editable status. Search and filter by track or status.
- Local edits, optional local PDF attachments, and JSON import/export. Rows on this initial snapshot are real listings, and Applied means a submission was confirmed. A posting may close after it was listed.

## How AI helped

I scoped the workflow and made the product decisions: separate prepared résumés from actual submissions, leave missing hiring contacts blank, and make the pipeline drive the next action. I used an AI assistant to implement the interface, turn my workflow into a data model, and check the interactions against real listings. The site itself has no AI API, automatic submission, or job-board scraper.

## Publish on GitHub Pages

1. Create a separate public repository, for example `job-tracker`.
2. Copy the contents of this ZIP into the repository root and commit them to `main`.
3. In **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, then **main** and **/ (root)**. GitHub displays the live URL once deployment finishes.
4. Optional: add the live URL as the repository's Website under **About** so visitors can open it from the repo.

The included role-specific PDFs and public records are intentionally shareable. A public repository and its Pages site expose those files; deleting a file later does not remove it from past commits. Do not commit browser backups, unpublished hiring contacts, email receipts, private links or tokens.

## Keep the live data current

GitHub Pages serves `jobs.json` as the shared source of truth. The site reads it on load without an import. A publishing automation can commit reviewed changes to that file and companion PDFs to `resumes/` in one commit. Use stable job IDs; merge by requisition ID and preserve submission status unless there is evidence it changed. The app does not store GitHub credentials or write to GitHub directly.

Edits made through the site are a local layer, not GitHub writes. They persist within that browser, will not transfer to another device, and override the same fields until cleared. JSON backup excludes local PDF bytes. To publish an application-status change across devices, report it to the updater or commit it to `jobs.json`.

## Open private cover letters

In **Jobs**, select **Import cover letters** and choose your private cover-letter JSON bundle. Then use **Download PDF** in the Cover Letter column. Import once per browser; use **Remove imported cover letters** to remove them from that browser.

The public data can indicate that a letter is ready, but contains no cover-letter text, PDFs or private links. The imported PDFs are stored in that browser and are never uploaded by the tracker or included in its standard JSON backup. Keep the original private bundle so you can import it on another device.

## Local development

From the repo root:

```sh
python3 -m http.server 8000
node --test tests/*.test.cjs
```

Open http://localhost:8000/ in a browser. No install or build step is required.
