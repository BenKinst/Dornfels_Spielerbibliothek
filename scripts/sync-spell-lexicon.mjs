#!/usr/bin/env node
/**
 * Gleicht Zauber aus Charakterprofilen mit dem zentralen Zauberlexikon ab.
 *
 * Verwendung:
 *   node scripts/sync-spell-lexicon.mjs         # fehlende IDs (v1) und Lexikon-Stubs anlegen
 *   node scripts/sync-spell-lexicon.mjs --check  # nur prüfen, nichts verändern
 *
 * Datenhoheit:
 *   - Zauberwirkungen werden ausschließlich in content/zauberlexikon.json gepflegt.
 *   - Schema v1: Das Skript darf lexiconId im normalisierten Profil ergänzen.
 *   - Schema v2: sourceData.tables bleiben vollständig unverändert. Das Skript
 *     bildet die Lexikon-ID ausschließlich aus Spruchlistenname und Spruchstufe
 *     (z. B. kampfwissen_3); der Zaubername ist kein Zuordnungsschlüssel.
 *   - Neue Lexikoneinträge sind wirkungsfreie Stubs. Wirkungen werden niemals
 *     automatisch erzeugt, kopiert oder verändert.
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

const root = process.cwd();
const contentDir = path.join(root, "content");
const lexiconPath = path.join(contentDir, "zauberlexikon.json");
const checkOnly = process.argv.includes("--check");

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}
function writeJson(file, value) {
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + "\n", "utf8");
}
function listJsonFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return listJsonFiles(fullPath);
    if (!entry.isFile() || !entry.name.endsWith(".json")) return [];
    if (path.resolve(fullPath) === path.resolve(lexiconPath)) return [];
    return [fullPath];
  }).sort();
}
function normalize(value) {
  return value.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("de");
}
function slugify(name) {
  const transliterated = name.normalize("NFC")
    .replace(/ä/gi, "ae")
    .replace(/ö/gi, "oe")
    .replace(/ü/gi, "ue")
    .replace(/ß/g, "ss")
    .replace(/æ/gi, "ae")
    .replace(/œ/gi, "oe")
    .replace(/ø/gi, "o")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return transliterated.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "zauber";
}
function spellListLevelId(listName, level) {
  const list = String(listName || "").trim();
  const rank = String(level || "").trim();
  if (!list || !/^\d+$/.test(rank)) {
    throw new Error("Spruchliste und numerische Spruchstufe sind für eine Lexikon-ID erforderlich.");
  }
  return slugify(list).replace(/-/g, "_") + "_" + rank;
}
function hash(value) {
  return createHash("sha256").update(value, "utf8").digest("hex").slice(0, 12);
}
function addLexiconEntry(id, name, byId, lexicon) {
  const entry = { id, name: name.trim() };
  lexicon.spells.push(entry);
  byId.set(id, entry);
  return entry;
}

function extractSpells(profile) {
  const data = profile.data;
  const relative = path.relative(root, profile.file);
  const found = [];

  if (data?.schemaVersion === 2) {
    const tables = data.sourceData?.tables;
    if (!Array.isArray(tables)) {
      throw new Error("Schema-v2-Profil ohne sourceData.tables: " + relative);
    }
    for (const table of tables) {
      const section = Array.isArray(table.section) ? table.section : [];
      if (!section.includes("F. Magie") || !section.includes("Erlernte Zauber")) continue;
      const required = ["Spruchliste", "Spruchstufe", "Zauber"];
      if (!Array.isArray(table.headers) || !required.every(header => table.headers.includes(header)) ||
          !Array.isArray(table.rows)) {
        throw new Error("Ungültige Tabelle „Erlernte Zauber“ in " + relative + ".");
      }
      for (const row of table.rows) {
        const name = row?.Zauber;
        if (typeof name !== "string" || !name.trim()) {
          throw new Error("Ein Zaubereintrag ohne gültigen Namen in " + relative + ".");
        }
        if (normalize(name) === "nicht vorhanden") continue;
        const id = spellListLevelId(row["Spruchliste"], row["Spruchstufe"]);
        found.push({ name: name.trim(), id, version: 2, profile, row });
      }
    }
    return found;
  }

  const groups = data?.magic?.spellGroups;
  if (Array.isArray(groups)) {
    for (const group of groups) {
      if (!Array.isArray(group.spells)) continue;
      for (const spell of group.spells) {
        if (!spell || typeof spell.name !== "string" || !spell.name.trim()) {
          throw new Error("Ein Zauber in " + relative + " hat keinen gültigen Namen.");
        }
        if (Object.hasOwn(spell, "effect")) {
          throw new Error("Wirkungen gehören ausschließlich ins zentrale Zauberlexikon; effect-Feld im Profil bei „" + spell.name + "“ entfernen.");
        }
        found.push({ name: spell.name.trim(), version: 1, profile, spell });
      }
    }
  }
  return found;
}

if (!fs.existsSync(contentDir) || !fs.existsSync(lexiconPath)) {
  throw new Error("content/ oder content/zauberlexikon.json wurde nicht gefunden.");
}
const profiles = listJsonFiles(contentDir).map(file => ({
  file, data: readJson(file), changed: false
}));
if (profiles.length === 0) throw new Error("Keine JSON-Charakterprofile unter content/ gefunden.");

const lexicon = readJson(lexiconPath);
if (lexicon.schemaVersion !== 1 || !Array.isArray(lexicon.spells)) {
  throw new Error("content/zauberlexikon.json hat nicht schemaVersion 1 mit einer spells-Liste.");
}

const byId = new Map();
const byName = new Map();
for (const entry of lexicon.spells) {
  if (!entry || typeof entry.id !== "string" || !entry.id.trim() ||
      typeof entry.name !== "string" || !entry.name.trim()) {
    throw new Error("Jeder Lexikoneintrag benötigt eine nichtleere id und einen nichtleeren name.");
  }
  if (byId.has(entry.id)) throw new Error("Doppelte Lexikon-ID: " + entry.id);
  byId.set(entry.id, entry);
  if (Array.isArray(entry.legacyIds)) {
    for (const legacyId of entry.legacyIds) {
      if (typeof legacyId !== "string" || !legacyId.trim() || byId.has(legacyId)) {
        throw new Error("Ungültige oder doppelte Legacy-Lexikon-ID bei „" + entry.name + "“.");
      }
      byId.set(legacyId, entry);
    }
  }
  const key = normalize(entry.name);
  const matches = byName.get(key) || [];
  matches.push(entry);
  byName.set(key, matches);
}

const spells = profiles.flatMap(extractSpells);
if (spells.length === 0) {
  throw new Error("Keine Zauber in den unterstützten Profilstrukturen gefunden. Profilformat oder Tabellenabschnitt prüfen.");
}

let assigned = 0;
let created = 0;
for (const item of spells) {
  const { name, version, profile, spell } = item;

  if (version === 2) {
    // In Schema v2 ist Spruchliste + Spruchstufe die eindeutige Identität.
    // Der Name dient nur als Lexikon-Anzeigetext und wird nicht verglichen.
    if (!byId.has(item.id)) {
      addLexiconEntry(item.id, name, byId, lexicon);
      created++;
    }
    continue;
  }

  const key = normalize(name);
  const id = typeof spell.lexiconId === "string" && spell.lexiconId.trim()
    ? spell.lexiconId : null;
  if (id) {
    const entry = byId.get(id);
    if (!entry) throw new Error("Unbekannte lexiconId „" + id + "“ bei „" + name + "“.");
    if (normalize(entry.name) !== key) {
      throw new Error("Name passt nicht zur lexiconId „" + id + "“: Profil „" + name + "“, Lexikon „" + entry.name + "“.");
    }
    continue;
  }

  const matches = byName.get(key) || [];
  if (matches.length > 1) {
    throw new Error("Mehrere Lexikoneinträge heißen „" + name + "“. Bitte die Zuordnung ausdrücklich klären.");
  }
  let entry = matches[0] || null;
  if (!entry) {
    const base = slugify(name);
    let newId = base + "-" + hash(key);
    let suffix = 2;
    while (byId.has(newId)) newId = base + "-" + hash(key) + "-" + suffix++;
    entry = addLexiconEntry(newId, name, byId, lexicon);
    const matchesForName = byName.get(key) || [];
    matchesForName.push(entry);
    byName.set(key, matchesForName);
    created++;
  }
  spell.lexiconId = entry.id;
  profile.changed = true;
  assigned++;
}

if (checkOnly) {
  if (assigned || created) {
    throw new Error("Lexikon-Abgleich erforderlich: " + assigned +
      " fehlende IDs (Schema v1), " + created +
      " neue Lexikoneinträge. Ohne --check ausführen.");
  }
  console.log("OK: " + spells.length + " Zauber aus " + profiles.length +
    " Profildateien geprüft; Schema v2 ist über Spruchliste + Spruchstufe, Schema v1 über lexiconId zugeordnet.");
} else {
  for (const profile of profiles) {
    if (profile.changed) writeJson(profile.file, profile.data);
  }
  if (created) {
    lexicon.spells.sort((a, b) => a.id.localeCompare(b.id, "de"));
    writeJson(lexiconPath, lexicon);
  }
  console.log("Zauberabgleich abgeschlossen: " + spells.length + " Zauber geprüft, " +
    assigned + " IDs in Schema-v1-Profilen ergänzt, " +
    created + " wirkungsfreie Lexikon-Stubs angelegt (Schema v2: Spruchliste + Spruchstufe).");
}

const missingEffects = lexicon.spells.filter(entry =>
  typeof entry.effect !== "string" || !entry.effect.trim()
);
if (created > 0) {
  console.warn("::warning::Neue Zaubereinträge im Lexikon angelegt. Ergänze ihre Wirkung dort anhand der Regelwerksquelle.");
}
if (missingEffects.length > 0) {
  console.warn("::warning::Im Zauberlexikon fehlen noch Wirkungen für " +
    missingEffects.map(entry => entry.name + " [" + entry.id + "]").join(", ") + ".");
}
