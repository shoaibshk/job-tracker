from copy import deepcopy
from unittest import TestCase

from scripts.sync_application import update


class TrackerFeedback(TestCase):
    def setUp(self):
        self.selected = {"id": "selected", "status": "ready", "resumeUrl": "resumes/selected.pdf"}
        self.other = {"id": "other", "status": "applied", "submitted": True}
        self.data = {"jobs": [self.selected, self.other]}

    def test_feedback_and_restore(self):
        other = deepcopy(self.other)
        self.assertTrue(update(self.data, "irrelevant:selected"))
        self.assertEqual(self.selected["status"], "irrelevant")
        self.assertEqual(self.selected["trackerFeedbackPreviousStatus"], "ready")
        self.assertIn("trackerSyncedAt", self.selected)
        self.assertFalse(update(self.data, "irrelevant:selected"))
        self.assertEqual(self.selected["resumeUrl"], "resumes/selected.pdf")
        self.assertEqual(self.other, other)
        self.assertTrue(update(self.data, "restore-feedback:selected"))
        self.assertEqual(self.selected["status"], "ready")
        self.assertNotIn("trackerFeedbackPreviousStatus", self.selected)
        self.assertFalse(update(self.data, "restore-feedback:selected"))

    def test_receipt_cannot_be_overwritten(self):
        original = deepcopy(self.data)
        with self.assertRaises(ValueError):
            update(self.data, "irrelevant:other")
        with self.assertRaises(ValueError):
            update(self.data, "irrelevant:missing")
        self.assertEqual(self.data, original)

    def test_legacy_commands_still_work(self):
        self.assertTrue(update(self.data, "apply:selected"))
        self.assertTrue(self.selected["submitted"])
        self.assertTrue(update(self.data, "undo:selected"))
        self.assertEqual(self.selected["status"], "ready")
        self.assertFalse(self.selected["submitted"])
