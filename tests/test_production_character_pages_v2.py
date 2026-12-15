import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SLUGS = (
    "heiler",
    "zauberer",
    "kopfgeldjaeger",
    "dieb",
    "waldlaeufer",
    "duellist",
    "druide",
    "krieger",
)


class ProductionCharacterPageTests(unittest.TestCase):
    def test_all_eight_pages_use_the_v2_renderer_and_approved_story_files(self):
        index = (ROOT / "index.html").read_text(encoding="utf-8")
        for slug in SLUGS:
            with self.subTest(character=slug):
                page_path = ROOT / "charaktere" / f"{slug}.html"
                profile_path = ROOT / "content" / "character-data-v2" / f"{slug}.json"
                story_path = ROOT / "content" / f"{slug}.md"
                self.assertTrue(page_path.is_file(), f"Produktionsseite fehlt: {page_path}")
                self.assertTrue(profile_path.is_file(), f"v2-Profil fehlt: {profile_path}")
                self.assertTrue(story_path.is_file(), f"Hintergrundgeschichte fehlt: {story_path}")

                page = page_path.read_text(encoding="utf-8")
                profile = json.loads(profile_path.read_text(encoding="utf-8"))
                story = story_path.read_text(encoding="utf-8")

                self.assertEqual(2, profile.get("schemaVersion"))
                self.assertEqual("dornfels-profile: nicht-freigegeben", profile.get("publicationMarker"))
                self.assertEqual(slug, profile.get("profile", {}).get("id"))
                self.assertEqual(15, len(profile.get("sourceData", {}).get("tables", [])))
                self.assertIn(f'href="charaktere/{slug}.html"', index)
                self.assertIn(f'data-profile-src="../content/character-data-v2/{slug}.json"', page)
                self.assertIn(f'data-background-src="../content/{slug}.md"', page)
                self.assertIn('data-release-gate="required"', page)
                self.assertIn(f'data-character-id="{slug}"', page)
                self.assertIn('class="character-page-standard"', page)
                self.assertIn('data-profile-title', page)
                self.assertIn('data-profile-subtitle', page)
                self.assertIn('data-profile-content', page)
                self.assertIn('../assets/character-profile-renderer.js', page)
                self.assertIn('../assets/eigenschaftsfarben.js', page)
                self.assertIn('dornfels-story: automatisch-generiert output-sha256=', story)
                self.assertNotIn('Der freigegebene Hintergrundtext wird hier ergänzt', page)
                self.assertNotIn('Diese Seite ist ein Gestaltungsgerüst', page)

    def test_homepage_and_renderer_require_both_independent_release_markers(self):
        index = (ROOT / "index.html").read_text(encoding="utf-8")
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        self.assertIn("dornfels-profile: freigegeben", index)
        self.assertIn("dornfels-story:", index)
        self.assertIn("storyReleased && profileReleased", index)
        self.assertIn("content/character-data-v2/", index)
        self.assertIn('page.dataset.releaseGate === "required"', renderer)
        self.assertIn("PROFILE_RELEASE_MARKER", renderer)
        self.assertIn("d.profile.id !== page.dataset.characterId", renderer)
        self.assertIn("STORY_RELEASE_PATTERN.test(storyText)", renderer)

    def test_all_profiles_are_explicitly_locked_until_separate_approval(self):
        schema = json.loads((ROOT / "schemas" / "character-profile-v2.schema.json").read_text(encoding="utf-8"))
        self.assertIn("publicationMarker", schema["required"])
        self.assertEqual(
            ["dornfels-profile: nicht-freigegeben", "dornfels-profile: freigegeben"],
            schema["properties"]["publicationMarker"]["enum"],
        )
        for slug in SLUGS:
            profile = json.loads((ROOT / "content" / "character-data-v2" / f"{slug}.json").read_text(encoding="utf-8"))
            with self.subTest(character=slug):
                self.assertEqual("dornfels-profile: nicht-freigegeben", profile["publicationMarker"])

    def test_v2_renderer_groups_original_sections_without_showing_private_source_path(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        self.assertIn("const groups = new Map()", renderer)
        self.assertIn("sourceTable.section.slice(1)", renderer)
        self.assertNotIn("Quelldokument:", renderer)
        self.assertIn("target.append(rawDataContent(d.sourceData))", renderer)


    def test_v2_renderer_uses_json_test_page_hierarchy_for_complete_raw_data(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        for code, title in (
            ("A", "Eigenschaften"),
            ("B", "Eigenschaften"),
            ("C", "Fertigkeiten"),
            ("D", "Sprachen"),
            ("E", "Ausrüstung"),
            ("F", "Magie"),
        ):
            with self.subTest(section=code):
                self.assertIn(f'{code}: "{title}"', renderer)

        self.assertIn('el("div", "nested-accordion skill-tabs")', renderer)
        self.assertIn("subAccordion(", renderer)
        self.assertIn("sourceData.tables.forEach(sourceTable => {", renderer)
        self.assertIn("groups.get(title).push(sourceTable)", renderer)
        self.assertIn("rawTableCard(sourceTable, heading)", renderer)
        self.assertIn("in Quellreihenfolge", renderer)

        for slug in SLUGS:
            profile_path = ROOT / "content" / "character-data-v2" / f"{slug}.json"
            profile = json.loads(profile_path.read_text(encoding="utf-8"))
            tables = profile["sourceData"]["tables"]
            self.assertEqual(15, len(tables), slug)
            self.assertTrue(all(isinstance(row, dict) for table in tables for row in table["rows"]), slug)
            self.assertTrue(
                all(
                    isinstance(value, str)
                    for table in tables
                    for row in table["rows"]
                    for value in row.values()
                ),
                slug,
            )


if __name__ == "__main__":
    unittest.main()
