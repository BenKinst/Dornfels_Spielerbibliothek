import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROFILE_DIR = ROOT / "content" / "character-data-v2"
INDEX_PATH = ROOT / "index.html"
ALL_PROFILE_PATHS = tuple(sorted(PROFILE_DIR.glob("*.json")))
PROFILE_PATHS = tuple(
    path for path in ALL_PROFILE_PATHS
    if json.loads(path.read_text(encoding="utf-8")).get("publicationMarker") == "dornfels-profile: freigegeben"
)
SEED_PATHS = tuple(
    path for path in ALL_PROFILE_PATHS
    if json.loads(path.read_text(encoding="utf-8")).get("publicationMarker") == "dornfels-profile: nicht-freigegeben"
)
PROFILE_SLUGS = tuple(path.stem for path in PROFILE_PATHS)
SEED_SLUGS = tuple(path.stem for path in SEED_PATHS)
ENTRYPOINT_SLUGS = tuple(dict.fromkeys(
    re.findall(r'href="charaktere/([^"]+)\.html"', INDEX_PATH.read_text(encoding="utf-8"))
))


class ProductionCharacterPageTests(unittest.TestCase):
    def test_unreleased_profile_seeds_are_not_treated_as_published_characters(self):
        # Ein Seed kann bereits durch die automatische Parserübernahme ersetzt worden sein.
        index = INDEX_PATH.read_text(encoding="utf-8")
        for slug in SEED_SLUGS:
            profile = json.loads((PROFILE_DIR / f"{slug}.json").read_text(encoding="utf-8"))
            with self.subTest(character=slug):
                self.assertEqual("dornfels-profile: nicht-freigegeben", profile["publicationMarker"])
                self.assertEqual([], profile["sourceData"]["tables"])
                self.assertNotIn(slug, PROFILE_SLUGS)

    def test_background_story_renderer_formats_asterisk_emphasis_as_italic(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        self.assertIn("function appendStoryInline(target, text)", renderer)
        self.assertIn('target.append(el("em", "", match[2]));', renderer)
        self.assertIn('appendStoryInline(paragraph, p.join(" "))', renderer)


    def test_all_profile_data_uses_the_shared_profile_page(self):
        index = (ROOT / "index.html").read_text(encoding="utf-8")
        central_page = (ROOT / "charaktere" / "profil.html").read_text(encoding="utf-8")
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")

        self.assertIn('data-profile-root', central_page)
        self.assertIn('data-profile-content', central_page)
        self.assertIn('<h1 data-profile-title>Charakterprofil</h1>', central_page)
        self.assertIn('if (title) title.textContent = characterLabel;', renderer)
        self.assertNotIn('data-profile-subtitle', central_page)
        self.assertNotIn('data-profile-subtitle', renderer)
        self.assertNotIn('profile.people', renderer)
        self.assertNotIn('profile.profession', renderer)
        self.assertIn('../assets/character-profile-renderer.js', central_page)
        self.assertIn('../assets/eigenschaftsfarben.js', central_page)
        self.assertIn('data-profile-root', renderer)
        self.assertIn('new URLSearchParams(location.search)', renderer)
        self.assertIn('/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(requestedId)', renderer)

        for slug in PROFILE_SLUGS:
            with self.subTest(character=slug):
                profile_path = ROOT / "content" / "character-data-v2" / f"{slug}.json"
                self.assertTrue(profile_path.is_file(), f"v2-Profil fehlt: {profile_path}")

                profile = json.loads(profile_path.read_text(encoding="utf-8"))
                self.assertEqual(2, profile.get("schemaVersion"))
                self.assertEqual("dornfels-profile: freigegeben", profile.get("publicationMarker"))
                self.assertEqual(slug, profile.get("profile", {}).get("id"))
                self.assertTrue(set(profile["profile"]).issubset({"id", "portrait"}))
                self.assertNotIn("name", profile["profile"])
                self.assertNotIn("title", profile["profile"])
                self.assertEqual(15, len(profile.get("sourceData", {}).get("tables", [])))
                # Charakterdaten sind eigenständig. Eine HGG-Markdown-Datei ist
                # weder Voraussetzung für das JSON-Profil noch für dessen Prüfung.

    def test_all_existing_homepage_links_keep_working_through_legacy_entrypoints(self):
        index = (ROOT / "index.html").read_text(encoding="utf-8")
        for slug in ENTRYPOINT_SLUGS:
            with self.subTest(character=slug):
                page_path = ROOT / "charaktere" / f"{slug}.html"
                self.assertTrue(page_path.is_file(), f"Startseitenziel fehlt: {page_path}")
                page = page_path.read_text(encoding="utf-8")
                self.assertIn(f'profil.html?id={slug}', page)
                self.assertIn('http-equiv="refresh"', page)
                self.assertIn('window.location.replace', page)
                self.assertIn(f'href="charaktere/{slug}.html"', index)
                self.assertNotIn('data-profile-content', page)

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

    def test_homepage_release_notice_is_subtle_and_hidden_when_all_cards_are_released(self):
        index = (ROOT / "index.html").read_text(encoding="utf-8")
        stylesheet = (ROOT / "assets" / "site.css").read_text(encoding="utf-8")
        self.assertIn('id="hero-release-notice" hidden', index)
        self.assertIn('const notice = document.getElementById("hero-release-notice")', index)
        self.assertIn('notice.hidden = cards.every(card => !card.classList.contains("is-unavailable"))', index)
        self.assertIn('.notice[hidden]{display:none}', stylesheet)
        self.assertIn('background:rgba(213,189,141,.018)', stylesheet)
        self.assertIn('color:#89857d', stylesheet)

    def test_all_published_profiles_are_marked_released_after_complete_sync(self):
        schema = json.loads((ROOT / "schemas" / "character-profile-v2.schema.json").read_text(encoding="utf-8"))
        self.assertIn("publicationMarker", schema["required"])
        self.assertEqual(["id"], schema["$defs"]["profile"]["required"])
        self.assertEqual({"id", "portrait"}, set(schema["$defs"]["profile"]["properties"]))
        self.assertIn("tooltips", schema["properties"])
        self.assertEqual(
            ["dornfels-profile: nicht-freigegeben", "dornfels-profile: freigegeben"],
            schema["properties"]["publicationMarker"]["enum"],
        )
        for slug in PROFILE_SLUGS:
            profile = json.loads((ROOT / "content" / "character-data-v2" / f"{slug}.json").read_text(encoding="utf-8"))
            with self.subTest(character=slug):
                self.assertEqual("dornfels-profile: freigegeben", profile["publicationMarker"])

    def test_v2_renderer_uses_semantic_sections_without_changing_source_values(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        self.assertIn("function rawDataContent(sourceData, tooltipData = {}, spellLexicon = new Map())", renderer)
        self.assertIn('addMain("Eigenschaften"', renderer)
        self.assertIn('addMain("Fertigkeiten"', renderer)
        self.assertIn('addMain("Magie"', renderer)
        self.assertIn('addMain("Ausrüstung"', renderer)
        self.assertIn('label === "Charakterprofil"', renderer)
        self.assertIn('label === "Körperdaten"', renderer)
        self.assertIn('label === "Eigenschaften und Grundwerte"', renderer)
        self.assertIn('label === "Lebenswerte"', renderer)
        self.assertIn('label === "Modifikatoren der Fertigkeitsgruppen"', renderer)
        self.assertIn('label === "Fertigkeiten"', renderer)
        self.assertIn('label === "Erlernte Zauber"', renderer)
        self.assertIn('label === "Waffen"', renderer)
        self.assertIn("sourceTable.section.slice(1)", renderer)
        self.assertIn("target.append(rawDataContent(d.sourceData, d.tooltips || {}, spellLexicon))", renderer)
        self.assertNotIn("Quelldokument:", renderer)

        for slug in PROFILE_SLUGS:
            profile = json.loads((ROOT / "content" / "character-data-v2" / f"{slug}.json").read_text(encoding="utf-8"))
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

    def test_v2_spell_names_load_effect_tooltips_from_the_central_lexicon(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        lexicon = json.loads((ROOT / "content" / "zauberlexikon.json").read_text(encoding="utf-8"))
        self.assertIn('d.schemaVersion === 2', renderer)
        self.assertIn('"../content/zauberlexikon.json"', renderer)
        self.assertIn('const spellListLevelId = (listName, level) =>', renderer)
        self.assertIn('spellListLevelId(row["Spruchliste"], row["Spruchstufe"])', renderer)
        self.assertIn('spellLexicon.get(lexiconId)', renderer)
        self.assertIn('if (entry && typeof entry.effect === "string" && entry.effect.trim()) return entry.effect', renderer)
        self.assertIn('target.append(rawDataContent(d.sourceData, d.tooltips || {}, spellLexicon))', renderer)

        ids = [entry["id"] for entry in lexicon["spells"]]
        self.assertEqual(len(ids), len(set(ids)), "Lexikon-IDs müssen eindeutig sein.")
        self.assertTrue(
            all(not entry.get("effect") or entry["effect"].strip() for entry in lexicon["spells"]),
            "Gepflegte Wirkungen dürfen nicht leer sein; wirkungsfreie Stubs bleiben zulässig.",
        )
        def spell_id(list_name, level):
            import unicodedata
            name = (list_name.replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss")
                    .replace("æ", "ae").replace("œ", "oe").replace("ø", "o"))
            name = unicodedata.normalize("NFKD", name)
            name = "".join(char for char in name if not unicodedata.combining(char))
            return "_".join(part for part in re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_").split("_") if part) + "_" + str(int(level))
        lexicon_ids = set(ids)
        for slug in PROFILE_SLUGS:
            profile = json.loads((ROOT / "content" / "character-data-v2" / f"{slug}.json").read_text(encoding="utf-8"))
            spell_table = next(table for table in profile["sourceData"]["tables"] if table["section"] == ["F. Magie", "Erlernte Zauber"])
            for row in spell_table["rows"]:
                if row["Zauber"].strip().casefold() == "nicht vorhanden":
                    continue
                self.assertIn(spell_id(row["Spruchliste"], row["Spruchstufe"]), lexicon_ids, f"{slug}: {row}")

    def test_unoccupied_spell_levels_use_the_agreed_italic_label(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        self.assertIn('renderCell: (header, row, value) =>', renderer)
        self.assertIn('header === "Zauber" && value.trim().toLocaleLowerCase("de") === "nicht vorhanden"', renderer)
        self.assertIn('el("em", "spell-slot-unoccupied", "— Unbesetzt —")', renderer)
        self.assertIn(': null', renderer)

        for slug in PROFILE_SLUGS:
            profile = json.loads((ROOT / "content" / "character-data-v2" / f"{slug}.json").read_text(encoding="utf-8"))
            spell_table = next(table for table in profile["sourceData"]["tables"] if table["section"] == ["F. Magie", "Erlernte Zauber"])
            self.assertTrue(all(isinstance(row.get("Zauber", ""), str) for row in spell_table["rows"]), slug)

    def test_learned_spell_lists_contain_their_own_spell_accordions(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        start = renderer.index('const spellLists = findTable("F", label => label === "Erlernte Spruchlisten")')
        end = renderer.index('magicContent.append(magicNested)', start)
        block = renderer[start:end]
        self.assertIn('const spellListContent = el("div", "nested-accordion")', block)
        self.assertIn('addSub(spellListContent, listName', block)
        self.assertIn('addSub(magicNested, "Erlernte Spruchlisten", spellListContent', block)
        self.assertIn('orderedListNames.forEach(listName =>', block)
        self.assertIn('spellGroups.get(listName)', block)
        self.assertNotIn('addSub(magicNested, listName', block)
        self.assertNotIn('document.createElement("ul")', block)

    def test_empty_craft_specializations_are_hidden_by_renderer(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        start = renderer.index('const specializationTable = findTable("C", label => label === "Handwerksspezialisierungen")')
        end = renderer.index('const languageTable = sections.get("D")[0]', start)
        block = renderer[start:end]
        self.assertIn("specializationTable.rows.some(row =>", block)
        self.assertIn('text.toLocaleLowerCase("de") !== "nicht vorhanden"', block)
        self.assertIn('text !== ""', block)
        self.assertIn("if (hasSpecializationContent)", block)
        self.assertIn('String(value).trim()', block)
        self.assertNotIn("if (specializationTable)", block)

    def test_skill_base_value_column_is_right_aligned(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        stylesheet = (ROOT / "assets" / "site.css").read_text(encoding="utf-8")
        self.assertIn('rightAlignColumns: ["Grundwert"]', renderer)
        self.assertIn('if ((options.rightAlignColumns || []).includes(label)) th.classList.add("table-cell-right")', renderer)
        self.assertIn('if ((options.rightAlignColumns || []).includes(header)) cell.classList.add("table-cell-right")', renderer)
        self.assertIn('.sheet-table th.table-cell-right,', stylesheet)
        self.assertIn('.sheet-table td.table-cell-right { text-align: right; }', stylesheet)
        self.assertIn('table.classList.add("skill-values-table")', renderer)
        self.assertIn('.sheet-table.skill-values-table { width: max-content; max-width: none; table-layout: auto; }', stylesheet)
        self.assertIn('const skillTables = Array.from(target.querySelectorAll(".skill-values-table"))', renderer)
        self.assertIn('const clones = skillTables.map(table => table.cloneNode(true))', renderer)
        self.assertIn('const sharedWidth = Math.max(...clones.map(clone => clone.getBoundingClientRect().width))', renderer)
        self.assertIn('table.style.tableLayout = "fixed"', renderer)
        self.assertIn('.sheet-table.skill-values-table th:last-child,', stylesheet)
        self.assertIn('width: 9rem;', stylesheet)
        self.assertIn('text-align: right;', stylesheet)
        self.assertIn('max-width: none !important;', stylesheet)
        self.assertLess(renderer.index('const skillTables = Array.from(target.querySelectorAll(".skill-values-table"))'), renderer.index('if (typeof window.applyCharacterValueColors'))
        self.assertIn('.sheet-table.skill-values-table td:last-child {', stylesheet)
        self.assertIn('width: 9rem;', stylesheet)
        self.assertIn('min-width: 9rem;', stylesheet)
        self.assertIn('text-align: right;', stylesheet)

    def test_skill_bonus_columns_are_hidden_and_exposed_in_tooltips(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        self.assertIn('function subAccordion(title, content, id, tooltip = "")', renderer)
        self.assertIn('button.dataset.tip=tooltip', renderer)
        self.assertIn('const groupTooltip = [formula, modifierBreakdown].filter(Boolean).join("\\n\\n")', renderer)
        self.assertIn('const groupFormulas = {', renderer)
        self.assertIn('"Beweglichkeit": [', renderer)
        self.assertIn('"Wissen": [', renderer)
        self.assertIn('"Beeinflussung": [', renderer)
        self.assertIn('"Wahrnehmung": [', renderer)
        self.assertIn('const formulaResult = formulaEntries.length && formulaEntries.every(entry => Number.isFinite(entry.numericValue))', renderer)
        self.assertIn('Math.floor(formulaEntries.reduce((sum, entry) => sum + entry.numericValue, 0) / formulaEntries.length - 10)', renderer)
        self.assertNotIn(".toFixed(2)", renderer)
        self.assertIn('"((" + formulaParts.join(" + ") + ") / " + formulaParts.length + " - 10) = "', renderer)
        self.assertIn('(formulaResult === null ? "?" : formulaResult)', renderer)
        self.assertIn('const modifierBreakdown = modifier', renderer)
        self.assertIn('sourceBreakdown(modifier, modifierFields)', renderer)
        self.assertIn('const numericModifier = value => {', renderer)
        self.assertIn('const groupEndValue = formulaResult !== null && modifierValues.every(Number.isFinite)', renderer)
        self.assertIn('formulaResult + modifierValues.reduce((sum, value) => sum + value, 0)', renderer)
        self.assertIn('const displayedBonus = groupEndValue === null ? "?" : (groupEndValue > 0 ? "+" : "") + groupEndValue', renderer)
        self.assertIn('const bonusNode = el("span", "skill-group-bonus", displayedBonus)', renderer)
        self.assertIn('bonusNode.dataset.tip = groupTooltip', renderer)
        self.assertIn('const item = subAccordion(title, card, "profile-v2-skill-group-" + groupIndex++)', renderer)
        self.assertNotIn('groupIndex++, groupTooltip)', renderer)
        self.assertIn('!["Fertigkeitsgruppe", "Berufs-/Rassenbonus", "Individuelle Steigerungen"].includes(header)', renderer)
        self.assertIn('sourceBreakdown(row, ["Berufs-/Rassenbonus", "Individuelle Steigerungen"])', renderer)
        self.assertIn('diceForCell: header => header === "Grundwert" ? "w10" : null', renderer)

        for slug in PROFILE_SLUGS:
            profile = json.loads((ROOT / "content" / "character-data-v2" / f"{slug}.json").read_text(encoding="utf-8"))
            modifier = next(table for table in profile["sourceData"]["tables"] if table["section"] == ["C. Fertigkeiten", "Modifikatoren der Fertigkeitsgruppen"])
            skills = next(table for table in profile["sourceData"]["tables"] if table["section"] == ["C. Fertigkeiten", "Fertigkeiten"])
            self.assertTrue({"Weitere Boni", "Weitere Mali", "Belastungsmalus", "Behinderungsmalus"}.issubset(modifier["headers"]), slug)
            self.assertTrue({"Grundwert", "Berufs-/Rassenbonus", "Individuelle Steigerungen"}.issubset(skills["headers"]), slug)

    def test_skill_group_tooltips_show_rule_formula_with_current_attribute_values(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        self.assertIn('"Beweglichkeit": [', renderer)
        self.assertIn('["AU", "Ausdauer"], ["GE", "Geschick/ Gewandtheit"], ["ST", "Stärke"]', renderer)
        self.assertIn('"Wissen": [', renderer)
        self.assertIn('["IQ", "Intelligenz"], ["IQ", "Intelligenz"], ["IT", "Intuition"]', renderer)
        self.assertIn('"Beeinflussung": [', renderer)
        self.assertIn('["IQ", "Intelligenz"], ["GE", "Geschick/ Gewandtheit"], ["ER", "Erscheinung"]', renderer)
        self.assertIn('"Wahrnehmung": [', renderer)
        self.assertIn('["AU", "Ausdauer"], ["IT", "Intuition"]', renderer)
        self.assertIn('const formulaResult = formulaEntries.length && formulaEntries.every(entry => Number.isFinite(entry.numericValue))', renderer)
        self.assertIn('Math.floor(formulaEntries.reduce((sum, entry) => sum + entry.numericValue, 0) / formulaEntries.length - 10)', renderer)
        self.assertNotIn(".toFixed(2)", renderer)
        self.assertIn('"((" + formulaParts.join(" + ") + ") / " + formulaParts.length + " - 10) = "', renderer)
        self.assertIn('(formulaResult === null ? "?" : formulaResult)', renderer)
        self.assertIn('const modifierBreakdown = modifier', renderer)

        for slug in PROFILE_SLUGS:
            profile = json.loads((ROOT / "content" / "character-data-v2" / f"{slug}.json").read_text(encoding="utf-8"))
            tables = profile["sourceData"]["tables"]
            properties = next(table for table in tables if table["section"] == ["B. Eigenschaften und Grundwerte"])
            labels = {row["Eigenschaft"] for row in properties["rows"]}
            with self.subTest(character=slug):
                self.assertTrue({"Ausdauer", "Geschick/ Gewandtheit", "Stärke", "Intelligenz", "Intuition", "Erscheinung"}.issubset(labels))
                modifiers = next(table for table in tables if table["section"] == ["C. Fertigkeiten", "Modifikatoren der Fertigkeitsgruppen"])
                self.assertEqual({"Beweglichkeit", "Wissen", "Beeinflussung", "Wahrnehmung"},
                                 {row["Fertigkeitsgruppe"] for row in modifiers["rows"]})
                import re
                def numeric(value):
                    value = str(value).strip()
                    # Leere Zellen bedeuten keinen zusätzlichen Modifikator (also 0).
                    if not value:
                        return 0.0
                    match = re.match(r"^([+\-−–]?\s*\d+(?:[.,]\d+)?)", value)
                    self.assertIsNotNone(match, f"Nichtnumerischer Gruppenmodifikator: {value!r}")
                    return float(match.group(1).replace("−", "-").replace("–", "-").replace(",", ".").replace(" ", ""))
                for row in modifiers["rows"]:
                    with self.subTest(character=slug, group=row["Fertigkeitsgruppe"]):
                        property_map = {item["Eigenschaft"]: numeric(item["Grundwert"]) for item in properties["rows"] if item["Eigenschaft"] in {"Ausdauer", "Geschick/ Gewandtheit", "Stärke", "Intelligenz", "Intuition", "Erscheinung"}}
                        formulas = {
                            "Beweglichkeit": [property_map["Ausdauer"], property_map["Geschick/ Gewandtheit"], property_map["Stärke"]],
                            "Wissen": [property_map["Intelligenz"], property_map["Intelligenz"], property_map["Intuition"]],
                            "Beeinflussung": [property_map["Intelligenz"], property_map["Geschick/ Gewandtheit"], property_map["Erscheinung"]],
                            "Wahrnehmung": [property_map["Ausdauer"], property_map["Intuition"]],
                        }
                        base = (sum(formulas[row["Fertigkeitsgruppe"]]) / len(formulas[row["Fertigkeitsgruppe"]])) - 10
                        base = base // 1
                        end_value = int(base) + sum(int(numeric(row[field])) for field in ("Weitere Boni", "Weitere Mali", "Belastungsmalus", "Behinderungsmalus"))
                        self.assertIsInstance(end_value, int)
                        if slug == "druide" and row["Fertigkeitsgruppe"] == "Beweglichkeit":
                            self.assertEqual(-9, end_value)

    def test_body_data_is_rendered_as_value_fields_between_size_and_reaction(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        self.assertIn('const bodyTable = findTable("A", label => label === "Körperdaten")', renderer)
        self.assertIn('const bodySize = bodyRows.find(row => row["Merkmal"] === "Größe")', renderer)
        self.assertIn('const bodyWeight = bodyRows.find(row => row["Merkmal"] === "Gewicht")', renderer)
        self.assertIn('Eigenschaft: "Körpergröße"', renderer)
        self.assertIn('Eigenschaft: "Gewicht"', renderer)
        self.assertIn('propertyRows.splice(reactionIndex, 0, ...bodyFields)', renderer)
        self.assertNotIn('addSub(attributeNested, "Körperdaten"', renderer)
        self.assertNotIn("rawTableCard(bodyTable", renderer)

        for slug in PROFILE_SLUGS:
            profile = json.loads((ROOT / "content" / "character-data-v2" / f"{slug}.json").read_text(encoding="utf-8"))
            tables = profile["sourceData"]["tables"]
            body = next(table for table in tables if table["section"] == ["A. Charakterprofil", "Körperdaten"])
            properties = next(table for table in tables if table["section"] == ["B. Eigenschaften und Grundwerte"])
            labels = [row["Eigenschaft"] for row in properties["rows"]]
            with self.subTest(character=slug):
                self.assertEqual(["Größe", "Gewicht"], [row["Merkmal"] for row in body["rows"]])
                self.assertLess(labels.index("Größe"), labels.index("Reaktion"))
                self.assertEqual("Minimum", body["headers"][1])
                self.assertEqual("Maximum", body["headers"][2])
                self.assertTrue(all(row["Minimum"] and row["Maximum"] for row in body["rows"]))

    def test_attribute_modifiers_are_hidden_and_included_in_each_value_tooltip(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        self.assertIn('const breakdownFields = [', renderer)
        self.assertIn('"Grundwert",', renderer)
        self.assertIn('"Weitere Boni",', renderer)
        self.assertIn('"Weitere Mali",', renderer)
        self.assertIn('"Belastungsmalus",', renderer)
        self.assertIn('"Behinderungsmalus"', renderer)
        self.assertIn('const hasModifierFields = breakdownFields.slice(1).some(field =>', renderer)
        self.assertIn('const breakdown = hasModifierFields ? sourceBreakdown(row, breakdownFields) : ""', renderer)
        self.assertIn('valueTooltip: row => {', renderer)
        self.assertNotIn('detailFields,', renderer)
        self.assertNotIn('detailTooltip: (row, field)', renderer)
        self.assertIn('value.dataset.tip = valueTooltip', renderer)
        self.assertIn('value.tabIndex = 0', renderer)

        for slug in PROFILE_SLUGS:
            profile = json.loads((ROOT / "content" / "character-data-v2" / f"{slug}.json").read_text(encoding="utf-8"))
            properties = next(
                table for table in profile["sourceData"]["tables"]
                if table["section"] == ["B. Eigenschaften und Grundwerte"]
            )
            expected_fields = {
                "Eigenschaft", "Grundwert", "Weitere Boni", "Weitere Mali",
                "Belastungsmalus", "Behinderungsmalus"
            }
            with self.subTest(character=slug):
                self.assertTrue(expected_fields.issubset(set(properties["headers"])))
                self.assertTrue(properties["rows"])
                self.assertTrue(all(
                    all(field in row and isinstance(row[field], str) for field in expected_fields)
                    for row in properties["rows"]
                ))

    def test_renderer_restores_contextual_dice_and_source_breakdown_tooltips(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        self.assertIn("function appendDiceImage", renderer)
        self.assertIn('appendW10Pair(cell, SHARED_TOOLTIPS.dice.attackParry)', renderer)
        self.assertIn('appendDiceImage(cell, "w6", "W6")', renderer)
        self.assertIn('primary.includes(row["Eigenschaft"]) || row["Eigenschaft"] === "Ausweichen"', renderer)
        self.assertIn('row["Eigenschaft"] === "Initiative") return "w6"', renderer)
        self.assertIn("sourceBreakdown(row", renderer)
        self.assertIn('return "Aufschlüsselung: " + parts.join("; ");', renderer)
        self.assertNotIn("der Renderer berechnet daraus keinen Endwert", renderer)
        self.assertNotIn("Die Angaben werden unverändert gezeigt", renderer)
        self.assertIn('attributeScaleValues: primary', renderer)
        self.assertIn('scaleColumns: ["Grundwert"]', renderer)
        self.assertIn('!["Fertigkeitsgruppe", "Berufs-/Rassenbonus", "Individuelle Steigerungen"].includes(header)', renderer)
        self.assertIn('spellTable.headers.filter(header => header !== "Spruchliste")', renderer)
        self.assertIn('wealth.headers.filter(header => header !== "Geldart" && header !== "Anzahl")', renderer)
        self.assertIn('diceForCell: header => header === "Grundwert" ? "w10" : null', renderer)
        self.assertIn('columnOrder', renderer)
        self.assertIn('["Zauber", "Spruchstufe"]', renderer)
        self.assertIn('dice === "w6" && (header === "Schaden" || header === "Grundschaden")', renderer)
        self.assertIn('rawValueGrid(wealth, "Geldart", "Anzahl"', renderer)
        self.assertNotIn("profileDetails(", renderer)

    def test_dice_values_use_a_compact_flex_row_independent_of_label_width(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        start = renderer.index("function rawValueGrid(")
        end = renderer.index("\n  function sourceBreakdown(", start)
        value_grid = renderer[start:end]
        self.assertIn('el("div", "sheet-value-roll")', value_grid)
        self.assertIn('rollRow.style.display = "inline-flex"', value_grid)
        self.assertIn('rollRow.style.gap = "6px"', value_grid)
        self.assertIn('rollRow.append(value)', value_grid)
        self.assertIn('appendDiceImage(rollRow, "w6"', value_grid)
        self.assertNotIn('field.style.gridTemplateColumns', value_grid)
        self.assertNotIn('labelNode.style.gridColumn', value_grid)
        self.assertIn('rollRow.append(el("span", "initiative-modifier"', value_grid)

    def test_dice_icons_are_inline_and_initiative_replaces_w6_notation(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        self.assertIn('W(?:6)?(.*)$/i.exec(valueText.trim())', renderer)
        start = renderer.index("function rawValueGrid(")
        end = renderer.index("\n  function sourceBreakdown(", start)
        value_grid = renderer[start:end]
        self.assertIn('el("div", "sheet-value-roll")', value_grid)
        self.assertIn('rollRow.style.display = "inline-flex"', value_grid)
        self.assertIn('rollRow.style.gap = "6px"', value_grid)
        self.assertIn('rollRow.append(value)', value_grid)
        self.assertIn('appendDiceImage(rollRow, "w6"', value_grid)
        self.assertIn('rollRow.append(el("span", "initiative-modifier", initiativeRoll[2].trim()))', value_grid)
        self.assertNotIn('field.style.gridTemplateColumns', value_grid)
        self.assertNotIn('labelNode.style.gridColumn', value_grid)
        self.assertNotIn('document.createTextNode(initiativeRoll[2])', value_grid)

        # Der Renderer ist die gemeinsame Darstellungslogik; Profilwerte bleiben in den JSON-Daten.
        self.assertIn('rawValueGrid(propertyDisplayTable', renderer)

    def test_value_grid_defines_value_element_before_using_it(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        start = renderer.index("function rawValueGrid(")
        end = renderer.index("\n  function sourceBreakdown(", start)
        value_grid = renderer[start:end]
        definition = 'const value = el("strong", valueClasses.join(" "), valueText);'
        self.assertIn(definition, value_grid)
        self.assertLess(value_grid.index(definition), value_grid.index("value.textContent = initiativeRoll[1]"))
        self.assertLess(value_grid.index(definition), value_grid.index("field.append(value)"))

    def test_evasion_and_initiative_values_show_their_dice_symbols(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        self.assertIn('row["Eigenschaft"] === "Ausweichen") return "w20"', renderer)
        self.assertIn('row["Eigenschaft"] === "Initiative") return "w6"', renderer)
        self.assertIn('const initiativeRoll = dice === "w6" && label === "Initiative"', renderer)
        self.assertIn('initiative: "Initiative: Wirf die angegebene Anzahl W6', renderer)
        self.assertIn('SHARED_TOOLTIPS.dice.initiative', renderer)
        self.assertIn('appendDiceImage(rollRow, "w6"', renderer)

        for slug in PROFILE_SLUGS:
            profile = json.loads((ROOT / "content" / "character-data-v2" / f"{slug}.json").read_text(encoding="utf-8"))
            properties = next(
                table for table in profile["sourceData"]["tables"]
                if table["section"] == ["B. Eigenschaften und Grundwerte"]
            )
            rows = {row["Eigenschaft"]: row for row in properties["rows"]}
            with self.subTest(character=slug):
                self.assertIn("Ausweichen", rows)
                self.assertIn("Initiative", rows)
                self.assertRegex(rows["Initiative"]["Grundwert"], r"^[0-9]+W(?:6)?")
                self.assertRegex(rows["Ausweichen"]["Grundwert"], r"^[0-9]+$")

    def test_shared_tooltip_library_supplies_general_explanations_for_all_profiles(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        self.assertIn("const SHARED_TOOLTIPS = Object.freeze({", renderer)
        self.assertIn('const sharedKey = [sectionCode, sectionLabel(table), field].join("|")', renderer)
        self.assertIn("const sharedTooltip = SHARED_TOOLTIPS.fields[sharedKey]", renderer)
        self.assertIn("return typeof sharedTooltip === \"function\" ? sharedTooltip(row) : sharedTooltip || \"\"", renderer)
        self.assertIn('"F|Magische Fertigkeiten|Wert"', renderer)
        self.assertIn('"F|Erlernte Zauber|Spruchstufe"', renderer)
        self.assertIn('"E|Waffen|Angriff"', renderer)
        self.assertIn('"E|Waffen|Parade"', renderer)
        self.assertIn('"E|Waffen|Schaden"', renderer)
        self.assertIn('"E|Rüstungen|Rüstungsschutz"', renderer)
        self.assertIn('"E|Rüstungen|Behinderung"', renderer)
        self.assertIn('"E|Sonstige Ausrüstung|Gesamtbelastung"', renderer)
        self.assertIn("SHARED_TOOLTIPS.dice.rawProperty", renderer)
        self.assertIn("SHARED_TOOLTIPS.dice.attackParry", renderer)

        # Die gemeinsamen Texte gelten profilübergreifend; individuelle Einträge bleiben in den JSON-Daten.
        for slug in PROFILE_SLUGS:
            profile = json.loads((ROOT / "content" / "character-data-v2" / f"{slug}.json").read_text(encoding="utf-8"))
            with self.subTest(character=slug):
                self.assertEqual(2, profile["schemaVersion"])
                self.assertIsInstance(profile.get("tooltips", {}).get("entries", []), list)
        self.assertLess(renderer.index("if (entry) {"), renderer.index("SHARED_TOOLTIPS.fields[sharedKey]"))

    def test_shared_field_tooltip_keys_match_real_v2_tables_and_columns(self):
        import re

        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        registry_start = renderer.index("fields: Object.freeze({")
        registry_end = renderer.index("\n    })", registry_start)
        registry_source = renderer[registry_start:registry_end]
        keys = re.findall(r'"([EF]\|[^"]+)"\s*:', registry_source)
        self.assertTrue(keys, "Keine zentralen Feld-Tooltip-Schlüssel gefunden.")
        # Diese Feldnamen gehören zum älteren Schema-v1-Ausrüstungsmodell.
        # Die v2-Rohdatentabellen verwenden die getrennten Grund- und Modifikatorfelder.
        legacy_only_keys = {
            "E|Waffen|Angriff",
            "E|Waffen|Angriff (belastet)",
            "E|Waffen|Parade",
            "E|Waffen|Parade (belastet)",
            "E|Waffen|Schaden",
            "E|Waffen|Bruchfaktor",
            "E|Rüstungen|Behinderung",
            "E|Rüstungen|Bruchfaktor",
        }
        self.assertTrue(legacy_only_keys.issubset(set(keys)))
        self.assertIn('SHARED_TOOLTIPS.fields["E|Rüstungen|Bruchfaktor"]', renderer)
        self.assertIn('SHARED_TOOLTIPS.fields["E|Waffen|Bruchfaktor"]', renderer)
        v2_keys = [key for key in keys if key not in legacy_only_keys]

        for slug in PROFILE_SLUGS:
            profile = json.loads((ROOT / "content" / "character-data-v2" / f"{slug}.json").read_text(encoding="utf-8"))
            tables = profile["sourceData"]["tables"]
            for key in v2_keys:
                code, label, field = key.split("|", 2)
                matching_tables = [
                    table for table in tables
                    if table["section"][0].strip().startswith(code + ".")
                    and (table["section"][1] if len(table["section"]) > 1 else table["section"][0][3:].strip()) == label
                ]
                with self.subTest(character=slug, tooltip_key=key):
                    self.assertTrue(matching_tables, f"Kein Quelltabellen-Match für {key}")
                    self.assertTrue(
                        any(field in table["headers"] for table in matching_tables),
                        f"Spalte {field!r} fehlt für {key}",
                    )

    def test_v2_equipment_renderer_uses_current_weapon_and_armor_columns_without_rendering_burden_assessment(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        self.assertIn('const pair = value =>', renderer)
        self.assertIn('const extra = value =>', renderer)
        self.assertIn('const attackCommon = common("attack", "loadedAttack")', renderer)
        self.assertIn('const parryCommon = common("parry", "loadedParry")', renderer)
        self.assertIn('renderHeader: label => label === "Attacke"', renderer)
        self.assertIn('renderCell,', renderer)
        self.assertIn('values.loaded !== values.value', renderer)
        self.assertIn('"Belasteter Gesamtbonus: " + fmt(values.loaded)', renderer)
        self.assertIn('"Quelltexte der zusätzlichen Modifikatoren:"', renderer)
        self.assertIn('appendW10Pair(cell, SHARED_TOOLTIPS.dice.attackParry)', renderer)
        self.assertIn('data.specific !== 0', renderer)
        self.assertIn('data.bonus !== 0', renderer)
        self.assertNotIn('cell.append(document.createTextNode(" (" + data.loaded + ")"))', renderer)
        self.assertNotIn('hiddenColumns: ["Besonderheiten"]', renderer[renderer.index('const weapons = findTable("E"'):renderer.index('const armor = findTable("E"')])
        self.assertNotIn('label === "Belastungsauswertung"', renderer)
        self.assertNotIn('"profile-v2-burden-assessment"', renderer)
        self.assertNotIn('"E|Belastungsauswertung|', renderer)
        self.assertIn('const armorView = {', renderer)
        self.assertIn('header === "Behinderung Beweglichkeit" ? "Behinderung" : header', renderer)
        self.assertIn('header !== "Behinderung Gewandtheit"', renderer)
        self.assertIn('Behinderung: row["Behinderung Beweglichkeit"] + " / " + row["Behinderung Gewandtheit"]', renderer)
        self.assertIn('"Beweglichkeit " + row["Behinderung Beweglichkeit"] + " / Gewandtheit " + row["Behinderung Gewandtheit"]', renderer)
        self.assertIn('Die aufgeführten Mali gelten, solange das jeweilige Rüstungsteil getragen wird.', renderer)

        expected_columns = {
            "Waffen": {
                "Grund-A", "Grund-P", "Grundschaden", "Attributsbonus A/P",
                "Berufs-/Spezialbonus A/P", "Schadensbonus Attribut",
                "Schadensbonus Beruf/Spezial", "Zusätzliche A/P-Modifikatoren", "Belastung"
            },
            "Rüstungen": {
                "Rüstungsteil", "Rüstungsschutz", "Belastung",
                "Behinderung Beweglichkeit", "Behinderung Gewandtheit"
            }
        }
        for slug in PROFILE_SLUGS:
            profile = json.loads((ROOT / "content" / "character-data-v2" / f"{slug}.json").read_text(encoding="utf-8"))
            tables = profile["sourceData"]["tables"]
            # Die entfernte Belastungsauswertung darf nicht mehr in den Quelldaten vorkommen.
            self.assertFalse(any(
                len(table["section"]) > 1 and table["section"][1] == "Belastungsauswertung"
                for table in tables
            ))
            for label, required_headers in expected_columns.items():
                table = next(
                    table for table in tables
                    if len(table["section"]) > 1 and table["section"][1] == label
                )
                with self.subTest(character=slug, table=label):
                    self.assertTrue(required_headers.issubset(set(table["headers"])))

    def test_weapon_table_uses_four_summary_columns_and_keeps_source_breakdowns_on_bonuses(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        start = renderer.index('const weapons = findTable("E"')
        end = renderer.index('const armor = findTable("E"', start)
        weapon_renderer = renderer[start:end]
        for column in ('"Waffe"', '"Attacke"', '"Parade"', '"Schaden"', '"Belastung"'):
            self.assertIn(column, weapon_renderer)
        for hidden_source_column in ('"Attributsbonus A/P"', '"Berufs-/Spezialbonus A/P"',
                                     '"Schadensbonus Attribut"', '"Schadensbonus Beruf/Spezial"',
                                     '"Zusätzliche A/P-Modifikatoren"'):
            self.assertNotIn(hidden_source_column + '",', weapon_renderer)
        self.assertIn('Überlebensinstinkt', json.dumps(json.loads(
            (ROOT / "content" / "character-data-v2" / "heiler.json").read_text(encoding="utf-8")
        )["sourceData"]["tables"], ensure_ascii=False))
        self.assertIn('Lederrüstung', json.dumps(json.loads(
            (ROOT / "content" / "character-data-v2" / "dieb.json").read_text(encoding="utf-8")
        )["sourceData"]["tables"], ensure_ascii=False))
        self.assertIn('Langbogen', json.dumps(json.loads(
            (ROOT / "content" / "character-data-v2" / "waldlaeufer.json").read_text(encoding="utf-8")
        )["sourceData"]["tables"], ensure_ascii=False))
        self.assertIn('bonus.dataset.tip = data.tooltip', weapon_renderer)
        self.assertIn('bonus.tabIndex = 0', weapon_renderer)
        self.assertIn('Gemeinsame Aufschlüsselung für', weapon_renderer)

    def test_weapon_loaded_totals_are_in_headers_and_weapon_tooltips_keep_all_source_fields(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        start = renderer.index('const weapons = findTable("E"')
        end = renderer.index('const armor = findTable("E"', start)
        weapon_renderer = renderer[start:end]
        self.assertIn('"Attributsbonus A/P (Attacke)"', weapon_renderer)
        self.assertIn('"Berufs-/Spezialbonus A/P (Attacke)"', weapon_renderer)
        self.assertIn('"Attributsbonus A/P (Parade)"', weapon_renderer)
        self.assertIn('"Berufs-/Spezialbonus A/P (Parade)"', weapon_renderer)
        self.assertIn('"Schadensbonus Attribut"', weapon_renderer)
        self.assertIn('"Schadensbonus Beruf/Spezial"', weapon_renderer)
        self.assertIn('"Zusätzliche A/P-Modifikatoren"', weapon_renderer)
        self.assertIn('"Grund-A"', weapon_renderer)
        self.assertIn('"Grund-P"', weapon_renderer)
        self.assertIn('"Grundschaden"', weapon_renderer)
        self.assertIn('values.loaded !== values.value', weapon_renderer)
        self.assertIn('if (values.value !== 0 || values.loaded !== 0)', weapon_renderer)
        self.assertIn('data.specific !== 0', weapon_renderer)
        self.assertIn('data.bonus !== 0', weapon_renderer)
        self.assertNotIn('data.loaded', weapon_renderer)
        self.assertNotIn('data.base + " ("', weapon_renderer)

    def test_main_profile_sections_reuse_the_five_musterseite_svg_icons(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        self.assertIn("const MAIN_SECTION_ICONS = {", renderer)
        expected = {
            "Hintergrundgeschichte": "M8 2h8l4 4v16H8z",
            "Eigenschaften": "m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-2-5.8L4 11l6-2.2L12 3Z",
            "Fertigkeiten": "m14.5 17.5 3 3L22 16l-3-3",
            "Magie": "m15 4 5 5M4 20 16 8",
            "Ausrüstung": "M5 8h14a2 2 0 0 1 2 2v10H3V10a2 2 0 0 1 2-2Z",
        }
        for title, path in expected.items():
            self.assertIn(f'"{title}": [', renderer)
            self.assertIn(path, renderer)
        self.assertIn('icon.setAttribute("aria-hidden", "true")', renderer)
        self.assertIn('button.append(icon)', renderer)
        self.assertIn('button.append(el("span", "", title))', renderer)

    def test_archived_zauberer_tooltips_are_preserved_and_mapped_without_changing_source_rows(self):
        archived = json.loads((ROOT / "_Archiv" / "content" / "zauberer.json").read_text(encoding="utf-8"))
        profile = json.loads((ROOT / "content" / "character-data-v2" / "zauberer.json").read_text(encoding="utf-8"))
        metadata = profile["tooltips"]
        self.assertEqual(72, len(metadata["entries"]))
        self.assertEqual(12, len(metadata["unmapped"]))
        self.assertEqual(1, sum("conditional" in entry for entry in metadata["entries"]))

        def archived_tooltip_texts(value):
            found = []
            if isinstance(value, dict):
                for key, child in value.items():
                    if key == "tooltip" and isinstance(child, str):
                        found.append(child)
                    elif key == "conditionalTooltip" and isinstance(child, dict) and isinstance(child.get("text"), str):
                        found.append(child["text"])
                    else:
                        found.extend(archived_tooltip_texts(child))
            elif isinstance(value, list):
                for child in value:
                    found.extend(archived_tooltip_texts(child))
            return found

        saved_texts = [entry["text"] for entry in metadata["entries"]]
        saved_texts.extend(entry["text"] for entry in metadata["unmapped"])
        saved_texts.extend(entry["conditional"]["text"] for entry in metadata["entries"] if "conditional" in entry)
        self.assertCountEqual(archived_tooltip_texts(archived), saved_texts)

        tables = profile["sourceData"]["tables"]
        for entry in metadata["entries"]:
            matching_tables = [table for table in tables if table["section"] == entry["section"]]
            self.assertTrue(matching_tables, entry)
            self.assertTrue(
                any(all(row.get(key) == value for key, value in entry["match"].items()) and entry["field"] in row
                    for table in matching_tables for row in table["rows"]),
                entry,
            )
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        self.assertIn("function rawDataContent(sourceData, tooltipData = {}, spellLexicon = new Map())", renderer)
        self.assertIn("const tooltipFor = (table, row, field) =>", renderer)
        self.assertIn("rawDataContent(d.sourceData, d.tooltips || {}, spellLexicon)", renderer)

    def test_existing_profile_illustrations_are_valid_and_have_alt_text(self):
        for slug in PROFILE_SLUGS:
            profile = json.loads((ROOT / "content" / "character-data-v2" / f"{slug}.json").read_text(encoding="utf-8"))
            details = profile["profile"]
            if "portrait" not in details:
                continue
            image_path = (ROOT / "content" / "character-data-v2" / details["portrait"]).resolve()
            with self.subTest(character=slug):
                self.assertTrue(image_path.is_file(), f"Profilbild fehlt: {image_path}")
                self.assertNotIn("portraitAlt", details)
                self.assertIn('image.alt = "Berufsillustration: " + characterLabel;', (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8"))



    def test_equipment_tables_hide_besonderheiten_column(self):
        renderer = (ROOT / "assets" / "character-profile-renderer.js").read_text(encoding="utf-8")
        self.assertIn('hiddenColumns: ["Besonderheiten"]', renderer)
        self.assertEqual(1, renderer.count('hiddenColumns: ["Besonderheiten"]'))
        self.assertIn('const visibleHeaders = sourceTable.headers.filter(header => !(options.hiddenColumns || []).includes(header));', renderer)

if __name__ == "__main__":
    unittest.main()
