/* JSON/Markdown-Profilrenderer. Führt ausschließlich quellenbelegte, deterministische Zusammenführungen aus. */
(() => {
  "use strict";
  const page = document.querySelector("[data-profile-root], [data-profile-src]");
  if (!page || !page.querySelector("[data-profile-content]")) return;
  const CHARACTER_LABELS = Object.freeze({
    heiler: "Der Heiler",
    zauberer: "Der Zauberer",
    kopfgeldjaeger: "Der Kopfgeldjäger",
    dieb: "Der Dieb",
    waldlaeufer: "Der Waldläufer",
    duellist: "Der Duellist",
    druide: "Der Druide",
    krieger: "Der Krieger",
    tierbaendiger: "Der Tierbändiger",
    kampfmagier: "Der Kampfmagier",
    barde: "Der Barde",
    priester: "Der Priester"
  });
  if (page.hasAttribute("data-profile-root")) {
    const requestedId = new URLSearchParams(location.search).get("id");
    if (!requestedId || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(requestedId)) {
      const target = page.querySelector("[data-profile-content]");
      target.textContent = "Dieses Charakterprofil ist nicht verfügbar. Bitte wähle einen Helden über die Übersicht aus.";
      return;
    }
    const characterLabel = CHARACTER_LABELS[requestedId] || requestedId
      .split("-")
      .map(part => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
    page.dataset.characterId = requestedId;
    page.dataset.profileSrc = "../content/character-data-v2/" + requestedId + ".json";
    page.dataset.backgroundSrc = "../content/" + requestedId + ".md";
    page.dataset.releaseGate = "required";
    const title = document.querySelector("[data-profile-title]");
    if (title) title.textContent = characterLabel;
    document.title = characterLabel + " – Die Helden von Dornfels";
  }
  const PROFILE_RELEASE_MARKER = "dornfels-profile: freigegeben";
  // Gemeinsame, charakterunabhängige Tooltip-Texte. Individuelle Erklärungen bleiben in den Charakterdaten.
  const SHARED_TOOLTIPS = Object.freeze({
    dice: Object.freeze({
      percent: "Für einen Prozentwurf verwendest du zwei W10: Der Zehnerwürfel bestimmt die Zehnerstelle, der Einerwürfel die Einerstelle. Zusammen ergeben sie deinen Prozentwurf. Er ist erfolgreich, wenn das Ergebnis höchstens deinem Fertigkeits- bzw. Angriffs-/Paradewert entspricht.",
      skill: "Für eine Fertigkeitsprobe bildest du mit zwei W10 einen Prozentwurf: Der Zehnerwürfel bestimmt die Zehnerstelle, der Einerwürfel die Einerstelle. Der zusammengesetzte Wert ist dein Wurf. Die Probe gelingt, wenn der Prozentwurf höchstens deinem Fertigkeitswert entspricht.",
      magic: "Magische Fertigkeitsprobe: Der Prozentwurf wird mit zwei W10 gebildet.",
      attackParry: "Angriffs- und Paradewurf: Der Prozentwurf wird mit zwei W10 gebildet.",
      property: "Für eine Eigenschaftsprobe würfelst du mit einem W20. Das Ergebnis muss kleiner oder gleich deinem Eigenschaftswert sein, damit die Probe gelingt.",
      damage: "Würfle mit einem W6 und addiere anschließend den angegebenen Schadenszuschlag.",
      rawDamage: "Schadenswurf: Wirf einen W6. Ein angegebener Schadensbonus wird anschließend addiert.",
      initiative: "Initiative: Wirf die angegebene Anzahl W6 und addiere anschließend die dokumentierten festen Modifikatoren.",
      rawProperty: "Eigenschaftsprobe: Wirf einen W20. Der Wurf gelingt, wenn das Ergebnis höchstens deinem Eigenschaftswert entspricht.",
      skillSource: "Fertigkeitsprobe: Der Prozentwurf wird mit zwei W10 gebildet."
    }),
    fields: Object.freeze({
      "F|Magische Fertigkeiten|Wert": row => row["Fertigkeit"] === "Zaubern"
        ? "Der Wert gibt die Erfolgschance für eigene Zauberwürfe an."
        : row["Fertigkeit"] === "Gegenzauber"
          ? "Der Wert gibt die Chance an, gegnerische Zauber abzuwehren."
          : "",
      "F|Erlernte Zauber|Spruchstufe": row => {
        const level = String(row["Spruchstufe"] || "").trim();
        return /^\d+$/.test(level)
          ? "Spruchstufe " + level + ": Der Zauber kostet " + level + " Astralpunkte je Anwendung."
          : "";
      },
      "E|Waffen|Angriff": "Angriffswert der Waffe in Prozent.",
      "E|Waffen|Angriff (belastet)": "Angriffswert der Waffe in Prozent.",
      "E|Waffen|Parade": "Wert der Waffe zur Abwehr eines Angriffs in Prozent.",
      "E|Waffen|Parade (belastet)": "Wert der Waffe zur Abwehr eines Angriffs in Prozent.",
      "E|Waffen|Schaden": "Schadenswurf mit W6; ein angegebener Zuschlag wird addiert.",
      "E|Waffen|Bruchfaktor": "Bruchfaktor: Steigt er, muss bei einer Erhöhung mit W20 über den neuen BF gewürfelt werden; andernfalls zerbricht die Waffe.",
      "E|Waffen|Belastung": "Belastungspunkte des Gegenstands; zählen zur Gesamtbelastung, wenn mitgeführt.",
      "E|Rüstungen|Rüstungsschutz": "Rüstungsschutz (RS) des jeweiligen Körperteils.",
      "E|Rüstungen|Belastung": "Belastungspunkte des Rüstungsteils; zählen zur Gesamtbelastung, wenn mitgeführt.",
      "E|Rüstungen|Behinderung": "Die durch die Rüstung verursachten Abzüge auf Beweglichkeit und/oder Gewandtheit.",
      "E|Rüstungen|Bruchfaktor": "Bruchfaktor: Steigt er, muss bei einer Erhöhung mit W20 über den neuen BF gewürfelt werden; andernfalls zerbricht das Rüstungsteil.",
      "E|Sonstige Ausrüstung|Gesamtbelastung": "Die Gesamtbelastung dieses Gegenstands in Belastungspunkten.",
      "E|Waffen|Grund-A": "Grundwert des Waffenangriffs vor den separat ausgewiesenen Boni und Modifikatoren.",
      "E|Waffen|Grund-P": "Grundwert der Waffenparade vor den separat ausgewiesenen Boni und Modifikatoren.",
      "E|Waffen|Grundschaden": "Ausgewiesener Grundschaden der Waffe; zusätzliche Schadensboni werden in eigenen Spalten aufgeführt.",
      "E|Waffen|Attributsbonus A/P": "Zusätzliche Boni auf Angriff (A) und Parade (P) aus Attributen; die Reihenfolge ist A/P.",
      "E|Waffen|Berufs-/Spezialbonus A/P": "Zusätzliche Boni auf Angriff (A) und Parade (P) aus Beruf oder Spezialregel; die Reihenfolge ist A/P.",
      "E|Waffen|Schadensbonus Attribut": "Zusätzlicher Schadensbonus aus Attributen.",
      "E|Waffen|Schadensbonus Beruf/Spezial": "Zusätzlicher Schadensbonus aus Beruf oder Spezialregel.",
      "E|Waffen|Zusätzliche A/P-Modifikatoren": "Weitere dokumentierte Modifikatoren auf Angriff (A) und Parade (P).",
      "E|Rüstungen|Behinderung Beweglichkeit": "Der dokumentierte Behinderungswert der Rüstung für Beweglichkeit.",
      "E|Rüstungen|Behinderung Gewandtheit": "Der dokumentierte Behinderungswert der Rüstung für Gewandtheit.",
      "E|Sonstige Ausrüstung|Belastung je Stück": "Belastungspunkte je Stück; die Gesamtbelastung wird in der eigenen Spalte ausgewiesen."
    })
  });
  const STORY_RELEASE_PATTERN = /^\uFEFF?\s*<!--\s*dornfels-story:\s*freigegeben\s*-->\s*([\s\S]*\S)\s*$/i;
  const el = (tag, cls, value) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (value !== undefined && value !== null) n.textContent = String(value);
    return n;
  };
  const normalizeSpellName = value => String(value || "").normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("de");
  const spellListLevelId = (listName, level) => {
    const list = String(listName || "").trim()
      .replace(/ä/gi, "ae").replace(/ö/gi, "oe").replace(/ü/gi, "ue").replace(/ß/g, "ss")
      .replace(/æ/gi, "ae").replace(/œ/gi, "oe").replace(/ø/gi, "o")
      .normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    const rank = String(level || "").trim();
    return list && /^\d+$/.test(rank) ? list + "_" + rank : "";
  };
  const validate = (d) => {
    if (!d || typeof d !== "object" || Array.isArray(d)) throw Error("Profildaten sind kein JSON-Objekt.");
    if (!d.profile || typeof d.profile !== "object") throw Error("Profilkopf fehlt.");
    if (d.schemaVersion === 1) {
      if (typeof d.profile.name !== "string" || !d.profile.name.trim()) throw Error("Profilname fehlt.");
      return d;
    }
    if (d.schemaVersion !== 2) throw Error("Nicht unterstützte schemaVersion.");
    if (typeof d.profile.id !== "string" || !d.profile.id.trim()) throw Error("Profilkennung fehlt.");
    if (!["dornfels-profile: nicht-freigegeben", PROFILE_RELEASE_MARKER].includes(d.publicationMarker)) {
      throw Error("Der Charakterdaten-Freigabemarker fehlt oder ist ungültig.");
    }
    const sourceData = d.sourceData;
    if (!sourceData || typeof sourceData.source !== "string" || !sourceData.source.trim() || !Array.isArray(sourceData.tables) || !sourceData.tables.length) {
      throw Error("Vollständige Quelldaten fehlen oder sind ungültig.");
    }
    if (d.tooltips !== undefined) {
      if (!d.tooltips || !Array.isArray(d.tooltips.entries) || !Array.isArray(d.tooltips.unmapped)) {
        throw Error("Tooltip-Metadaten sind ungültig.");
      }
      d.tooltips.entries.forEach((entry, index) => {
        if (!entry || !Array.isArray(entry.section) || !entry.section.length ||
            !entry.match || typeof entry.match !== "object" || Array.isArray(entry.match) ||
            typeof entry.field !== "string" || typeof entry.text !== "string" || !entry.text) {
          throw Error("Ungültige Tooltip-Zuordnung " + (index + 1) + ".");
        }
      });
      d.tooltips.unmapped.forEach((entry, index) => {
        if (!entry || typeof entry.text !== "string" || !entry.text ||
            typeof entry.reason !== "string" || !entry.reason) {
          throw Error("Ungültiger nicht zuordenbarer Tooltip " + (index + 1) + ".");
        }
      });
    }
    const allowedSections = new Set(["A", "B", "C", "D", "E", "F"]);
    sourceData.tables.forEach((table, index) => {
      if (!table || !Array.isArray(table.section) || !table.section.length || !table.section.every(x => typeof x === "string")) {
        throw Error("Ungültige Abschnittsüberschrift in Tabelle " + (index + 1) + ".");
      }
      if (!Array.isArray(table.headers) || !table.headers.length || !table.headers.every(x => typeof x === "string" && x.length) || new Set(table.headers).size !== table.headers.length) {
        throw Error("Ungültige oder doppelte Spaltenüberschrift in Tabelle " + (index + 1) + ".");
      }
      if (!allowedSections.has(table.section[0].trim().charAt(0))) {
        throw Error("Nicht zugeordneter Quellabschnitt in Tabelle " + (index + 1) + ": " + table.section[0]);
      }
      if (!Array.isArray(table.rows)) throw Error("Ungültige Zeilenliste in Tabelle " + (index + 1) + ".");
      table.rows.forEach((row, rowIndex) => {
        if (!row || typeof row !== "object" || Array.isArray(row)) throw Error("Ungültige Tabellenzeile " + (rowIndex + 1) + " in Tabelle " + (index + 1) + ".");
        const keys = Object.keys(row);
        if (keys.length !== table.headers.length || !table.headers.every(header => Object.prototype.hasOwnProperty.call(row, header) && typeof row[header] === "string")) {
          throw Error("Spalten oder Zellwerte stimmen in Zeile " + (rowIndex + 1) + " von Tabelle " + (index + 1) + " nicht mit der Quelle überein.");
        }
      });
    });
    return d;
  };
  function diceImage(file, cls, alt, tooltip) {
    const img = el("img", "dice-icon " + cls);
    img.src = "../assets/wuerfel/" + file;
    img.alt = alt;
    const diceTooltip = tooltip || (cls === "w10" ? SHARED_TOOLTIPS.dice.percent : cls === "w6" ? SHARED_TOOLTIPS.dice.damage : "");
    if (diceTooltip) { img.dataset.tip = diceTooltip; img.tabIndex = 0; }
    return img;
  }
  function appendW10Pair(parent, tooltip) {
    const pair = el("span", "dice-pair");
    pair.setAttribute("aria-label", "W10-Zehnerwürfel und W10-Einerwürfel");
    const pairTooltip = tooltip || SHARED_TOOLTIPS.dice.percent;
    pair.dataset.tip = pairTooltip; pair.dataset.diceTip = pairTooltip; pair.tabIndex = 0;
    pair.append(diceImage("w10_90.png", "w10", "Zehnerwürfel"), diceImage("w10_9.png", "w10", "Einerwürfel"));
    parent.append(pair);
  }
  function valueCard(v) {
    const card = el("div", "sheet-field");
    const propertyName = v.label || v.name || v.key || "";
    const isPrimaryAttribute = ["Stärke","Ausdauer","Gewandtheit","Intelligenz","Intuition"].includes(propertyName);
    const label = el("span", "", propertyName);
    if (Array.isArray(v.value) && v.tooltip) { label.dataset.tip = v.tooltip; label.tabIndex = 0; }
    card.append(label);
    if (Array.isArray(v.value)) {
      const languageList = el("ul", "profile-language-list");
      v.value.forEach(language => {
        const item = el("li", "", "");
        const name = el("strong", "", language.name);
        const level = el("span", "calculated-value", String(language.value));
        if (language.tooltip) { level.dataset.tip = language.tooltip; level.tabIndex = 0; }
        item.append(name, document.createTextNode(" – "), level);
        if (language.status === "provisional") item.append(el("small","profile-status provisional","Vorläufig"));
        if (language.source) sourceDetails(item,language.source);
        languageList.append(item);
      });
      card.append(languageList);
    } else {
      const value = el("strong", [v.tooltip ? "calculated-value" : "", isPrimaryAttribute ? "attribute-scale-value" : ""].filter(Boolean).join(" "), v.value);
      if (isPrimaryAttribute) value.dataset.attributeScale = "";
      if (isPrimaryAttribute) {
        const attributes = window.__profileData?.attributes || {};
        const race = (attributes.characterData || []).find(item => item.label === "Volk")?.value || "";
        const rules = attributes.attributeRules || {};
        const modifier = rules.racialModifiers?.[race]?.[propertyName] || 0;
        const cap = rules.effectiveCaps?.[race]?.[propertyName];
        const baseMin = Number.isFinite(rules.baseMinimum) ? rules.baseMinimum : 7;
        const baseMax = Number.isFinite(rules.baseMaximum) ? rules.baseMaximum : 16;
        const effectiveMin = baseMin + modifier;
        const effectiveMax = Math.min(baseMax + modifier, Number.isFinite(cap) ? cap : Infinity);
        const modifierText = modifier === 0 ? "kein Rassenmodifikator" : "Rassenmodifikator " + (modifier > 0 ? "+" : "") + modifier;
        const rangeText = "Kaufbereich " + baseMin + "–" + baseMax + "; " + modifierText + "; effektiver Wertebereich für " + race + ": " + effectiveMin + "–" + effectiveMax + (Number.isFinite(cap) ? " (Obergrenze " + cap + ")" : "") + ".";
        value.dataset.tip = rangeText;
        value.tabIndex = 0;
      } else if (v.tooltip && !Array.isArray(v.value)) { value.dataset.tip = v.tooltip; value.tabIndex = 0; }
      card.append(value);
    }
    if (isPrimaryAttribute) card.append(diceImage("w20.png", "w20", "W20", "Für eine Eigenschaftsprobe würfelst du mit einem W20. Das Ergebnis muss kleiner oder gleich deinem Eigenschaftswert sein, damit die Probe gelingt."));
    if (v.description) card.append(el("small", "attribute-help", v.description));
    if (v.status === "provisional") card.append(el("small", "profile-status provisional", "Vorläufig"));
    if (v.conditionalTooltip) {
      const race = (window.__profileData?.attributes?.characterData || []).find(x => x.label === v.conditionalTooltip.field)?.value;
      if (Array.isArray(v.conditionalTooltip.equals) ? v.conditionalTooltip.equals.includes(race) : race === v.conditionalTooltip.equals) {
        const target = card.querySelector("strong");
        if (target) target.dataset.tip = (v.tooltip || "") + v.conditionalTooltip.text;
      }
    }
    return card;
  }
  function valueGroup(title, values, gridClass = "sheet-grid sheet-grid-3", hiddenLabels = []) {
    if (!Array.isArray(values) || !values.length) return null;
    const visibleValues = values.filter(v => !hiddenLabels.includes(v.label || v.name || v.key));
    if (!visibleValues.length) return null;
    const group = el("section", "profile-data-group");
    group.append(el("h3", "", title));
    const grid = el("div", gridClass);
    visibleValues.forEach(v => grid.append(valueCard(v)));
    group.append(grid);
    return group;
  }
  // Quellen bleiben für Prüfung und Pflege in den Daten, werden Spielern aber nicht angezeigt.
  function sourceDetails() {}
  function table(title, rows, columns, options = {}) {
    if (!Array.isArray(rows) || !rows.length) return null;
    const card = el("div", "sheet-card");
    if (title) card.append(el("h3", "", title));
    const wrap = el("div", "table-scroll"), table = el("table", "sheet-table");
    const head = document.createElement("thead"), hr = document.createElement("tr");
    columns.forEach(c => { const th=el("th","",c.label); th.scope="col"; if(c.tooltip){th.dataset.tip=c.tooltip;th.tabIndex=0;} hr.append(th); });
    head.append(hr); table.append(head);
    const body = document.createElement("tbody");
    rows.forEach(row => {
      const tr = document.createElement("tr");
      if (row.emptySpellLevel) tr.classList.add("spell-level-empty");
      columns.forEach((c,index) => {
        const td = document.createElement("td"), v = row[c.key];
        if (v && typeof v === "object" && "value" in v) {
          const isNumericSkill = options.scaleValues && typeof v.value === "number" && Number.isFinite(v.value);
          const span = el("span", [v.tooltip ? "calculated-value" : "", isNumericSkill ? "skill-scale-candidate" : ""].filter(Boolean).join(" "), v.value);
          if (v.tooltip) { span.dataset.tip = v.tooltip; span.tabIndex = 0; }
          if (v.status === "provisional") span.classList.add("provisional");
          td.append(span);
          if (options.dicePairOnValue && c.key === "value") appendW10Pair(td, options.dicePairTooltip);
          if (c.key === "attack" || c.key === "parry") appendW10Pair(td);
          if (v.status === "provisional") td.append(el("small","profile-status provisional","Vorläufig"));
          sourceDetails(td,v.source);
        } else {
          const cellValue = el("span", "", v == null ? "" : v);
          if (c.key === "level" && row.tooltip) { cellValue.dataset.tip = row.tooltip; cellValue.tabIndex = 0; }
          if (c.key === "name" && row.nameTooltip) { cellValue.dataset.tip = row.nameTooltip; cellValue.tabIndex = 0; }
          td.append(cellValue);
        }
        if (c.key === "damage") {
          const damageValue = v && typeof v === "object" && "value" in v ? String(v.value) : (v == null ? "" : String(v));
          const match = /^(\d+)W(?:6)?([+-]\s*\d+)?$/i.exec(damageValue.trim());
          if (match) {
            const valueNode = td.querySelector("span") || td.firstChild;
            if (valueNode && valueNode.nodeType === Node.ELEMENT_NODE) valueNode.textContent = match[1];
            else if (valueNode) valueNode.textContent = match[1];
            else td.append(document.createTextNode(match[1]));
            const dice = diceImage("w6.png", "w6", "W6");
            if (valueNode && valueNode.nodeType === Node.ELEMENT_NODE) valueNode.after(dice);
            else td.append(dice);
            if (match[2]) td.append(document.createTextNode(" " + match[2].replace(/\s+/g," ")));
          }
        }
        if (index===0 && row.status==="provisional") td.append(el("small","profile-status provisional","Vorläufig"));
        if (index===0 && row.source) sourceDetails(td,row.source);
        tr.append(td);
      });
      body.append(tr);
    });
    table.append(body); wrap.append(table); card.append(wrap); return card;
  }
  const MAIN_SECTION_ICONS = {
    "Hintergrundgeschichte": ["M8 2h8l4 4v16H8z", "M16 2v5h5M12 11h5M12 15h5M12 19h3M4 6v14M2 8v10"],
    "Eigenschaften": ["m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-2-5.8L4 11l6-2.2L12 3Z", "m19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14ZM5 2l.8 2.2L8 5l-2.2.8L5 8l-.8-2.2L2 5l2.2-.8L5 2Z"],
    "Fertigkeiten": ["m14.5 17.5 3 3L22 16l-3-3M3 7l5 5M14 4l6-2-2 6-8 8-4-4 8-8ZM3 21l6-6M3 3l6 6"],
    "Magie": ["m15 4 5 5M4 20 16 8M3 6l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2ZM19 13l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z"],
    "Ausrüstung": ["M5 8h14a2 2 0 0 1 2 2v10H3V10a2 2 0 0 1 2-2Z", "M9 8V5a3 3 0 0 1 6 0v3M3 13h18M8 13v3h8v-3M7 20v2M17 20v2"]
  };
  function accordion(title, content, id, initiallyOpen = false) {
    if (!content || !content.childNodes.length) return null;
    const section = el("section", "accordion-item profile-accordion-item");
    const heading = el("h2", "accordion-heading");
    const button = el("button", "accordion-trigger");
    const iconPaths = MAIN_SECTION_ICONS[title];
    if (iconPaths) {
      const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      icon.setAttribute("viewBox", "0 0 24 24");
      icon.setAttribute("aria-hidden", "true");
      iconPaths.forEach(d => {
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", d);
        icon.append(path);
      });
      button.append(icon);
    }
    button.append(el("span", "", title));
    button.type = "button"; button.setAttribute("aria-expanded", String(initiallyOpen)); button.setAttribute("aria-controls", id);
    const panel = el("div", "accordion-panel"); panel.id = id; panel.hidden = !initiallyOpen; panel.append(content);
    button.addEventListener("click", () => {
      const open = button.getAttribute("aria-expanded") !== "true";
      button.setAttribute("aria-expanded", String(open)); panel.hidden = !open;
    });
    heading.append(button); section.append(heading, panel); return section;
  }
  function appendStoryInline(target, text) {
    const emphasis = /(\*\*|\*)(.+?)\1/g;
    let last = 0, match;
    while ((match = emphasis.exec(text))) {
      target.append(document.createTextNode(text.slice(last, match.index)));
      target.append(el("em", "", match[2]));
      last = emphasis.lastIndex;
    }
    target.append(document.createTextNode(text.slice(last)));
  }
  function markdown(source, target) {
    let p = [];
    const flush = () => {
      if (!p.length) return;
      const paragraph = el("p", "");
      appendStoryInline(paragraph, p.join(" "));
      target.append(paragraph);
      p = [];
    };
    source.replace(/^\uFEFF/, "").split(/\r?\n/).forEach(line => {
      const h = /^(#{1,3})\s+(.+)$/.exec(line);
      if (h) { flush(); target.append(el(h[1].length <= 2 ? "h2" : "h3", "story-heading", h[2])); }
      else if (!line.trim() || /^<!--/.test(line.trim())) flush();
      else p.push(line.trim());
    });
    flush();
  }
  function header(profile) {
    const title = document.querySelector("[data-profile-title]");
    const image = document.querySelector("[data-profile-image]");
    const characterLabel = profile.id ? (CHARACTER_LABELS[profile.id] || profile.id) : (profile.title || profile.name || "Charakterprofil");
    if (title) title.textContent = characterLabel;
    if (image) {
      if (profile.portrait) {
        image.src = new URL(profile.portrait, new URL(page.dataset.profileSrc, location.href)).href;
        image.alt = profile.portraitAlt || ("Berufsillustration: " + characterLabel); image.hidden = false;
      } else { image.hidden = true; image.removeAttribute("src"); image.alt = ""; }
    }
    document.title = characterLabel + " – Die Helden von Dornfels";
  }
  function attributes(a) {
    window.__profileData = window.__profileData || {};
    window.__profileData.attributes = a;
    const root = el("div", "profile-section-content");
    const hiddenCharacterData = ["Erfahrung","Stufe","Ehre","Abenteuerpunkte","Reichweite (belastet)","AP noch"];
    const hiddenAttributes = ["Reaktion (belastet)","Initiative (belastet)","Ausweichen (belastet)","Gewandtheit (belastet)","Beweglichkeit (belastet)","Bewegungsreichweite (unbelastet)","Bewegungsreichweite (belastet)"];
    [["Charakterdaten",a.characterData,hiddenCharacterData],["Eigenschaften",a.values,hiddenAttributes],["Lebenswerte",a.lifeValues,[]]]
      .forEach(([t,v,hidden]) => { const g=valueGroup(t,v,"sheet-grid sheet-grid-3",hidden); if(g) root.append(g); });
    return root;
  }
  function subAccordion(title, content, id, tooltip = "") {
    if (!content || !content.childNodes.length) return null;
    const section=el("section","subaccordion-item profile-subaccordion-item");
    const button=el("button","subaccordion-trigger");
    if (title instanceof Node) button.append(title);
    else button.textContent = String(title);
    if (tooltip) { button.dataset.tip=tooltip; button.tabIndex=0; } 
    button.type="button"; button.setAttribute("aria-expanded","false"); button.setAttribute("aria-controls",id);
    const panel=el("div","subaccordion-panel"); panel.id=id; panel.hidden=true; panel.append(content);
    button.addEventListener("click",()=>{const open=button.getAttribute("aria-expanded")!=="true";button.setAttribute("aria-expanded",String(open));panel.hidden=!open;});
    section.append(button,panel); return section;
  }
  function skills(s) {
    const root=el("div","profile-section-content");
    const nested=el("div","nested-accordion skill-tabs");
    (s.groups || []).forEach((g,i) => {
      const t=table(null,g.skills,[{key:"name",label:"Fertigkeit"},{key:"value",label:"Endwert"}],{dicePairOnValue:true,scaleValues:true,dicePairTooltip:SHARED_TOOLTIPS.dice.skill});
      if(t) {
        t.classList.add("skill-card");
        const content=el("div","profile-skill-group");
        content.append(t);
        const a=subAccordion(g.name+(g.bonus?" · "+g.bonus:""),content,"profile-skill-"+i);
        if(a) nested.append(a);
      }
    });
    root.append(nested); return root;
  }
  function magic(m, spellLexicon = new Map()) {
    const root=el("div","profile-section-content");
    if(Array.isArray(m.lists) && m.lists.length) {
      const card=el("div","sheet-card"); card.append(el("h3","","Spruchlisten"));
      const ul=document.createElement("ul"); m.lists.forEach(x=>ul.append(el("li","",x))); card.append(ul); root.append(card);
    }
    const g=valueGroup("Magische Fertigkeiten",m.skills,"sheet-grid sheet-grid-2"); if(g) {
      g.querySelectorAll(".sheet-field").forEach(card => {
        const value = card.querySelector("strong");
        if (value) {
          const pair = el("span", "dice-pair");
          pair.setAttribute("aria-label", "W10-Zehnerwürfel und W10-Einerwürfel");
          pair.dataset.tip = SHARED_TOOLTIPS.dice.percent; pair.tabIndex = 0;
          pair.append(diceImage("w10_90.png", "w10", "Zehnerwürfel"), diceImage("w10_9.png", "w10", "Einerwürfel"));
          value.after(pair);
        }
      });
      root.append(g);
    }
    const details=valueGroup("Berufliche Magiemerkmale",m.details,"sheet-grid sheet-grid-2",["Verfügbare Elemente","Zauberfokus","Maximale AP","Rüstungsbeschränkung","Waffenbeschränkung"]); if(details) root.append(details);
    (m.spellGroups || []).forEach(x=>{
      const spells = Array.isArray(x.spells) ? x.spells : [];
      const maxLevel = spells.reduce((max, spell) => Number.isInteger(spell.level) ? Math.max(max, spell.level) : max, 0);
      const rows = [];
      for (let level = 1; level <= maxLevel; level++) {
        const atLevel = spells.filter(spell => spell.level === level);
        if (atLevel.length) {
          atLevel.forEach(spell => {
            const entry = spell.lexiconId ? spellLexicon.get(spell.lexiconId) : null;
            rows.push({...spell, nameTooltip: entry && typeof entry.effect === "string" ? entry.effect : undefined});
          });
        } else {
          rows.push({name:"", level, emptySpellLevel:true});
        }
      }
      const t=table(x.name,rows,[{key:"name",label:"Zauber / Wirkung"},{key:"level",label:"Stufe"}]); if(t) root.append(t);
    });
    return root;
  }
  function equipment(e) {
    const root=el("div","profile-section-content");
    [
      ["Waffen",e.weapons,[["name","Waffe"],["attack","Attacke",SHARED_TOOLTIPS.fields["E|Waffen|Angriff"]],["parry","Parade",SHARED_TOOLTIPS.fields["E|Waffen|Parade"]],["damage","Schaden",SHARED_TOOLTIPS.fields["E|Waffen|Schaden"]],["breakFactor","BF",SHARED_TOOLTIPS.fields["E|Waffen|Bruchfaktor"]],["burden","Belastung",SHARED_TOOLTIPS.fields["E|Waffen|Belastung"]]]],
      ["Rüstung und Schutz",e.armor,[["name","Rüstungsteil"],["protection","RS",SHARED_TOOLTIPS.fields["E|Rüstungen|Rüstungsschutz"]],["burden","Belastung",SHARED_TOOLTIPS.fields["E|Rüstungen|Belastung"]],["impairment","Behinderung",SHARED_TOOLTIPS.fields["E|Rüstungen|Behinderung"]],["breakFactor","BF",SHARED_TOOLTIPS.fields["E|Rüstungen|Bruchfaktor"]]]],
      ["Besitz",(e.possessions || []).map(item => ({...item, quantity: typeof item.quantity === "string" ? item.quantity.split(" · ")[0] : item.quantity})),[["name","Gegenstand"],["quantity","Anzahl"],["burden","Belastung","Belastungspunkte des jeweiligen Gegenstands."]]]
    ].forEach(([title,rows,cols])=>{ const t=table(title,rows,cols.map(([key,label,tooltip])=>({key,label,tooltip}))); if(t) root.append(t); });
    const wealth=valueGroup("Vermögen",e.wealth,"sheet-grid sheet-grid-4"); if(wealth) root.append(wealth);
    return root;
  }
  function appendDiceImage(parent, kind, tooltip) {
    const labels = { w6: "W6", w20: "W20" };
    const files = { w6: "w6.png", w20: "w20.png" };
    const wrapper = el("span", "dice-tooltip");
    wrapper.dataset.tip = tooltip;
    wrapper.dataset.diceTip = tooltip;
    wrapper.tabIndex = 0;
    wrapper.setAttribute("role", "img");
    wrapper.setAttribute("aria-label", tooltip);
    const image = el("img", "dice-icon " + kind);
    image.src = "../assets/wuerfel/" + files[kind];
    image.alt = labels[kind];
    wrapper.append(image);
    parent.append(wrapper);
    return wrapper;
  }
  function rawTableCard(sourceTable, title, options = {}) {
    if (!sourceTable || !Array.isArray(sourceTable.rows) || !sourceTable.rows.length) return null;
    const card = el("div", "sheet-card");
    if (title) card.append(el("h3", "", title));
    const wrap = el("div", "table-scroll");
    const table = el("table", "sheet-table");
    if (options.wideFirst) table.dataset.tableVariant = "wide-first";
    if ((options.rightAlignColumns || []).length) table.classList.add("skill-values-table");
    const visibleHeaders = sourceTable.headers.filter(header => !(options.hiddenColumns || []).includes(header));
    const headers = Array.isArray(options.columnOrder)
      ? [
          ...options.columnOrder.filter(header => visibleHeaders.includes(header)),
          ...visibleHeaders.filter(header => !options.columnOrder.includes(header))
        ]
      : visibleHeaders;
    const head = document.createElement("thead");
    const headerRow = document.createElement("tr");
    headers.forEach(label => {
      const th = document.createElement("th");
      th.scope = "col";
      if ((options.rightAlignColumns || []).includes(label)) th.classList.add("table-cell-right");
      const customHeader = options.renderHeader ? options.renderHeader(label) : null;
      if (customHeader) th.append(customHeader);
      else th.textContent = options.headerLabels && options.headerLabels[label] || label;
      const tip = options.headerTooltips && options.headerTooltips[label];
      if (tip) { th.dataset.tip = tip; th.tabIndex = 0; }
      headerRow.append(th);
    });
    head.append(headerRow);
    table.append(head);
    const body = document.createElement("tbody");
    const scaleColumns = new Set(options.scaleColumns || []);
    const attributeScaleValues = new Set(options.attributeScaleValues || []);
    sourceTable.rows.forEach(sourceRow => {
      const row = document.createElement("tr");
      headers.forEach(header => {
        const cell = document.createElement("td");
        if ((options.rightAlignColumns || []).includes(header)) cell.classList.add("table-cell-right");
        const rawValue = sourceRow[header];
        const value = rawValue == null ? "" : String(rawValue);
        const customCellContent = options.renderCell ? options.renderCell(header, sourceRow, value) : null;
        if (customCellContent) {
          cell.append(customCellContent);
          row.append(cell);
          return;
        }
        const numericValue = value.trim().replace(",", ".");
        const isNumeric = numericValue !== "" && Number.isFinite(Number(numericValue));
        const classes = [];
        if (scaleColumns.has(header) && isNumeric) classes.push("skill-scale-candidate");
        const isScaledAttribute = header === options.attributeScaleColumn &&
          attributeScaleValues.has(sourceRow[options.attributeLabelColumn]);
        if (isScaledAttribute) classes.push("attribute-scale-value");
        const valueNode = el("span", classes.join(" "), value);
        if (isScaledAttribute) valueNode.dataset.attributeScale = "";
        const tooltip = options.cellTooltip ? options.cellTooltip(header, sourceRow) : "";
        if (tooltip) { valueNode.dataset.tip = tooltip; valueNode.tabIndex = 0; }
        const dice = options.diceForCell ? options.diceForCell(header, sourceRow) :
          (options.diceColumns && options.diceColumns[header]);
        if (dice === "w6" && (header === "Schaden" || header === "Grundschaden")) {
          const match = /^(\d+)W(?:6)?([+-]\s*\d+)?$/i.exec(value.trim());
          if (match) {
            cell.append(el("span", "", match[1]));
            appendDiceImage(cell, "w6", options.diceTooltips && options.diceTooltips.w6 ||
              SHARED_TOOLTIPS.dice.rawDamage);
            if (match[2]) cell.append(document.createTextNode(" " + match[2].replace(/\s+/g, " ")));
          } else {
            cell.append(valueNode);
            appendDiceImage(cell, "w6", options.diceTooltips && options.diceTooltips.w6 ||
              SHARED_TOOLTIPS.dice.rawDamage);
          }
        } else {
          cell.append(valueNode);
          if (dice === "w10") appendW10Pair(cell, options.w10Tooltip);
          else if (dice === "w6" || dice === "w20") {
            appendDiceImage(cell, dice, options.diceTooltips && options.diceTooltips[dice] || (
              dice === "w6"
                ? SHARED_TOOLTIPS.dice.rawDamage
                : SHARED_TOOLTIPS.dice.rawProperty
            ));
          }
        }
        row.append(cell);
      });
      body.append(row);
    });
    table.append(body);
    wrap.append(table);
    card.append(wrap);
    return card;
  }
  function rawValueGrid(sourceTable, labelKey, valueKey, gridClass = "sheet-grid sheet-grid-3", options = {}) {
    if (!sourceTable || !Array.isArray(sourceTable.rows) || !sourceTable.rows.length) return null;
    const grid = el("div", gridClass);
    const attributeScaleValues = new Set(options.attributeScaleValues || []);
    sourceTable.rows.forEach(row => {
      const field = el("div", "sheet-field");
      const label = row[labelKey] == null ? "" : String(row[labelKey]);
      const valueText = row[valueKey] == null ? "" : String(row[valueKey]);
      const labelNode = el("span", "", label);
      const labelTooltip = options.labelTooltip ? options.labelTooltip(row) : "";
      if (labelTooltip) { labelNode.dataset.tip = labelTooltip; labelNode.tabIndex = 0; }
      field.append(labelNode);
      const numericValue = valueText.trim().replace(",", ".");
      const isNumeric = numericValue !== "" && Number.isFinite(Number(numericValue));
      const valueClasses = [];
      if (options.scaleValues && isNumeric) valueClasses.push("skill-scale-candidate");
      const isScaledAttribute = attributeScaleValues.has(label);
      if (isScaledAttribute) valueClasses.push("attribute-scale-value");
      const value = el("strong", valueClasses.join(" "), valueText);
      if (isScaledAttribute) value.dataset.attributeScale = "";
      const dice = options.diceForRow ? options.diceForRow(row) : null;
      const valueTooltip = options.valueTooltip ? options.valueTooltip(row) : "";
      const initiativeRoll = dice === "w6" && label === "Initiative"
        ? /^(\d+)\s*W(?:6)?(.*)$/i.exec(valueText.trim())
        : null;
      if (valueTooltip) { value.dataset.tip = valueTooltip; value.tabIndex = 0; }
      if (initiativeRoll) value.textContent = initiativeRoll[1];
      if (dice === "w10" || dice === "w6" || dice === "w20") {
        // Wert und Würfel liegen in einer eigenen Flex-Zeile. Die Beschriftung
        // beeinflusst dadurch nicht mehr den Abstand zwischen Wert und Grafik.
        const rollRow = el("div", "sheet-value-roll");
        rollRow.style.display = "inline-flex";
        rollRow.style.alignItems = "center";
        rollRow.style.justifyContent = "flex-start";
        rollRow.style.gap = "6px";
        rollRow.style.gridColumn = "1 / -1";
        value.style.color = "var(--text)";
        value.style.font = "14px/1.5 Georgia, serif";
        value.style.fontWeight = "400";
        value.style.overflowWrap = "anywhere";
        rollRow.append(value);
        if (initiativeRoll) {
          appendDiceImage(rollRow, "w6", options.diceTooltips && options.diceTooltips.w6 || SHARED_TOOLTIPS.dice.initiative);
          if (initiativeRoll[2]) {
            rollRow.append(el("span", "initiative-modifier", initiativeRoll[2].trim()));
          }
        } else if (dice === "w10") {
          appendW10Pair(rollRow, options.w10Tooltip);
        } else {
          appendDiceImage(rollRow, dice, options.diceTooltips && options.diceTooltips[dice] || (
            dice === "w6"
              ? SHARED_TOOLTIPS.dice.rawDamage
              : SHARED_TOOLTIPS.dice.rawProperty
          ));
        }
        field.append(rollRow);
      } else {
        field.append(value);
      }
      const details = (options.detailFields || [])
        .filter(key => row[key] !== undefined && row[key] !== null && row[key] !== "");
      details.forEach((key, index) => {
        if (index) field.append(document.createTextNode(" · "));
        const detail = el("small", "attribute-help", key + ": " + row[key]);
        const detailTooltip = options.detailTooltip ? options.detailTooltip(row, key) : "";
        if (detailTooltip) { detail.dataset.tip = detailTooltip; detail.tabIndex = 0; }
        field.append(detail);
      });
      grid.append(field);
    });
    return grid;
  }
  function sourceBreakdown(row, fields) {
    const parts = fields
      .filter(field => row[field] !== undefined && row[field] !== "")
      .map(field => field + ": " + row[field]);
    if (!parts.length) return "";
    return "Aufschlüsselung: " + parts.join("; ");
  }
  function rawDataContent(sourceData, tooltipData = {}, spellLexicon = new Map()) {
    const content = el("div", "profile-section-content");
    const sections = new Map([["A", []], ["B", []], ["C", []], ["D", []], ["E", []], ["F", []]]);
    sourceData.tables.forEach(sourceTable => {
      const code = sourceTable.section[0].trim().charAt(0);
      if (!sections.has(code)) throw Error("Nicht zugeordneter Quellabschnitt: " + sourceTable.section[0]);
      sections.get(code).push(sourceTable);
    });
    const sectionLabel = sourceTable => sourceTable.section.length > 1
      ? sourceTable.section.slice(1).join(" / ")
      : sourceTable.section[0].replace(/^[A-F]\.\s*/, "");
    const findTable = (code, matcher) => sections.get(code).find(table => matcher(sectionLabel(table)));
    const tooltipFor = (table, row, field) => {
      const entry = (tooltipData.entries || []).find(item =>
        item.field === field &&
        JSON.stringify(item.section) === JSON.stringify(table.section) &&
        Object.entries(item.match).every(([key, value]) => row[key] === value)
      );
      if (entry) {
        let text = entry.text;
        if (entry.conditional) {
          const profileTable = sourceData.tables.find(item =>
            item.section.length === 1 && item.section[0] === "A. Charakterprofil"
          );
          const race = profileTable?.rows.find(item => item.Feld === entry.conditional.field)?.Wert || "";
          if (entry.conditional.equals.includes(race)) text += entry.conditional.text;
        }
        return text;
      }
      const sectionCode = table.section[0].trim().charAt(0);
      const sharedKey = [sectionCode, sectionLabel(table), field].join("|");
      const sharedTooltip = SHARED_TOOLTIPS.fields[sharedKey];
      return typeof sharedTooltip === "function" ? sharedTooltip(row) : sharedTooltip || "";
    };
    const addSub = (parent, title, child, id, tooltip = "") => {
      if (!child) return;
      const item = subAccordion(title, child, id, tooltip);
      if (item) parent.append(item);
    };
    const addMain = (title, child, id) => {
      const item = accordion(title, child, id);
      if (item) content.append(item);
    };

    // Eigenschaften: Die Karten- und Wertfeldoptik folgt dem Zauberer-Prototyp.
    const attributeContent = el("div", "profile-section-content");
    const attributeNested = el("div", "nested-accordion");
    const profileTable = findTable("A", label => label === "Charakterprofil");
    if (profileTable) {
      addSub(attributeNested, "Charakterdaten",
        rawValueGrid(profileTable, "Feld", "Wert", "sheet-grid sheet-grid-3"),
        "profile-v2-character-data");
    }
    const bodyTable = findTable("A", label => label === "Körperdaten");
    const propertyTable = findTable("B", label => label === "Eigenschaften und Grundwerte");
    if (propertyTable) {
      // Körpergröße und Gewicht werden als normale Wertfelder zwischen der Eigenschaft Größe und Reaktion gezeigt.
      // Die vollständigen Quelldaten bleiben unverändert in sourceData erhalten.
      const propertyRows = propertyTable.rows.map(row => ({ ...row }));
      const bodyRows = bodyTable?.rows || [];
      const bodySize = bodyRows.find(row => row["Merkmal"] === "Größe");
      const bodyWeight = bodyRows.find(row => row["Merkmal"] === "Gewicht");
      const reactionIndex = propertyRows.findIndex(row => row["Eigenschaft"] === "Reaktion");
      if (reactionIndex !== -1) {
        const bodyFields = [];
        if (bodySize) {
          bodyFields.push({
            Eigenschaft: "Körpergröße",
            Grundwert: [bodySize["Minimum"], bodySize["Maximum"]].filter(Boolean).join(" – ")
          });
        }
        if (bodyWeight) {
          bodyFields.push({
            Eigenschaft: "Gewicht",
            Grundwert: [bodyWeight["Minimum"], bodyWeight["Maximum"]].filter(Boolean).join(" – ")
          });
        }
        propertyRows.splice(reactionIndex, 0, ...bodyFields);
      }
      const propertyDisplayTable = { ...propertyTable, rows: propertyRows };
      const primary = ["Stärke", "Ausdauer", "Geschick/ Gewandtheit", "Intelligenz", "Intuition"];
      const breakdownFields = [
        "Grundwert",
        "Weitere Boni",
        "Weitere Mali",
        "Belastungsmalus",
        "Behinderungsmalus"
      ];
      const grid = rawValueGrid(propertyDisplayTable, "Eigenschaft", "Grundwert",
        "sheet-grid sheet-grid-3", {
          attributeScaleValues: primary,
          valueTooltip: row => {
            const explanation = tooltipFor(propertyTable, row, "Grundwert");
            const hasModifierFields = breakdownFields.slice(1).some(field =>
              Object.prototype.hasOwnProperty.call(row, field));
            const breakdown = hasModifierFields ? sourceBreakdown(row, breakdownFields) : "";
            return [explanation, breakdown].filter(Boolean).join("\n\n");
          },
          diceForRow: row => {
            if (primary.includes(row["Eigenschaft"]) || row["Eigenschaft"] === "Ausweichen") return "w20";
            if (row["Eigenschaft"] === "Initiative") return "w6";
            return null;
          }
        });
      addSub(attributeNested, "Eigenschaften & Grundwerte", grid, "profile-v2-attributes");
    }
    const lifeTable = findTable("B", label => label === "Lebenswerte");
    if (lifeTable) {
      addSub(attributeNested, "Lebenswerte",
        rawValueGrid(lifeTable, "Lebenswert", "Wert", "sheet-grid sheet-grid-4", { valueTooltip: row => tooltipFor(lifeTable, row, "Wert") }),
        "profile-v2-life-values");
    }
    attributeContent.append(attributeNested);
    addMain("Eigenschaften", attributeContent, "profile-v2-attributes-main");

    // Fertigkeiten: Gruppen bleiben aufklappbar; Rohwerte und Boni werden nicht verrechnet.
    const skillContent = el("div", "profile-section-content");
    const modifierTable = findTable("C", label => label === "Modifikatoren der Fertigkeitsgruppen");
    const groupModifiers = new Map();
    if (modifierTable) {
      modifierTable.rows.forEach(row => groupModifiers.set(row["Fertigkeitsgruppe"], row));
    }
    const skillNested = el("div", "nested-accordion skill-tabs");
    const skillTable = findTable("C", label => label === "Fertigkeiten");
    if (skillTable) {
      const groups = new Map();
      skillTable.rows.forEach(row => {
        const group = row["Fertigkeitsgruppe"] || "Nicht zugeordnet";
        if (!groups.has(group)) groups.set(group, []);
        groups.get(group).push(row);
      });
      let groupIndex = 0;
      groups.forEach((rows, groupName) => {
        const headers = skillTable.headers.filter(header =>
          !["Fertigkeitsgruppe", "Berufs-/Rassenbonus", "Individuelle Steigerungen"].includes(header)
        );
        const groupedTable = {
          section: skillTable.section,
          headers,
          rows: rows.map(row => Object.fromEntries(headers.map(header => [header, row[header]])))
        };
        const card = rawTableCard(groupedTable, "", {
          rightAlignColumns: ["Grundwert"],
          scaleColumns: ["Grundwert"],
          diceForCell: header => header === "Grundwert" ? "w10" : null,
          w10Tooltip: SHARED_TOOLTIPS.dice.skillSource,
          cellTooltip: (header, row) => {
            if (header !== "Grundwert") return "";
            const explanation = tooltipFor(skillTable, row, header);
            const breakdown = sourceBreakdown(row, ["Berufs-/Rassenbonus", "Individuelle Steigerungen"]);
            return [explanation, breakdown].filter(Boolean).join("\n\n");
          }
        });
        const modifier = groupModifiers.get(groupName);
        const bonus = modifier && modifier["Gruppenbonus"];
        const groupFormulas = {
          "Beweglichkeit": [
            ["AU", "Ausdauer"], ["GE", "Geschick/ Gewandtheit"], ["ST", "Stärke"]
          ],
          "Wissen": [
            ["IQ", "Intelligenz"], ["IQ", "Intelligenz"], ["IT", "Intuition"]
          ],
          "Beeinflussung": [
            ["IQ", "Intelligenz"], ["GE", "Geschick/ Gewandtheit"], ["ER", "Erscheinung"]
          ],
          "Wahrnehmung": [
            ["AU", "Ausdauer"], ["IT", "Intuition"]
          ]
        };
        const formulaEntries = (groupFormulas[groupName] || []).map(([abbreviation, property]) => {
          const row = propertyTable?.rows.find(item => item["Eigenschaft"] === property);
          const value = row?.["Grundwert"];
          const numericValue = value === undefined ? NaN : Number(String(value).replace(",", "."));
          return {
            part: abbreviation + " (" + (value === undefined ? "?" : value) + ")",
            numericValue
          };
        });
        const formulaParts = formulaEntries.map(entry => entry.part);
        const formulaResult = formulaEntries.length && formulaEntries.every(entry => Number.isFinite(entry.numericValue))
          ? Math.floor(formulaEntries.reduce((sum, entry) => sum + entry.numericValue, 0) / formulaEntries.length - 10)
          : null;
        const formula = formulaParts.length
          ? "((" + formulaParts.join(" + ") + ") / " + formulaParts.length + " - 10) = " +
            (formulaResult === null ? "?" : formulaResult)
          : "";
        const modifierFields = ["Weitere Boni", "Weitere Mali", "Belastungsmalus", "Behinderungsmalus"];
        const numericModifier = value => {
          const match = String(value ?? "").trim().replace(/[−–]/g, "-").match(/^([+-]?\s*\d+(?:[.,]\d+)?)/);
          return match ? Number(match[1].replace(/\s+/g, "").replace(",", ".")) : NaN;
        };
        const modifierValues = modifierFields.map(field => numericModifier(modifier?.[field]));
        const groupEndValue = formulaResult !== null && modifierValues.every(Number.isFinite)
          ? formulaResult + modifierValues.reduce((sum, value) => sum + value, 0)
          : null;
        const displayedBonus = groupEndValue === null ? "?" : (groupEndValue > 0 ? "+" : "") + groupEndValue;
        const modifierBreakdown = modifier
          ? sourceBreakdown(modifier, modifierFields)
          : "";
        const groupTooltip = [formula, modifierBreakdown].filter(Boolean).join("\n\n");
        const title = el("span", "skill-group-title");
        title.append(document.createTextNode(groupName));
        if (bonus) {
          title.append(document.createTextNode(" · "));
          const bonusNode = el("span", "skill-group-bonus", displayedBonus);
          if (groupTooltip) { bonusNode.dataset.tip = groupTooltip; bonusNode.tabIndex = 0; }
          title.append(bonusNode);
        }
        const item = subAccordion(title, card, "profile-v2-skill-group-" + groupIndex++);
        if (item) skillNested.append(item);
      });
    }
    const specializationTable = findTable("C", label => label === "Handwerksspezialisierungen");
    const hasSpecializationContent = specializationTable &&
      specializationTable.rows.some(row =>
        Object.values(row).some(value => {
        if (value == null) return false;
        const text = String(value).trim();
        return text !== "" && text.toLocaleLowerCase("de") !== "nicht vorhanden";
      })
      );
    if (hasSpecializationContent) {
      addSub(skillNested, "Handwerksspezialisierungen",
        rawTableCard(specializationTable, ""), "profile-v2-specializations");
    }
    const languageTable = sections.get("D")[0];
    if (languageTable) {
      addSub(skillNested, "Sprachen",
        rawValueGrid(languageTable, "Sprache", "Wert", "sheet-grid sheet-grid-3", { valueTooltip: row => tooltipFor(languageTable, row, "Wert") }),
        "profile-v2-languages");
    }
    skillContent.append(skillNested);
    addMain("Fertigkeiten", skillContent, "profile-v2-skills-main");

    // Magie: Wertkarten, Spruchlisten und Zaubertabellen nutzen dieselbe Komponentenoptik.
    const magicContent = el("div", "profile-section-content");
    const magicNested = el("div", "nested-accordion");
    const magicSkills = findTable("F", label => label === "Magische Fertigkeiten");
    if (magicSkills) {
      addSub(magicNested, "Magische Fertigkeiten",
        rawTableCard(magicSkills, "", {
          diceColumns: { "Wert": "w10" },
          w10Tooltip: SHARED_TOOLTIPS.dice.magic,
          cellTooltip: (header, row) => tooltipFor(magicSkills, row, header)
        }), "profile-v2-magic-skills");
    }
    const spellLists = findTable("F", label => label === "Erlernte Spruchlisten");
    const spellTable = findTable("F", label => label === "Erlernte Zauber");
    const spellGroups = new Map();
    if (spellTable) {
      spellTable.rows.forEach(row => {
        const listName = row["Spruchliste"] || "Nicht zugeordnet";
        if (!spellGroups.has(listName)) spellGroups.set(listName, []);
        spellGroups.get(listName).push(row);
      });
    }
    // Die einzelnen Spruchlisten liegen als eigene Akkordeons innerhalb von
    // „Erlernte Spruchlisten“; die Zaubertabellen bleiben unverändert.
    const spellListContent = el("div", "nested-accordion");
    const orderedListNames = [];
    if (spellLists) {
      spellLists.rows.forEach(row => {
        const name = (row["Spruchliste"] || "").trim();
        if (name && !orderedListNames.includes(name)) orderedListNames.push(name);
      });
    }
    spellGroups.forEach((rows, name) => {
      if (!orderedListNames.includes(name)) orderedListNames.push(name);
    });
    let spellIndex = 0;
    orderedListNames.forEach(listName => {
      const rows = spellGroups.get(listName) || [];
      if (!rows.length || !spellTable) return;
      const headers = spellTable.headers.filter(header => header !== "Spruchliste");
      const groupedTable = {
        section: spellTable.section,
        headers,
        rows: rows.map(row => ({
          ...Object.fromEntries(headers.map(header => [header, row[header]])),
          Spruchliste: row["Spruchliste"]
        }))
      };
      addSub(spellListContent, listName,
        rawTableCard(groupedTable, "", {
          wideFirst: true,
          columnOrder: ["Zauber", "Spruchstufe"],
          cellTooltip: (header, row) => {
            if (header === "Zauber") {
              const lexiconId = spellListLevelId(row["Spruchliste"], row["Spruchstufe"]);
              const entry = lexiconId ? spellLexicon.get(lexiconId) : null;
              if (entry && typeof entry.effect === "string" && entry.effect.trim()) return entry.effect;
            }
            return tooltipFor(spellTable, row, header);
          },
          renderCell: (header, row, value) =>
            header === "Zauber" && value.trim().toLocaleLowerCase("de") === "nicht vorhanden"
              ? el("em", "spell-slot-unoccupied", "— Unbesetzt —")
              : null
        }),
        "profile-v2-spell-group-" + spellIndex++);
    });
    if (spellListContent.childNodes.length) {
      addSub(magicNested, "Erlernte Spruchlisten", spellListContent, "profile-v2-spell-lists");
    }
    magicContent.append(magicNested);
    addMain("Magie", magicContent, "profile-v2-magic-main");

    // Ausrüstung: einheitliche Tabellen; der W6 sitzt unmittelbar zwischen Würfelzahl und Zuschlag.
    const equipmentContent = el("div", "profile-section-content");
    const equipmentNested = el("div", "nested-accordion");
    const weapons = findTable("E", label => label === "Waffen");
    if (weapons) {
      const number = value => {
        const match = String(value ?? "").replace(/[−–]/g, "-").match(/[+-]?\s*\d+(?:[.,]\d+)?/);
        return match ? Number(match[0].replace(/\s+/g, "").replace(",", ".")) : 0;
      };
      const pair = value => {
        const text = String(value ?? "").replace(/[−–]/g, "-");
        const match = text.match(/([+-]?\s*\d+(?:[.,]\d+)?)\s*\/\s*([+-]?\s*\d+(?:[.,]\d+)?)/);
        if (!match) return { attack: 0, parry: 0, loadedAttack: 0, loadedParry: 0, present: false };
        const loaded = text.match(/belastet\s*([+-]?\s*\d+(?:[.,]\d+)?)\s*\/\s*([+-]?\s*\d+(?:[.,]\d+)?)/i);
        return {
          attack: number(match[1]), parry: number(match[2]),
          loadedAttack: loaded ? number(loaded[1]) : number(match[1]),
          loadedParry: loaded ? number(loaded[2]) : number(match[2]), present: true
        };
      };
      const extra = value => {
        const result = { attack: 0, parry: 0, details: [] };
        const text = String(value || "").trim();
        if (!text || /^(nicht vorhanden|—)$/i.test(text)) return result;
        text.split(/;\s*/).forEach(part => {
          const matches = [...part.matchAll(/([+-]?\s*\d+(?:[.,]\d+)?)\s*\/\s*([+-]?\s*\d+(?:[.,]\d+)?)/g)];
          if (matches.length) {
            matches.forEach(match => {
              result.attack += number(match[1]);
              result.parry += number(match[2]);
            });
            result.details.push(part.trim());
            return;
          }
          const attack = part.match(/(?:attacke|angriff|\bA\b)\s*([+-]\s*\d+)/i);
          const parry = part.match(/(?:parade|\bP\b)\s*([+-]\s*\d+)/i);
          if (attack || parry) {
            if (attack) result.attack += number(attack[1]);
            if (parry) result.parry += number(parry[1]);
            result.details.push(part.trim());
          } else result.details.push(part.trim());
        });
        return result;
      };
      const rows = weapons.rows;
      const attrs = rows.map(row => pair(row["Attributsbonus A/P"]));
      const professions = rows.map(row => pair(row["Berufs-/Spezialbonus A/P"]));
      const extras = rows.map(row => extra(row["Zusätzliche A/P-Modifikatoren"]));
      const common = (key, loadedKey) => {
        const attr = attrs[0]?.[key] || 0;
        const profValues = professions.map(item => item[key]);
        const prof = profValues.length && profValues.every(value => value === profValues[0]) ? profValues[0] : 0;
        const loadedAttr = attrs[0]?.[loadedKey] ?? attr;
        const loadedProfValues = professions.map(item => item[loadedKey] ?? item[key]);
        const loadedProf = loadedProfValues.length && loadedProfValues.every(value => value === loadedProfValues[0]) ? loadedProfValues[0] : 0;
        const extraValues = extras.map(item => item[key]);
        const extra = extraValues.length && extraValues.every(value => value === extraValues[0]) ? extraValues[0] : 0;
        return { attribute: attr, profession: prof, additional: extra,
          value: attr + prof + extra, loaded: loadedAttr + loadedProf + extra };
      };
      const attackCommon = common("attack", "loadedAttack");
      const parryCommon = common("parry", "loadedParry");
      const damageParts = row => ({
        attribute: number(row["Schadensbonus Attribut"]),
        profession: number(row["Schadensbonus Beruf/Spezial"])
      });
      const damageValues = rows.map(row => damageParts(row));
      const commonDamage = (key) => {
        const values = damageValues.map(item => item[key]);
        return values.length && values.every(value => value === values[0]) ? values[0] : 0;
      };
      const damageCommon = commonDamage("attribute") + commonDamage("profession");
      const fmt = value => (value > 0 ? "+" : "") + value;
      const sourceLine = (label, value) => label + ": " + fmt(value);
      const header = (label, values, tooltip) => {
        const node = el("span", "weapon-header-label", label);
        if (values.value !== 0 || values.loaded !== 0) {
          node.append(document.createTextNode(" "));
          const bonus = el("span", "weapon-total-bonus", fmt(values.value) +
            (values.loaded !== values.value ? " (" + fmt(values.loaded) + ")" : ""));
          bonus.dataset.tip = tooltip;
          bonus.tabIndex = 0;
          node.append(bonus);
        }
        return node;
      };
      const view = {
        headers: ["Waffe", "Attacke", "Parade", "Schaden", "Belastung"],
        rows: rows.map((row, index) => {
          const attribute = attrs[index], profession = professions[index], additional = extras[index];
          const attackSpecific = attribute.attack + profession.attack + additional.attack - attackCommon.value;
          const parrySpecific = attribute.parry + profession.parry + additional.parry - parryCommon.value;
          const damage = damageParts(row);
          const damageSpecific = damage.attribute + damage.profession - damageCommon;
          const attackTooltip = [
            sourceLine("Grund-A", number(row["Grund-A"])),
            sourceLine("Attributsbonus A/P (Attacke)", attribute.attack),
            sourceLine("Berufs-/Spezialbonus A/P (Attacke)", profession.attack),
            "Zusätzliche A/P-Modifikatoren: " + (row["Zusätzliche A/P-Modifikatoren"] || "nicht vorhanden")
          ].join("\n");
          const parryTooltip = [
            sourceLine("Grund-P", number(row["Grund-P"])),
            sourceLine("Attributsbonus A/P (Parade)", attribute.parry),
            sourceLine("Berufs-/Spezialbonus A/P (Parade)", profession.parry),
            "Zusätzliche A/P-Modifikatoren: " + (row["Zusätzliche A/P-Modifikatoren"] || "nicht vorhanden")
          ].join("\n");
          const damageTooltip = [
            "Grundschaden: " + row["Grundschaden"],
            "Schadensbonus Attribut: " + (row["Schadensbonus Attribut"] || "nicht vorhanden"),
            "Schadensbonus Beruf/Spezial: " + (row["Schadensbonus Beruf/Spezial"] || "nicht vorhanden")
          ].join("\n");
          return {
            ...row,
            __attack: { base: row["Grund-A"], specific: attackSpecific, tooltip: attackTooltip },
            __parry: { base: row["Grund-P"], specific: parrySpecific, tooltip: parryTooltip },
            __damage: { base: row["Grundschaden"], bonus: damageSpecific, tooltip: damageTooltip }
          };
        })
      };
      const headerTooltip = (label, values, sourceLabels) => [
        "Gemeinsame Aufschlüsselung für " + label + ":",
        sourceLine(sourceLabels[0], values.attribute),
        sourceLine(sourceLabels[1], values.profession),
        sourceLine("Zusätzliche A/P-Modifikatoren", values.additional),
        "Gesamtbonus: " + fmt(values.value),
        "Belasteter Gesamtbonus: " + fmt(values.loaded),
        "Quelltexte der zusätzlichen Modifikatoren:",
        ...[...new Set(rows.map(row => row["Zusätzliche A/P-Modifikatoren"]).filter(value => value && !/^(nicht vorhanden|—)$/i.test(value)))].map(value => "• " + value)
      ].join("\n");
      const renderCell = (key, row) => {
        if (key === "Attacke" || key === "Parade") {
          const data = key === "Attacke" ? row.__attack : row.__parry;
          const cell = el("span", "weapon-final-value");
          cell.append(el("span", "", data.base));
          if (data.specific !== 0) {
            const bonus = el("span", "weapon-row-bonus", " " + fmt(data.specific));
            bonus.dataset.tip = data.tooltip;
            bonus.tabIndex = 0;
            cell.append(bonus);
          }
          appendW10Pair(cell, SHARED_TOOLTIPS.dice.attackParry);
          return cell;
        }
        if (key === "Schaden") {
          const data = row.__damage, cell = el("span", "weapon-final-value");
          const match = /^(\d+)W(?:6)?([+-]\s*\d+)?$/i.exec(String(data.base).trim());
          if (match) {
            cell.append(document.createTextNode(match[1]));
            appendDiceImage(cell, "w6", "W6");
            if (match[2]) cell.append(document.createTextNode(" " + match[2].replace(/\s+/g, " ")));
          } else cell.append(document.createTextNode(String(data.base)));
          if (data.bonus !== 0) {
            const bonus = el("span", "weapon-row-bonus", " " + fmt(data.bonus));
            bonus.dataset.tip = data.tooltip;
            bonus.tabIndex = 0;
            cell.append(bonus);
          }
          return cell;
        }
        return null;
      };
      addSub(equipmentNested, "Waffen", rawTableCard(view, "", {
        renderHeader: label => label === "Attacke"
          ? header(label, attackCommon, headerTooltip(label, attackCommon,
            ["Attributsbonus A/P (Attacke)", "Berufs-/Spezialbonus A/P (Attacke)"]))
          : label === "Parade"
            ? header(label, parryCommon, headerTooltip(label, parryCommon,
              ["Attributsbonus A/P (Parade)", "Berufs-/Spezialbonus A/P (Parade)"]))
            : label === "Schaden"
              ? header(label, { value: damageCommon, loaded: damageCommon },
                [
                  "Gemeinsame Aufschlüsselung für Schaden:",
                  sourceLine("Schadensbonus Attribut", commonDamage("attribute")),
                  sourceLine("Schadensbonus Beruf/Spezial", commonDamage("profession")),
                  "Gesamtbonus: " + fmt(damageCommon)
                ].join("\n"))
              : null,
        renderCell,
        wideFirst: true
      }), "profile-v2-weapons");
    }
    const armor = findTable("E", label => label === "Rüstungen");
    if (armor) {
      // Die Quelldaten bleiben unverändert. Nur die sichtbare Tabelle führt beide Behinderungswerte zusammen.
      const armorView = {
        ...armor,
        headers: armor.headers
          .map(header => header === "Behinderung Beweglichkeit" ? "Behinderung" : header)
          .filter(header => header !== "Behinderung Gewandtheit"),
        rows: armor.rows.map(row => ({
          ...row,
          Behinderung: row["Behinderung Beweglichkeit"] + " / " + row["Behinderung Gewandtheit"]
        }))
      };
      addSub(equipmentNested, "Rüstung und Schutz", rawTableCard(armorView, "", {
        hiddenColumns: ["Besonderheiten"],
        cellTooltip: (header, row) => header === "Behinderung"
          ? "Beweglichkeit " + row["Behinderung Beweglichkeit"] + " / Gewandtheit " + row["Behinderung Gewandtheit"] +
            "\nDie aufgeführten Mali gelten, solange das jeweilige Rüstungsteil getragen wird. Wird es abgelegt, entfallen die entsprechenden Mali."
          : tooltipFor(armor, row, header)
      }), "profile-v2-armor");
    }
    const possessions = findTable("E", label => label === "Sonstige Ausrüstung");
    if (possessions) addSub(equipmentNested, "Besitz", rawTableCard(possessions, "", { cellTooltip: (header, row) => tooltipFor(possessions, row, header) }), "profile-v2-possessions");
    const wealth = findTable("E", label => label === "Vermögen");
    if (wealth) {
      addSub(equipmentNested, "Vermögen",
        rawValueGrid(wealth, "Geldart", "Anzahl", "sheet-grid sheet-grid-4", {
          detailFields: wealth.headers.filter(header => header !== "Geldart" && header !== "Anzahl")
        }), "profile-v2-wealth");
    }
    equipmentContent.append(equipmentNested);
    addMain("Ausrüstung", equipmentContent, "profile-v2-equipment-main");

    return content;
  }
  async function run() {
    const r=await fetch(page.dataset.profileSrc,{cache:"no-store"});
    if(r.status===404) throw Error("Für " + (CHARACTER_LABELS[page.dataset.characterId] || page.dataset.characterId || "diesen Beruf") + " ist derzeit noch kein veröffentlichtes Charakterprofil hinterlegt.");
    if(!r.ok) throw Error("JSON-Profildaten konnten nicht geladen werden.");
    const d=validate(await r.json());
    if (page.dataset.releaseGate === "required" && d.publicationMarker !== PROFILE_RELEASE_MARKER) {
      throw Error("Charakterdaten sind noch nicht ausdrücklich freigegeben.");
    }
    if (page.dataset.releaseGate === "required" && d.profile.id !== page.dataset.characterId) {
      throw Error("Die geladenen Charakterdaten gehören nicht zu dieser Charakterseite.");
    }
    window.__profileData = d; header(d.profile);
    let spellLexicon = new Map();
    if ((d.schemaVersion === 1 && page.dataset.spellLexiconSrc) || d.schemaVersion === 2) {
      const lexiconUrl = page.dataset.spellLexiconSrc || "../content/zauberlexikon.json";
      const lexiconResponse = await fetch(lexiconUrl,{cache:"no-store"});
      if (!lexiconResponse.ok) throw Error("Zentrales Zauberlexikon konnte nicht geladen werden.");
      const lexicon = await lexiconResponse.json();
      if (!lexicon || lexicon.schemaVersion !== 1 || !Array.isArray(lexicon.spells)) throw Error("Das zentrale Zauberlexikon hat eine ungültige Datenstruktur.");
      spellLexicon = new Map();
      lexicon.spells.forEach(entry => {
        if (!entry || typeof entry.id !== "string" ||
            Object.keys(entry).some(key => !["id", "effect"].includes(key)) ||
            (Object.hasOwn(entry, "effect") && typeof entry.effect !== "string")) {
          throw Error("Eintrag im Zauberlexikon enthält ungültige oder nicht unterstützte Felder.");
        }
        spellLexicon.set(entry.id, entry);
      });
    }
    const target=page.querySelector("[data-profile-content]"); target.replaceChildren();
    if(page.dataset.backgroundSrc) {
      const sr=await fetch(page.dataset.backgroundSrc,{cache:"no-store"});
      if(!sr.ok) throw Error("Hintergrund-Markdown konnte nicht geladen werden.");
      const storyText = await sr.text();
      if (page.dataset.releaseGate === "required" && !STORY_RELEASE_PATTERN.test(storyText)) {
        throw Error("Die Hintergrundgeschichte ist noch nicht ausdrücklich freigegeben.");
      }
      const story=el("div","profile-section-content"); markdown(storyText,story);
      const a=accordion("Hintergrundgeschichte",story,"profile-background",true); if(a) target.append(a);
    }
    if (d.schemaVersion === 2) {
      target.append(rawDataContent(d.sourceData, d.tooltips || {}, spellLexicon));
    } else {
      [
        ["Eigenschaften",d.attributes && attributes(d.attributes),"profile-attributes"],
        ["Fertigkeiten",d.skills && skills(d.skills),"profile-skills"],
        ["Magie",d.magic && magic(d.magic,spellLexicon),"profile-magic"],
        ["Ausrüstung",d.equipment && equipment(d.equipment),"profile-equipment"]
      ].forEach(([t,c,id])=>{ const a=accordion(t,c,id); if(a) target.append(a); });
    }
    const skillTables = Array.from(target.querySelectorAll(".skill-values-table"));
    if (skillTables.length > 1) {
      const measureBox = el("div", "skill-table-measure");
      document.body.append(measureBox);
      const clones = skillTables.map(table => table.cloneNode(true));
      clones.forEach(clone => measureBox.append(clone));
      const sharedWidth = Math.max(...clones.map(clone => clone.getBoundingClientRect().width));
      measureBox.remove();
      skillTables.forEach(table => {
        table.style.width = sharedWidth + "px";
        table.style.tableLayout = "fixed";
      });
    }
    if (typeof window.applyCharacterValueColors === "function") {
      window.applyCharacterValueColors(target);
    }
    document.querySelectorAll("[data-expand-all]").forEach(b=>b.addEventListener("click",()=>target.querySelectorAll(".profile-accordion-item,.profile-subaccordion-item").forEach(i=>{const button=i.querySelector("button");const panel=i.querySelector(".accordion-panel,.subaccordion-panel");if(button&&panel){button.setAttribute("aria-expanded","true");panel.hidden=false;}})));
    document.querySelectorAll("[data-collapse-all]").forEach(b=>b.addEventListener("click",()=>target.querySelectorAll(".profile-accordion-item,.profile-subaccordion-item").forEach(i=>{const button=i.querySelector("button");const panel=i.querySelector(".accordion-panel,.subaccordion-panel");if(button&&panel){button.setAttribute("aria-expanded","false");panel.hidden=true;}})));
    target.querySelectorAll("table.sheet-table").forEach(t=>t.querySelectorAll("thead th").forEach(th=>th.scope="col"));
    const popup=document.createElement("div"); popup.className="tooltip-portal"; popup.id="profile-tooltip-portal"; popup.setAttribute("role","tooltip"); popup.hidden=true; document.body.append(popup);
    let active=null;
    const hide=()=>{if(active)active.removeAttribute("aria-describedby");active=null;popup.hidden=true;};
    const show=node=>{if(!node.dataset.tip)return;active=node;popup.textContent=node.dataset.tip;popup.hidden=false;node.setAttribute("aria-describedby",popup.id);const r=node.getBoundingClientRect();const left=Math.max(8,Math.min(r.left+r.width/2-popup.offsetWidth/2,window.innerWidth-popup.offsetWidth-8));let top=r.top-popup.offsetHeight-9;if(top<8)top=Math.min(window.innerHeight-popup.offsetHeight-8,r.bottom+9);popup.style.left=left+"px";popup.style.top=Math.max(8,top)+"px";};
    target.querySelectorAll("[data-tip]").forEach(node=>{if(!node.hasAttribute("tabindex"))node.tabIndex=0;node.addEventListener("mouseenter",()=>show(node));node.addEventListener("mouseleave",hide);node.addEventListener("focus",()=>show(node));node.addEventListener("blur",hide);});
  }
  run().catch(error=>{ console.error(error); const t=page.querySelector("[data-profile-content]"); if(t) t.replaceChildren(el("p","profile-load-state",error.message)); });
})();