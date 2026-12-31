import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const syncScript = path.join(projectRoot, "scripts", "sync-spell-lexicon.mjs");
const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "dornfels-spell-sync-"));

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + "\n");
}
function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}
function run(args = []) {
  return spawnSync(process.execPath, [syncScript, ...args], {
    cwd: tempRoot, encoding: "utf8"
  });
}

try {
  const content = path.join(tempRoot, "content");
  const lexiconFile = path.join(content, "zauberlexikon.json");
  const profileFile = path.join(content, "charakter.json");
  const v2ProfileFile = path.join(content, "character-data-v2", "zauberer.json");

  writeJson(lexiconFile, {
    schemaVersion: 1,
    spells: [
      { id: "schutz-wind", effect: "Wirkung A aus dem Lexikon." },
      { id: "gleicher-zauber", effect: "Zentrale Wirkung." },
      { id: "anderer-name", effect: "Zentrale Wirkung." },
      { id: "neuer-zauber" },
      { id: "gesetz_des_windes_1", effect: "Bereits gepflegte Wirkung bleibt erhalten." }
    ]
  });
  writeJson(profileFile, {
    schemaVersion: 1,
    profile: { name: "Test" },
    magic: { spellGroups: [
      { name: "Gesetz des Windes", spells: [
        { name: "Schutz", lexiconId: "schutz-wind", level: 1 },
        { name: "Gleicher Zauber", lexiconId: "gleicher-zauber", level: 2 },
        { name: "Neuer Zauber", lexiconId: "neuer-zauber", level: 3 }
      ] }
    ] }
  });

  const v2Profile = {
    schemaVersion: 2,
    profile: { id: "zauberer", name: "Der Zauberer" },
    sourceData: {
      source: "test.md",
      tables: [
        {
          section: ["F. Magie", "Erlernte Zauber"],
          headers: ["Spruchliste", "Spruchstufe", "Zauber"],
          rows: [
            { "Spruchliste": "Gesetz des Windes", "Spruchstufe": "1", "Zauber": "Schutz" },
            { "Spruchliste": "Gesetz des Windes", "Spruchstufe": "2", "Zauber": "Neuer Zauber aus v2" },
            { "Spruchliste": "Gesetz des Windes", "Spruchstufe": "3", "Zauber": "Schutz" },
            { "Spruchliste": "Gesetz des Windes", "Spruchstufe": "4", "Zauber": "Nicht vorhanden" },
            { "Spruchliste": "Rituelle Reinigung und Oberflächenheilung", "Spruchstufe": "1", "Zauber": "Abweichender Profilname" }
          ]
        }
      ]
    }
  };
  writeJson(v2ProfileFile, v2Profile);
  const originalV2Text = fs.readFileSync(v2ProfileFile, "utf8");

  // Eine reine öffentliche Profilvorlage enthält keine Zauber-Rohdaten.
  // Sie muss beim Abgleich übersprungen werden, während vollständige v2-Profile geprüft bleiben.
  writeJson(path.join(content, "character-data-v2", "priester.json"), {
    schemaVersion: 2,
    profile: {
      id: "priester",
      name: "Der Priester",
      portrait: "../../assets/Priester_Beruf.jpg"
    }
  });

  let result = run();
  assert.equal(result.status, 0, result.stderr || result.stdout);

  const profile = readJson(profileFile);
  const lexicon = readJson(lexiconFile);
  const spells = profile.magic.spellGroups.flatMap(group => group.spells);
  assert.ok(spells.every(spell => !Object.hasOwn(spell, "effect")),
    "Charakterprofile dürfen keine Wirkungsbeschreibungen enthalten.");
  assert.equal(lexicon.spells.find(entry => entry.id === "schutz-wind").effect,
    "Wirkung A aus dem Lexikon.", "Vorhandene Wirkungen bleiben unverändert.");
  assert.ok(lexicon.spells.some(entry => entry.id === "neuer-zauber" && !Object.hasOwn(entry, "effect")),
    "Ein fehlender Lexikoneintrag wird als Stub nur mit ID angelegt.");

  for (const entry of lexicon.spells) {
    assert.ok(Object.keys(entry).every(key => ["id", "effect"].includes(key)),
      "Lexikoneinträge dürfen ausschließlich ID und Wirkung enthalten.");
    assert.equal(typeof entry.id, "string");
    assert.ok(!Object.hasOwn(entry, "name"));
    assert.ok(!Object.hasOwn(entry, "legacyIds"));
    assert.ok(!Object.hasOwn(entry, "source"));
  }

  assert.ok(lexicon.spells.some(entry => entry.id === "gesetz_des_windes_2"),
    "Schema v2 bildet die ID aus Spruchliste und Spruchstufe.");
  assert.ok(!Object.hasOwn(lexicon.spells.find(entry => entry.id === "gesetz_des_windes_2"), "effect"),
    "Ein v2-Lexikonstub erhält keine automatisch erzeugte Wirkung.");
  assert.equal(lexicon.spells.find(entry => entry.id === "gesetz_des_windes_1").effect,
    "Bereits gepflegte Wirkung bleibt erhalten.",
    "Die Zuordnung verwendet die Listen-ID und nicht den abweichenden Zaubernamen.");
  assert.ok(lexicon.spells.some(entry => entry.id === "gesetz_des_windes_3"),
    "Gleichnamige Zauber auf unterschiedlichen Stufen erhalten getrennte Lexikon-IDs.");
  assert.ok(lexicon.spells.some(entry => entry.id === "rituelle_reinigung_und_oberflaechenheilung_1"),
    "Lange Spruchlistennamen werden stabil in IDs umgewandelt.");
  assert.equal(lexicon.spells.some(entry => entry.id === "gesetz_des_windes_4"), false,
    "Nicht vorhandene Zauberplätze erzeugen keinen Lexikoneintrag.");
  assert.equal(fs.readFileSync(v2ProfileFile, "utf8"), originalV2Text,
    "Schema-v2-Rohdaten bleiben bytegenau unverändert.");

  result = run(["--check"]);
  assert.equal(result.status, 0, result.stderr || result.stdout);

  writeJson(profileFile, {
    schemaVersion: 1,
    profile: { name: "Ohne Referenz" },
    magic: { spellGroups: [{ name: "Liste", spells: [{ name: "Zauber ohne ID", level: 1 }] }] }
  });
  result = run();
  assert.notEqual(result.status, 0, "Schema-v1-Zauber ohne explizite lexiconId müssen erkannt werden.");
  assert.match(result.stderr, /benötigt eine explizite lexiconId/);

  // Das Lexikon weist zusätzliche Felder ausdrücklich zurück.
  const invalidLexicon = readJson(lexiconFile);
  invalidLexicon.spells.push({ id: "unzulässig", name: "Name im Lexikon" });
  writeJson(lexiconFile, invalidLexicon);
  result = run();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /ausschließlich eine nichtleere id/);

  console.log("OK: Schema v1/v2, IDs, ID-/Wirkungs-only-Lexikon, Rohdatenerhalt und zentrale Wirkungsdaten geprüft.");
} finally {
  fs.rmSync(tempRoot, { recursive: true, force: true });
}
