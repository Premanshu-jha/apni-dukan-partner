#!/usr/bin/env python3
"""copy_policy.py's own checks (run: python3 scripts/policy/test_copy_policy.py)."""
import importlib.util
import json
import os
import unittest

spec = importlib.util.spec_from_file_location('copy_policy', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'copy_policy.py'))
cp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cp)
spec = importlib.util.spec_from_file_location('final_words', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'final_words.py'))
fw = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fw)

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


class PartnerKeys(unittest.TestCase):
    I18N = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'i18n')

    def test_every_partner_key_and_its_anchor_is_in_the_app_in_six_languages(self):
        for lang in cp.LANGS:
            for file, key, _, anchor in cp.PARTNER_EDITS:
                with open(os.path.join(self.I18N, lang, file), encoding='utf-8') as f:
                    texts = json.load(f)
                self.assertIn(key, texts, f'{lang}/{file}')
                if anchor is not None:
                    self.assertIn(anchor, texts, f'{lang}/{file}')

    def test_abouts_price_is_its_two_texts_never_the_old_sentence(self):
        about = [key for file, key, _, _ in cp.PARTNER_EDITS if file == 'about.json']
        self.assertIn('priceFree', about)
        self.assertIn('priceThen', about)
        self.assertNotIn('priceLine', about)
        with open(cp.__file__, encoding='utf-8') as f:
            self.assertNotIn("'priceLine'", f.read())


class FinalWords(unittest.TestCase):
    """The round of 27 December 2026 (final_words.py)."""

    def test_a_line_break_beside_a_tag_is_no_space_as_in_react(self):
        self.assertEqual(fw.as_read('<li>\n  the map,\n  <Out href="x">Google</Out> and\n  more\n</li>'), 'the map,[Google](x) and more')

    def test_what_is_written_reads_as_it_was_given_wherever_the_lines_break(self):
        for n in range(1, 120):
            text = 'a ' * n + f'**Bold.** "x" & [Google\'s terms](https://e.in/a) before {fw.DATE}, then b'
            self.assertEqual(fw.as_read(fw.as_jsx(text, 'li', 10)), text)

    def test_an_old_that_is_not_there_once_fails(self):
        with self.assertRaises(SystemExit):
            fw.changed('a b a', [('a', 'c')], 'P0')


if __name__ == '__main__':
    unittest.main()
