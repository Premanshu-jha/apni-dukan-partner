#!/usr/bin/env python3
"""copy_policy.py's own checks (run: python3 scripts/policy/test_copy_policy.py)."""
import importlib.util
import os
import unittest

spec = importlib.util.spec_from_file_location('copy_policy', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'copy_policy.py'))
cp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cp)

MAIN = [
    "Cancel any time: stop Clozest's AutoPay in your UPI app (PhonePe, Google Pay, Paytm…) or with your bank, or write to us and we'll stop it.",
    'You keep the month already paid; nothing more is charged after you cancel.',
    'The salon keeps taking online bookings until the end of the month already paid.',
]
AFTER = "Cancel any time: tap Stop AutoPay on the Subscription page in the app, or stop Clozest's AutoPay in your UPI app (PhonePe, Google Pay, Paytm…) or with your bank."
ADDED = ['Paid through Google Play? Cancel in the Play Store (Subscriptions).']


class Replaced(unittest.TestCase):
    def test_a_changed_first_line_in_its_place_then_the_added_line(self):
        want, why = cp.replaced(MAIN, [MAIN[0]], [AFTER], ADDED)
        self.assertIsNone(why)
        self.assertEqual(want, [AFTER, MAIN[1], MAIN[2], ADDED[0]])

    def test_only_the_added_line_as_before(self):
        self.assertEqual(cp.replaced(MAIN, [], [], ADDED), (MAIN + ADDED, None))

    def test_a_before_main_never_had_fails(self):
        want, why = cp.replaced(MAIN, ['Cancel by letter.'], [AFTER], ADDED)
        self.assertIsNone(want)
        self.assertIn('not on origin/main', why)

    def test_befores_and_afters_must_pair(self):
        want, why = cp.replaced(MAIN, [MAIN[0]], [], ADDED)
        self.assertIsNone(want)
        self.assertIn('1 Before items but 0 After items', why)

    def test_any_other_difference_still_fails_the_page(self):
        # what check_pages compares the branch's list with: one more changed word than the After is a difference
        want, _ = cp.replaced(MAIN, [MAIN[0]], [AFTER], ADDED)
        branch = [AFTER.replace('tap', 'press'), MAIN[1], MAIN[2], ADDED[0]]
        self.assertNotEqual(branch, want)


class MdHas(unittest.TestCase):
    def test_has_finds_one_heading_only(self):
        md = cp.Md.__new__(cp.Md)
        md.lines = ['**"Cancelling"** — Before:', '> - x', 'After:', '> - y']
        self.assertTrue(md.has('**"Cancelling"** — Before'))
        self.assertFalse(md.has('**"Cancelling"**, one line added'))
        self.assertEqual(cp.items(md.quote('**"Cancelling"** — Before', 0)), ['x'])
        self.assertEqual(cp.items(md.quote('**"Cancelling"** — Before', 1)), ['y'])


if __name__ == '__main__':
    unittest.main()
