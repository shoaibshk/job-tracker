"""Apply an owner-confirmed tracker command to one published job."""
import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

def update(data, command):
    match = re.fullmatch(r"(apply|undo|irrelevant|restore-feedback):([A-Za-z0-9][A-Za-z0-9_-]{0,99})", command)
    if not match:
        raise ValueError("Invalid command. Copy the full command from the tracker.")
    action, job_id = match.groups()
    records = [j for j in data["jobs"] if j.get("id") == job_id]
    if len(records) != 1:
        raise ValueError("This command needs exactly one published matching job.")
    job = records[0]
    current = job.get("status")
    previous = job.get("trackerSyncPreviousStatus")
    if action == "apply":
        if current == "applied":
            return False
        if current not in {"ready", "queued"} or job.get("submitted") is True:
            raise ValueError("Stopped: the shared record is no longer an unsubmitted active job.")
        job["trackerSyncPreviousStatus"] = current
        job["status"] = "applied"
        job["submitted"] = True
    elif action == "irrelevant":
        if current == "irrelevant":
            return False
        if current not in {"ready", "queued", "skipped", "closed"} or job.get("submitted") is True:
            raise ValueError("Stopped: only an unsubmitted shortlist entry can be marked Irrelevant.")
        job["trackerFeedbackPreviousStatus"] = current
        job["status"] = "irrelevant"
    elif action == "restore-feedback":
        prior_feedback = job.get("trackerFeedbackPreviousStatus")
        if current != "irrelevant" and prior_feedback is None:
            return False
        if current != "irrelevant" or prior_feedback not in {"ready", "queued", "skipped", "closed"} or job.get("submitted") is True:
            raise ValueError("Stopped: this is not an Irrelevant status set by the feedback tool.")
        job["status"] = job.pop("trackerFeedbackPreviousStatus")
    else:
        if current in {"ready", "queued"} and previous is None:
            return False
        if current != "applied" or previous not in {"ready", "queued"}:
            raise ValueError("Stopped: this is not an Applied status set by the sync tool.")
        job["status"] = job.pop("trackerSyncPreviousStatus")
        job["submitted"] = False
    data["updatedAt"] = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00","Z")
    job["trackerSyncedAt"] = data["updatedAt"]
    return True

if __name__ == "__main__":
    path = Path(sys.argv[1])
    data = json.loads(path.read_text(encoding="utf-8"))
    try:
        if update(data, os.environ.get("TRACKER_COMMAND", "")):
            path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    except (ValueError, KeyError, TypeError) as exc:
        sys.exit(str(exc))
