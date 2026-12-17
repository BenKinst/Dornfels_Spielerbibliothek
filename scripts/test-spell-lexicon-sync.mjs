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
      { id: "schutz-wind", name: "Schutz", effect: "Wirkung A aus dem Lexikon." },
      { id: "gleicher-zauber", legacyIds: ["gleicher-zauber-alt"], name: "Gleicher Zauber", effect: "Zentrale Wirkung." },
      { id: "anderer-name", name: "Andere Bezeichnung", effect: "Zentrale Wirkung." },
      { id: "gesetz_des_windes_1", name: "Buchbezeichnung statt Profilname", effect: "Bereits gepflegte Wirkung bleibt erhalten." }
    ]
  });
  writeJson(profileFile, {
    schemaVersion: 1,
    profile: { name: "Test" },
    magic: { spellGroups: [
      { name: "Gesetz des Windes", spells: [
        { name: "Schutz", level: 1 },
        { name: "Gleicher Zauber", lexiconId: "gleicher-zauber-alt", level: 2 },
        { name: "Neuer Zauber", level: 3 }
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

  let result = run();
  assert.equal(result.status, 0, result.stderr || result.stdout);

  let profile = readJson(profileFile);
  let lexicon = readJson(lexiconFile);
  const spells = profile.magic.spellGroups.flatMap(group => group.spells);

  assert.equal(spells[0].lexiconId, "schutz-wind",
    "Ein Zauber ohne ID wird anhand eines eindeutigen Namens zugeordnet.");
  assert.equal(spells[1].lexiconId, "gleicher-zauber-alt",
    "Eine bestehende Legacy-ID bleibt für ältere Profilreferenzen auflösbar.");
  assert.ok(spells[2].lexiconId, "Ein neuer Zauber erhält eine lexiconId.");
  assert.ok(spells.every(spell => !Object.hasOwn(spell, "effect")),
    "Charakterprofile dürfen keine Wirkungsbeschreibungen enthalten.");
  assert.equal(lexicon.spells.find(entry => entry.id === "schutz-wind").effect,
    "Wirkung A aus dem Lexikon.",
    "Eine vorhandene Lexikonwirkung bleibt unverändert.");
  const newV1Entry = lexicon.spells.find(entry => entry.id === spells[2].lexiconId);
  assert.equal(newV1Entry.name, "Neuer Zauber");
  assert.equal(Object.hasOwn(newV1Entry, "effect"), false,
    "Ein neuer Lexikoneintrag bleibt bis zur Regelwerksprüfung ohne erfundene Wirkung.");

  const newV2Entry = lexicon.spells.find(entry => entry.id === "gesetz_des_windes_2");
  assert.ok(newV2Entry, "Schema v2 bildet die ID aus Spruchliste und Spruchstufe.");
  assert.equal(newV2Entry.name, "Neuer Zauber aus v2");
  assert.equal(Object.hasOwn(newV2Entry, "effect"), false,
    "Ein v2-Lexikonstub erhält keine automatisch erzeugte Wirkung.");
  assert.equal(lexicon.spells.find(entry => entry.id === "gesetz_des_windes_1").effect,
    "Bereits gepflegte Wirkung bleibt erhalten.",
    "Die Zuordnung verwendet die Listen-ID und nicht den abweichenden Zaubernamen.");
  assert.equal(lexicon.spells.find(entry => entry.id === "gesetz_des_windes_3").name, "Schutz",
    "Gleichnamige Zauber auf unterschiedlichen Stufen erhalten getrennte Lexikon-IDs.");
  assert.equal(lexicon.spells.find(entry => entry.id === "rituelle_reinigung_und_oberflaechenheilung_1").name,
    "Abweichender Profilname",
    "Umlaute und lange Spruchlistennamen werden stabil in IDs umgewandelt.");
  assert.equal(lexicon.spells.some(entry => entry.id === "gesetz_des_windes_4"), false,
    "Nicht vorhandene Zauberplätze erzeugen keinen Lexikoneintrag.");
  assert.equal(fs.readFileSync(v2ProfileFile, "utf8"), originalV2Text,
    "Schema-v2-Rohdaten bleiben bytegenau unverändert.");
  assert.equal(readJson(v2ProfileFile).sourceData.tables[0].rows.length, 5,
    "Auch der ursprüngliche Tabelleninhalt einschließlich Nicht-vorhanden-Zeile bleibt erhalten.");

  result = run(["--check"]);
  assert.equal(result.status, 0, result.stderr || result.stdout);

  // Gleiche Namen im Lexikon müssen bei einer neuen Profilzuordnung
  // ohne explizite lexiconId als mehrdeutig erkannt werden.
  lexicon.spells.push({ id: "schutz-feuer", name: "Schutz", effect: "Wirkung B aus dem Lexikon." });
  writeJson(lexiconFile, lexicon);
  writeJson(profileFile, {
    schemaVersion: 1,
    profile: { name: "Mehrdeutig" },
    magic: { spellGroups: [{ name: "Liste", spells: [{ name: "Schutz", level: 1 }] }] }
  });
  result = run();
  assert.notEqual(result.status, 0, "Mehrdeutige Namen müssen eine explizite lexiconId erfordern.");
  assert.match(result.stderr, /Mehrere Lexikoneinträge heißen/);

  // Ein effect-Feld im Profil wird konsequent zurückgewiesen.
  writeJson(profileFile, {
    schemaVersion: 1,
    profile: { name: "Verbotenes Wirkungsfeld" },
    magic: { spellGroups: [{ name: "Liste", spells: [
      { name: "Schutz", lexiconId: "schutz-wind", effect: "Doppelte Wirkung", level: 1 }
    ] }] }
  });
  result = run();
  assert.notEqual(result.status, 0, "Wirkungsbeschreibungen im Profil müssen abgewiesen werden.");
  assert.match(result.stderr, /Wirkungen gehören ausschließlich ins zentrale Zauberlexikon/);

  // Eine lexiconId darf nicht auf einen anders benannten Eintrag zeigen.
  writeJson(profileFile, {
    schemaVersion: 1,
    profile: { name: "Falsche Referenz" },
    magic: { spellGroups: [{ name: "Liste", spells: [
      { name: "Falscher Name", lexiconId: "schutz-wind", level: 1 }
    ] }] }
  });
  result = run();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Name passt nicht zur lexiconId/);

  console.log("OK: Schema v1 und v2, listen-/stufenbasierte IDs, unabhängige Zaubernamen, Rohdatenerhalt und zentrale Wirkungsdaten geprüft.");
} finally {
  fs.rmSync(tempRoot, { recursive: true, force: true });
}
