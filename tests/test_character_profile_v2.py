import json
import unittest
from pathlib import Path

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[1]
SCHEMA_PATH = ROOT / "schemas" / "character-profile-v2.schema.json"
FIXTURE_PATH = ROOT / "tests" / "fixtures" / "character-profile-v2.fixture.json"


class CharacterProfileV2SchemaTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
        cls.fixture = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
        Draft202012Validator.check_schema(cls.schema)
        cls.validator = Draft202012Validator(cls.schema)

    def test_fixture_matches_schema(self):
        errors = sorted(self.validator.iter_errors(self.fixture), key=lambda e: list(e.path))
        self.assertEqual([], [f"{list(e.path)}: {e.message}" for e in errors])

    def test_empty_zero_and_text_values_remain_distinct_strings(self):
        rows = self.fixture["sourceData"]["tables"][0]["rows"]
        self.assertEqual("", rows[0]["Wert"])
        self.assertEqual("0", rows[1]["Wert"])
        self.assertEqual("Nicht vorhanden", rows[2]["Wert"])
        self.assertTrue(all(isinstance(row["Wert"], str) for row in rows))

    def test_each_row_contains_all_columns(self):
        for table in self.fixture["sourceData"]["tables"]:
            expected = set(table["headers"])
            for row in table["rows"]:
                self.assertEqual(expected, set(row))
                self.assertTrue(all(isinstance(row[key], str) for key in table["headers"]))


if __name__ == "__main__":
    unittest.main()
