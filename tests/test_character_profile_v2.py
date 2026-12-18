import json
import unittest
from pathlib import Path

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[1]
SCHEMA_PATH = ROOT / "schemas" / "character-profile-v2.schema.json"
FIXTURE_PATH = ROOT / "tests" / "fixtures" / "character-profile-v2.fixture.json"
PROFILE_DIR = ROOT / "content" / "character-data-v2"


class CharacterProfileV2SchemaTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
        cls.fixture = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
        cls.profiles = sorted(PROFILE_DIR.glob("*.json"))
        Draft202012Validator.check_schema(cls.schema)
        cls.validator = Draft202012Validator(cls.schema)

    def test_fixture_matches_schema(self):
        errors = sorted(self.validator.iter_errors(self.fixture), key=lambda e: list(e.path))
        self.assertEqual([], [f"{list(e.path)}: {e.message}" for e in errors])

    def test_all_eight_real_profiles_match_schema(self):
        self.assertEqual(8, len(self.profiles), "Es müssen genau acht Erwachsenenprofile vorliegen.")
        for path in self.profiles:
            with self.subTest(profile=path.name):
                data = json.loads(path.read_text(encoding="utf-8"))
                errors = sorted(self.validator.iter_errors(data), key=lambda e: list(e.path))
                self.assertEqual([], [f"{list(e.path)}: {e.message}" for e in errors])

    def test_empty_zero_and_text_values_remain_distinct_strings(self):
        rows = self.fixture["sourceData"]["tables"][0]["rows"]
        self.assertEqual("", rows[0]["Wert"])
        self.assertEqual("0", rows[1]["Wert"])
        self.assertEqual("Nicht vorhanden", rows[2]["Wert"])
        self.assertTrue(all(isinstance(row["Wert"], str) for row in rows))

    def test_all_profiles_keep_all_columns_and_string_cells(self):
        for path in self.profiles:
            data = json.loads(path.read_text(encoding="utf-8"))
            with self.subTest(profile=path.name):
                self.assertEqual(16, len(data["sourceData"]["tables"]))
                for table in data["sourceData"]["tables"]:
                    expected = set(table["headers"])
                    for row in table["rows"]:
                        self.assertEqual(expected, set(row))
                        self.assertTrue(all(isinstance(row[key], str) for key in table["headers"]))

    def test_all_profiles_keep_the_same_table_and_header_order(self):
        layouts = []
        for path in self.profiles:
            data = json.loads(path.read_text(encoding="utf-8"))
            layouts.append([
                (tuple(table["section"]), tuple(table["headers"]))
                for table in data["sourceData"]["tables"]
            ])
        self.assertTrue(layouts)
        self.assertTrue(all(layout == layouts[0] for layout in layouts[1:]))


if __name__ == "__main__":
    unittest.main()
