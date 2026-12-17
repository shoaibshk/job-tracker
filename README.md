# Job Tracker

[Open the live tracker](https://shoaibshk.com/job-tracker/)

A personal application workspace by [Shoaib Shaikh](https://shoaibshk.com/). I designed it around my job search: shortlist an opening, pair its résumé, track the submission, then check what to do next.

## What it does

- Overview tab with an interactive pipeline and tracked, applied, queued and remaining counts.
- Jobs tab with company, job link, résumé PDF, a Cover Letter column, advertised hiring contact when available, and editable status. Search and filter by track or status.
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

## Download cover letters

In **Jobs**, use **Download PDF** in the **Cover Letter** column. No import is needed. The curated cover letters are published as public PDFs in `cover-letters/`, alongside the intentionally published résumés. A missing link means a cover letter has not been published for that row.

## Local development

From the repo root:

```sh
python3 -m http.server 8000
node --test tests/*.test.cjs
```

Open http://localhost:8000/ in a browser. No install or build step is required.

## Quick job views and status sync

- **Active** starts with Ready jobs, then Queued. Within each group the newest verified publication comes first. **Applied** includes every recorded submission, including later outcomes. **All jobs** preserves access to closed and skipped roles. Press `/` to focus search or bookmark `#active`, `#applied`, or `#all`.
- Use the row's status dropdown to update the browser view. Select **Irrelevant** to move an unsubmitted listing out of Active and into its own view. Unlike **Skipped**, it signals that future recommendations should de-emphasize similar duties or role requirements.
- To share Irrelevant feedback with Squeegy and other devices, copy the command from the feedback dialog and confirm it under **Run workflow** in GitHub. Keep the branch set to `main`. Only the owner can publish it. You can also sync later from the Irrelevant view. To undo synced feedback, select the previous status in that job’s dropdown and confirm the restore command in GitHub. Neither operation contacts an employer or changes a recorded submission.
- Jobs scroll inside a dedicated panel, independently of the page, with desktop column headers pinned inside it. The panel fits five listings by default. Drag the handle to resize it, or focus the handle and use the arrow keys. Double-click the handle or press Home to reset. The height stays in the current browser.
- Draft jobs, edits made through the status dropdown or Edit dialog, and uploaded PDFs remain on that browser. The shared dashboard reads the current public jobs file from GitHub, falling back to the last Pages deployment if unavailable. No access token is stored in the browser.
