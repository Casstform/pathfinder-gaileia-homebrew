import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { spawnSync } from "node:child_process";

const buildCheck = spawnSync(process.execPath, ["scripts/build-catalogue-data.mjs", "--check"], {
  encoding: "utf8"
});
assert.equal(buildCheck.status, 0, buildCheck.stderr || buildCheck.stdout);

const context = { window: {}, console };
vm.createContext(context);

for (const file of ["assets/js/catalogue-data.js"]) {
  vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file });
}

const entries = context.window.HOMEBREW_ENTRIES;
const categories = context.window.HOMEBREW_CATEGORIES;
const advancedAlchemy = context.window.GAILEIA_ADVANCED_ALCHEMY;
const formulaFilters = context.window.GAILEIA_FORMULA_FILTERS;
const rulesLinks = context.window.GAILEIA_RULE_LINKS;
const traitLinks = context.window.GAILEIA_TRAIT_URLS;
const collectionsConfig = context.window.GAILEIA_COLLECTIONS_CONFIG;
const categorySymbols = context.window.GAILEIA_CATEGORY_SYMBOLS;
const byId = Object.fromEntries(entries.map((entry) => [entry.id, entry]));
const ids = entries.map((entry) => entry.id);

assert.equal(entries.length, 111, "expected 111 catalogue entries with three Catena tiers and their equipment");
assert.equal(new Set(ids).size, ids.length, "entry IDs must be unique");
assert.equal(categories.length - 1, 14, "expected 14 collections");
assert.equal(collectionsConfig.schemaVersion, 1);
assert.equal(Object.keys(categorySymbols).length, 14);
assert.equal(advancedAlchemy.defaultLevel, 3);
assert.equal(advancedAlchemy.slotsForLevel(1), 5);
assert.equal(advancedAlchemy.slotsForLevel(3), 6);
assert.equal(advancedAlchemy.slotsForLevel(20), 14);
assert.deepEqual(
  Array.from(categories),
  [
    "All",
    "Animist",
    "Calendar",
    "Fauna/Flora",
    "Formulae",
    "House Rules",
    "Items",
    "Language",
    "Maps",
    "Oziza",
    "Ritsa",
    "Saraik",
    "Spells",
    "Subsystems",
    "WE4LAND"
  ],
  "collections must be alphabetized"
);

for (const removedId of [
  "healing-potion-custom",
  "mystery-scale",
  "mystery-white-balm",
  "rebels-revolver",
  "wand-of-allfood",
  "wand-of-shielded-arm"
]) {
  assert.ok(!byId[removedId], `${removedId} should be deleted`);
}

for (const entry of entries) {
  assert.ok(entry.title && entry.category && entry.typeLabel, `${entry.id} is missing required metadata`);
  assert.ok(categories.includes(entry.category), `${entry.id} uses unknown collection ${entry.category}`);
  assert.ok(!entry.traits.includes("3rd Party"), `${entry.id} still has the 3rd Party trait`);
  assert.ok(!entry.traits.includes("House Rule"), `${entry.id} still has the House Rule trait`);
  for (const match of entry.contentHtml.matchAll(/href="#entry\/([^"]+)"/g)) {
    assert.ok(byId[match[1]], `${entry.id} links to missing entry ${match[1]}`);
  }
  if (entry.externalUrl) assert.match(entry.externalUrl, /^https:\/\//, `${entry.id} needs an HTTPS external URL`);
}

assert.ok(rulesLinks && typeof rulesLinks === "object", "rules-term link map must be present");
for (const [term, url] of Object.entries(rulesLinks)) {
  assert.ok(term.length > 2, "rules-term link labels must be useful");
  assert.match(url, /^https:\/\/2e\.aonprd\.com\//, `${term} must use Archives of Nethys`);
}

const formulae = entries.filter((entry) => entry.category === "Formulae");
const advancedFormulae = formulae.filter((entry) => entry.advancedAlchemy);
const regularFormulae = formulae.filter((entry) => entry.regularCrafting);

assert.equal(formulae.length, 26, "expected twenty-six formulae");
assert.equal(advancedFormulae.length, 4, "expected four Advanced Alchemy formulae");
assert.equal(regularFormulae.length, 22, "expected twenty-two regular crafting formulae");
assert.equal(entries.filter((entry) => entry.typeLabel === "Character").length, 4);
assert.equal(byId["translate-chip"].headingLabel, "Focus 2");
assert.equal(byId["universal-directive"].headingLabel, "Focus 1");
assert.equal(byId["tiger-stance-razor-claws"].category, "Saraik");
assert.equal(byId["yellow-bullet"].title, "Citrine Bullet");
assert.match(byId["yellow-bullet"].contentHtml, /<dt>Price<\/dt><dd>3 gp<\/dd>/);
assert.match(byId["bull-et"].contentHtml, /transformed the projectile into a life-sized bison/);
assert.match(byId["seam-coil-bullet"].contentHtml, /split into two, with an arc of electricity/);
const echoesHtml = byId["echoes-of-a-signal"].contentHtml;
assert.match(echoesHtml, /href="https:\/\/2e\.aonsrd\.com\/spells\/7-akashic-revival"[^>]*>save point<\/a>/);
const apparitionDetails = echoesHtml.slice(echoesHtml.lastIndexOf("<h2>Apparition Spells</h2>"));
assert.ok(echoesHtml.lastIndexOf("<h2>Apparition Spells</h2>") > echoesHtml.indexOf("<h2>Vessel Spell</h2>"));
const spellIds = ["forbidding-ward", "enhance-weapon", "status", "haste", "peaceful-bubble", "truespeech", "field-of-life", "planar-seal", "save-point", "foresight"];
assert.equal((apparitionDetails.match(/class="rules-subcard"/g) || []).length, 10);
let previousSpellPosition = -1;
for (const id of spellIds) {
  const position = apparitionDetails.indexOf(`id="${id}-spell"`);
  assert.ok(position > previousSpellPosition, `${id} must appear in spell-rank order`);
  previousSpellPosition = position;
}
assert.match(apparitionDetails, /Cantrip 1/);
for (let rank = 1; rank <= 9; rank++) assert.ok(apparitionDetails.includes(`Spell ${rank}</strong>`));
assert.doesNotMatch(byId["echoes-of-a-signal"].contentHtml, /final selected version/i);
assert.match(byId["seeker-rifle"].contentHtml, /1d8 bludgeoning/);
assert.match(byId["rebels-revolver-restored"].contentHtml, /Martial Weapons/);
assert.match(byId["we4land-venting-and-submersion"].contentHtml, /Conditions\.aspx\?ID=92/);

assert.match(byId["antler-ammunition"].contentHtml, /<dt>Price<\/dt><dd>7 gp<\/dd>/);
assert.match(byId["antler-ammunition"].contentHtml, /<dt>Ammunition<\/dt><dd>Firearm rounds<\/dd>/);
assert.match(byId["antler-ammunition"].contentHtml, /<dt>Bulk<\/dt><dd>—<\/dd>/);
assert.match(byId.cryomister.contentHtml, /<dt>Price<\/dt><dd>3 gp<\/dd>/);
assert.match(byId["demortification-oil"].contentHtml, /<dt>Price<\/dt><dd>25 gp<\/dd>/);
assert.match(byId["galvanic-derringer"].contentHtml, /<dt>Range<\/dt><dd>30 feet<\/dd>/);
assert.match(byId["life-boosting-oil"].contentHtml, /<dt>Price<\/dt><dd>12 gp<\/dd>/);
assert.ok(byId["life-boosting-oil"].traits.includes("Alchemical"));
assert.ok(!byId["life-boosting-oil"].traits.includes("Magical"));
assert.match(
  byId["house-rules-players"].contentHtml,
  /property-rune capacity equals the wielder’s current ABP attack-potency value/
);
assert.match(byId["house-rules-players"].contentHtml, /consume no property-rune slots/);
assert.match(byId["house-rules-gms"].contentHtml, /consume no property-rune slots/);
assert.doesNotMatch(byId["house-rules-players"].contentHtml, /Until a final campaign conversion is adopted/);

for (const entry of advancedFormulae) {
  assert.deepEqual(Array.from(entry.cardBadges), ["Advanced Alchemy"]);
  assert.deepEqual(Array.from(entry.formulaOwners), ["WE4LAND"]);
  assert.match(entry.contentHtml, /Equipment\.aspx\?ID=1897/);
  assert.match(entry.contentHtml, /4 ammunition rounds/);
  assert.match(entry.contentHtml, /expires after 24 hours/);
  assert.match(entry.contentHtml, /data-we4land-level/);
}

for (const entry of regularFormulae) {
  assert.deepEqual(Array.from(entry.cardBadges), ["Regular Crafting"]);
  assert.match(entry.contentHtml, /requires <strong>1 day<\/strong>, a workshop/);
  assert.match(entry.contentHtml, /Critical Failure/);
  assert.match(entry.contentHtml, /Critical Success/);
  assert.match(entry.contentHtml, /10% of (?:Initial|Item) Cost/);
}

const expectedCrafting = {
  "formula-spike-launcher": [24, 125, 125, 25.0],
  "formula-integrated-silencer": [20, 25, 25, 5.0],
  "formula-quicksilver-mutagen-lesser": [13, 2, 2, 0.4],
  "formula-dread-ampoule-lesser": [13, 1.5, 1.5, 0.3],
  "formula-glue-bomb-lesser": [13, 1.5, 1.5, 0.3],
  "formula-smoke-ball-lesser": [13, 1.5, 1.5, 0.3],
  "formula-non-lethal-ammunition": [13, 1.5, 1.5, 0.3],
  "formula-antler-ammunition": [14, 3.5, 3.5, 0.7],
  "formula-creepy-crawly-crock": [13, 5, 5, 1.0],
  "formula-flamethrower": [23, 17.5, 17.5, 3.5],
  "formula-flare-cartridge": [18, 2, 2, 0.4],
  "formula-flare-pistol": [20, 1.5, 1.5, 0.3],
  "formula-galvanic-derringer": [21, 12.5, 12.5, 2.5],
  "formula-rebels-revolver": [19, 10, 10, 2.0],
  "formula-seeker-rifle": [21, 4, 4, 0.8],
  "formula-inubrix-ammunition": [33, 25, 25, 5.0],
  "formula-alchemists-fire-lesser": [15, 1.5, 1.5, 0.3],
  "formula-bottled-lightning-lesser": [15, 1.5, 1.5, 0.3],
  "formula-silencer": [14, 0.05, 0.05, 0.01],
  "formula-earplugs": [12, 0.05, 0.05, 0.01],
  "formula-black-powder-dose-or-round": [14, 0.01, "-", 0.001],
  "formula-generic-firearm-ammunition": [14, 0.05, 0.05, 0.01]
};

for (const [id, [dc, initial, final, tenPercent]] of Object.entries(expectedCrafting)) {
  assert.equal(byId[id].crafting.dc, dc, `${id} has the wrong crafting DC`);
  assert.equal(byId[id].crafting.initial, initial, `${id} has the wrong initial cost`);
  assert.equal(byId[id].crafting.final, final, `${id} has the wrong final cost`);
  assert.equal(byId[id].crafting.tenPercent, tenPercent, `${id} has the wrong 10% cost`);
}

const expectedCraftingBreakdowns = {
  "formula-spike-launcher": "24 (22 from item level, +2 from uncommon)",
  "formula-integrated-silencer": "20 (18 from item level, +2 from uncommon)",
  "formula-alchemists-fire-lesser": "15 (15 from item level)",
  "formula-antler-ammunition": "14 (16 from item level, -2 from previous crafting)",
  "formula-bottled-lightning-lesser": "15 (15 from item level)",
  "formula-black-powder-dose-or-round": "14 (14 from item level, +2 from uncommon, -2 from previous crafting)",
  "formula-creepy-crawly-crock": "13 (13 from item level)",
  "formula-dread-ampoule-lesser": "13 (15 from item level, -2 from previous crafting)",
  "formula-earplugs": "12 (14 from item level, -2 from previous crafting)",
  "formula-flamethrower": "23 (18 from item level, +5 from rare)",
  "formula-flare-cartridge": "18 (15 from item level, +5 from rare, -2 from previous crafting)",
  "formula-flare-pistol": "20 (15 from item level, +5 from rare)",
  "formula-galvanic-derringer": "21 (16 from item level, +5 from rare)",
  "formula-generic-firearm-ammunition": "14 (14 from item level, +2 from uncommon, -2 from previous crafting)",
  "formula-glue-bomb-lesser": "13 (15 from item level, -2 from previous crafting)",
  "formula-inubrix-ammunition": "33 (28 from item level, +5 from rare)",
  "formula-non-lethal-ammunition": "13 (15 from item level, -2 from previous crafting)",
  "formula-quicksilver-mutagen-lesser": "13 (15 from item level, -2 from previous crafting)",
  "formula-rebels-revolver": "19 (16 from item level, +5 from rare, -2 from previous crafting)",
  "formula-seeker-rifle": "21 (16 from item level, +5 from rare)",
  "formula-silencer": "14 (14 from item level, +2 from uncommon, -2 from previous crafting)",
  "formula-smoke-ball-lesser": "13 (15 from item level, -2 from previous crafting)"
};

for (const [id, dcText] of Object.entries(expectedCraftingBreakdowns)) {
  assert.ok(
    byId[id].contentHtml.includes(`<dt>Crafting DC</dt><dd>${dcText}</dd>`),
    `${id} is missing its Crafting DC breakdown`
  );
}

assert.match(byId["formula-antler-ammunition"].contentHtml, /#entry\/antler-ammunition/);
assert.match(byId["formula-non-lethal-ammunition"].contentHtml, /#entry\/non-lethal-ammunition/);

const formulaArchiveLinks = {
  "formula-dread-ampoule-lesser": "https://2e.aonprd.com/Equipment.aspx?ID=3292",
  "formula-glue-bomb-lesser": "https://2e.aonprd.com/Equipment.aspx?ID=3295",
  "formula-quicksilver-mutagen-lesser": "https://2e.aonprd.com/Equipment.aspx?ID=3319",
  "formula-smoke-ball-lesser": "https://2e.aonprd.com/Equipment.aspx?ID=3360",
  "formula-alchemists-fire-lesser": "https://2e.aonprd.com/Equipment.aspx?ID=3287",
  "formula-bottled-lightning-lesser": "https://2e.aonprd.com/Equipment.aspx?ID=3290",
  "formula-black-powder-dose-or-round": "https://2e.aonprd.com/Equipment.aspx?ID=1190",
  "formula-generic-firearm-ammunition": "https://2e.aonprd.com/Weapons.aspx?ID=211",
  "formula-silencer": "https://2e.aonprd.com/Equipment.aspx?ID=1206",
  "formula-earplugs": "https://2e.aonprd.com/Equipment.aspx?ID=1203"
};

for (const [id, url] of Object.entries(formulaArchiveLinks)) {
  assert.match(byId[id].contentHtml, new RegExp(url.replace(/[.?]/g, "\\$&")), `${id} must use its direct Archives of Nethys link`);
  assert.doesNotMatch(byId[id].contentHtml, /Search\.aspx/, `${id} must not use a search link`);
}

const crock = byId["creepy-crawly-crock"];
assert.equal(crock.category, "Items");
assert.equal(crock.typeLabel, "Alchemy");
assert.equal(crock.levelLabel, "Item 1");
assert.deepEqual(Array.from(crock.traits), ["Alchemical", "Unique"]);
assert.match(crock.contentHtml, /<dt>Price<\/dt><dd>10 gp<\/dd>/);
assert.match(crock.contentHtml, /<dt>Bulk<\/dt><dd>L<\/dd>/);
assert.match(crock.contentHtml, /Held in 1 hand/);
assert.match(crock.contentHtml, /Feed the Culture/);
assert.match(crock.contentHtml, /one harmless Tiny insect/);
assert.match(crock.contentHtml, /dies harmlessly at the beginning of your next daily preparations/);

const crockFormula = byId["formula-creepy-crawly-crock"];
assert.deepEqual(Array.from(crockFormula.formulaOwners), ["Ritsa"]);
assert.match(crockFormula.contentHtml, /<dt>Known By<\/dt><dd>Ritsa<\/dd>/);
assert.match(crockFormula.contentHtml, /#entry\/creepy-crawly-crock/);

assert.equal(typeof formulaFilters.matches, "function");
const expectedFormulaFilterCounts = {
  all: 26,
  advanced: 4,
  regular: 22,
  ritsa: 1,
  we4land: 25
};
for (const [filter, count] of Object.entries(expectedFormulaFilterCounts)) {
  assert.equal(
    formulae.filter((entry) => formulaFilters.matches(entry, filter)).length,
    count,
    `${filter} Formulae filter has the wrong count`
  );
}

const expectedCombinedFormulaFilterCounts = [
  [["ritsa", "we4land"], 26],
  [["regular", "advanced"], 26],
  [["ritsa", "advanced"], 0],
  [["ritsa", "regular"], 1],
  [["we4land", "advanced"], 4],
  [["we4land", "regular"], 21],
  [["ritsa", "we4land", "advanced"], 4],
  [["ritsa", "we4land", "regular"], 22]
];
for (const [filters, count] of expectedCombinedFormulaFilterCounts) {
  assert.equal(
    formulae.filter((entry) => formulaFilters.matches(entry, filters)).length,
    count,
    `${filters.join(" + ")} Formulae filters must combine as a union`
  );
}

const expectedCharacterFeatCounts = {
  "oziza-character": 7,
  "ritsa-character": 9,
  "saraik-character": 10,
  "we4land-character": 8
};
let featTotal = 0;
for (const [id, count] of Object.entries(expectedCharacterFeatCounts)) {
  const character = byId[id];
  assert.equal(character.featSummaries.length, count, `${id} has the wrong number of feat summaries`);
  assert.match(character.contentHtml, /class="feat-summary-list/);
  for (const feat of character.featSummaries) {
    assert.match(feat.url, /^https:\/\/2e\.aonprd\.com\/(Feats|Heritages)\.aspx\?ID=\d+$/);
    assert.ok(feat.description.length >= 25, `${id}: ${feat.name} needs a useful description`);
    assert.match(character.contentHtml, new RegExp(`>${feat.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}<\\/a>`));
  }
  featTotal += character.featSummaries.length;
}
assert.equal(featTotal, 34, "expected 34 linked feat summaries across the four characters");

const expectedCharacterFeatures = {
  "oziza-character": ["Oziza Features", 8],
  "ritsa-character": ["Ritsa Features", 9],
  "saraik-character": ["Saraik Features", 8],
  "we4land-character": ["WE4LAND Features", 8]
};
for (const [id, [title, count]] of Object.entries(expectedCharacterFeatures)) {
  const character = byId[id];
  assert.equal(character.title, title);
  assert.equal(character.featureSummaries.length, count, `${id} has the wrong feature count`);
  assert.match(character.contentHtml, /<h2>Current Features<\/h2>/);
  assert.match(character.contentHtml, /<h2>Current Feats<\/h2>/);
  for (const feature of character.featureSummaries) {
    assert.match(feature.url, /^https:\/\/2e\.aonprd\.com\/(Ancestries|Classes|Mysteries|Practices|Ways)\.aspx\?ID=\d+$/);
    assert.ok(feature.description.length >= 25, `${id}: ${feature.name} needs a useful description`);
  }
}

assert.ok(byId["oziza-character"].featSummaries.some((feat) => feat.name === "Rehydration"));
assert.match(byId["oziza-character"].contentHtml, /Feats\.aspx\?ID=2312/);

assert.ok(!byId["campaign-house-rules"], "the retired Campaign House entry must be removed");
const houseRules = entries.filter((entry) => entry.category === "House Rules");
assert.equal(houseRules.length, 2, "House Rules must contain only the Player and GM entries");
assert.deepEqual(
  Array.from(houseRules, (entry) => entry.id).sort(),
  ["house-rules-gms", "house-rules-players"]
);
assert.equal(byId["house-rules-gms"].gmOnly, true, "the GM rules must be GM-only by default");
assert.equal((byId["house-rules-players"].contentHtml.match(/data-house-rule/g) || []).length, 21);
assert.equal((byId["house-rules-gms"].contentHtml.match(/data-house-rule/g) || []).length, 21);
assert.match(byId["house-rules-players"].contentHtml, /<h2 data-no-rule-link>Automatic Bonus Progression<\/h2>/);
assert.match(byId["house-rules-gms"].contentHtml, /<h2 data-no-rule-link>Automatic Bonus Progression<\/h2>/);
assert.match(byId["house-rules-gms"].contentHtml, /Four Aspects of a Soul/);
assert.match(byId["house-rules-gms"].contentHtml, /Revitalize/);
assert.match(byId["house-rules-gms"].contentHtml, /Rituals\.aspx\?ID=20/);
assert.match(byId["house-rules-players"].contentHtml, /Rules\.aspx\?ID=2741/);
assert.match(byId["house-rules-players"].contentHtml, /Skills\.aspx\?ID=49/);
assert.match(byId["house-rules-players"].contentHtml, /Skills\.aspx\?ID=37/);

assert.match(byId["ritsa-nature-for-medicine"].contentHtml, /Skills\.aspx\?ID=42/);
assert.match(byId["ritsa-nature-for-medicine"].contentHtml, /Feats\.aspx\?ID=760/);
assert.match(byId["ritsa-nature-for-medicine"].contentHtml, /Feats\.aspx\?ID=5234/);
assert.match(byId["ritsa-familiars"].contentHtml, /Familiars\.aspx\?ID=72&Abilities=true/);

const ozizaSpells = byId["oziza-spells"].contentHtml;
for (const spellId of [2075, 1498, 1554, 1585, 2345, 1493]) {
  assert.match(ozizaSpells, new RegExp(`Spells\\.aspx\\?ID=${spellId}`));
}
assert.match(ozizaSpells, /<td>Fire<\/td><td>Electricity<\/td>/);
assert.match(ozizaSpells, /<td>Spirit<\/td><td>Cold<\/td>/);
assert.match(byId["oziza-rehydration"].contentHtml, /Feats\.aspx\?ID=2312/);

assert.equal(byId["gaileian-calendar"].category, "Calendar");
assert.equal(
  byId["gaileian-calendar"].externalUrl,
  "https://app.fantasy-calendar.com/calendars/efd86919d920668ad5ca0f40f70c3031"
);
assert.equal(byId["gaileian-calendar"].pcAccessible, true);

const feedback7NewEntries = [
  "tiger-stance-claws",
  "enregalia-vetericus-encyclopedia-volume-mccxxxiv",
  "enregalia-vetericus-encyclopedia-volume-mmmmcccxxi",
  "necklace-of-knives",
  "pompous-mask"
];
for (const id of feedback7NewEntries) {
  assert.ok(byId[id], `Feedback 7 entry ${id} is missing`);
  assert.match(byId[id].source, /Compendium-Items-25-8-26\.json/);
}
assert.equal(entries.filter((entry) => entry.category === "Items").length, 47);
assert.equal(entries.filter((entry) => entry.category === "Oziza").length, 4);
assert.equal(entries.filter((entry) => entry.category === "Saraik").length, 3);
assert.equal(byId["tiger-stance-claws"].category, "Saraik");
assert.equal(byId["walking-cauldron"].title, "Stu the Walking Cauldron");
assert.match(byId["walking-cauldron"].contentHtml, /<dt>Bulk<\/dt><dd>4<\/dd>/);
assert.match(byId["walking-cauldron"].contentHtml, /<dt>Price<\/dt><dd>12 gp<\/dd>/);
assert.match(byId["flare-pistol"].contentHtml, /DC 15 Fortitude save/);
assert.match(byId["flare-pistol"].contentHtml, /Critical Failure/);
assert.match(byId["enregalia-vetericus-encyclopedia-volume-mdccxiii"].contentHtml, /Karen/);
assert.match(byId["itchy-scale"].contentHtml, /large gills along your neck/);

const finalCatalogueText = entries.map((entry) => [
  entry.title,
  entry.summary,
  entry.intro,
  entry.contentHtml
].join("\n")).join("\n");
assert.doesNotMatch(finalCatalogueText, /Absorb Familiar/);
assert.equal(rulesLinks["Absorb Familiar"], undefined);
assert.equal(
  rulesLinks["Tattoo Transformation"],
  "https://2e.aonprd.com/Familiars.aspx?ID=72&Abilities=true"
);
assert.match(byId["ritsa-familiars"].contentHtml, /Tattoo Transformation/);
assert.match(byId["ritsa-familiars"].contentHtml, /Familiars\.aspx\?ID=72&Abilities=true/);
assert.equal(traitLinks.conjuration, "https://2e.aonprd.com/Traits.aspx?ID=33");
assert.equal(traitLinks.transmutation, "https://2e.aonprd.com/Traits.aspx?ID=157");

const inubrix = byId["inubrix-ammunition"];
assert.equal(inubrix.category, "Items");
assert.equal(inubrix.levelLabel, "Item 11");
assert.equal(inubrix.headingLabel, "Item 11");
assert.deepEqual(Array.from(inubrix.traits), ["Consumable", "Precious", "Rare"]);
assert.match(inubrix.contentHtml, /<dt>Price<\/dt><dd>50 gp<\/dd>/);
assert.match(inubrix.contentHtml, /<dt>Bulk<\/dt><dd>—<\/dd>/);
assert.match(inubrix.contentHtml, /reduces the weapon's damage die by 1 size/);
assert.match(inubrix.contentHtml, /don't trigger the Shield Block reaction from a metal shield/);
assert.match(inubrix.contentHtml, /normally deal 1d4 damage can't be crafted from inubrix/);

const chitinousServants = byId["buzzing-servants"];
assert.equal(chitinousServants.title, "Chitinous Servants");
assert.deepEqual(Array.from(chitinousServants.traits), ["Rare", "Concentrate", "Manipulate"]);
assert.match(chitinousServants.intro, /chitinous swarm or calcium carbonate growth/);
assert.match(chitinousServants.contentHtml, /<dt>Rank<\/dt><dd>Spell 2<\/dd>/);
assert.match(chitinousServants.contentHtml, /<dt>Actions<\/dt><dd><span class="action-icon" aria-label="three actions">◆◆◆<\/span><\/dd>/);
assert.doesNotMatch(chitinousServants.contentHtml, /<dt>Cast<\/dt>/);
assert.match(chitinousServants.contentHtml, /may grow in, leaving the original swarm or growth as is/);

const universalDirective = byId["universal-directive"];
assert.match(universalDirective.contentHtml, /<dt>Rank<\/dt><dd>Focus 1<\/dd>/);
assert.match(universalDirective.contentHtml, /<dt>Actions<\/dt>/);
assert.doesNotMatch(universalDirective.contentHtml, /<dt>Cast<\/dt>/);

const albatrabbitTattoo = byId["oziza-albatrabbit-tattoo"];
assert.equal(albatrabbitTattoo.category, "Oziza");
assert.deepEqual(Array.from(albatrabbitTattoo.traits), ["Invested", "Magical", "Tattoo"]);
assert.match(albatrabbitTattoo.contentHtml, /<dt>Price<\/dt><dd>60 gp<\/dd>/);
assert.match(albatrabbitTattoo.contentHtml, /<dt>Bulk<\/dt><dd>-<\/dd>/);
assert.match(albatrabbitTattoo.contentHtml, /<dt>Frequency<\/dt><dd>Once per day<\/dd>/);
assert.match(albatrabbitTattoo.contentHtml, /Spells\.aspx\?ID=1711/);
assert.match(albatrabbitTattoo.contentHtml, /A sudden, unexpected wind pushes you forward/);
assert.match(albatrabbitTattoo.contentHtml, /<dt>Rank<\/dt><dd>Spell 1<\/dd>/);
assert.match(albatrabbitTattoo.contentHtml, /<dt>Actions<\/dt><dd><span class="action-icon" aria-label="two actions">◆◆<\/span><\/dd>/);
assert.doesNotMatch(albatrabbitTattoo.contentHtml, /<p>This tattoo, skillfully etched/);
assert.doesNotMatch(albatrabbitTattoo.contentHtml, /<p><strong>Spell 1<\/strong><\/p>/);

for (const id of [
  "formula-flamethrower",
  "formula-flare-cartridge",
  "formula-flare-pistol",
  "formula-galvanic-derringer",
  "formula-rebels-revolver",
  "formula-seeker-rifle",
  "formula-inubrix-ammunition",
  "formula-alchemists-fire-lesser",
  "formula-bottled-lightning-lesser",
  "formula-silencer",
  "formula-earplugs"
]) {
  assert.match(byId[id].source, /Feedback 9/);
  assert.deepEqual(Array.from(byId[id].formulaOwners), ["WE4LAND"]);
  assert.match(byId[id].contentHtml, /10% of Item Cost/);
}
assert.equal(byId["formula-rebels-revolver"].title, "Rebel's Revolver");
assert.equal(byId["formula-flamethrower"].title, "Automaton's Flamethrower");
assert.match(byId["formula-rebels-revolver"].contentHtml, /#entry\/rebels-revolver-restored/);

for (const id of [
  "formula-black-powder-dose-or-round",
  "formula-generic-firearm-ammunition"
]) {
  assert.match(byId[id].source, /Feedback 10/);
  assert.deepEqual(Array.from(byId[id].formulaOwners), ["WE4LAND"]);
  assert.match(byId[id].contentHtml, /10% of Item Cost/);
}
assert.match(byId["formula-black-powder-dose-or-round"].contentHtml, /<dt>Final Cost<\/dt><dd>-<\/dd>/);

assert.equal(formulae.filter((entry) => entry.formulaOwners.includes("WE4LAND")).length, 25);
assert.equal(formulae.filter((entry) => entry.formulaOwners.includes("Ritsa")).length, 1);

for (const retiredFormulaId of ["formula-alchemists-toolkit"]) {
  assert.ok(!byId[retiredFormulaId], `${retiredFormulaId} should not remain in the current formula list`);
}


const veteranCatenaIds = ["catena-field-operative","catena-severer","catena-pursuer","catena-custodian","catena-bulwark"];
const solidarityDeviceIds = ["black-globe","mirror-turn-prism","backstitch-cloth","locked-time-leak","tuning-stake","forecasting-plug","wardshear-lacquer","tapestry-scribe","nullfoam-canister","hostbreaker-bell"];
for (const id of veteranCatenaIds) {
  const entry = byId[id];
  assert.ok(entry, `missing veteran Catena ${id}`);
  assert.equal(entry.category, "Fauna/Flora");
  assert.equal(entry.levelLabel, "Creature 20");
  assert.equal(entry.gmOnly, true, `${id} must stay locked GM-only`);
  assert.match(entry.contentHtml, /Noqual/);
  assert.match(entry.contentHtml, /GM Tactics/);
}
for (const id of solidarityDeviceIds) {
  const entry = byId[id];
  assert.ok(entry, `missing Solidarity Project item ${id}`);
  assert.equal(entry.category, "Items");
  assert.equal(entry.gmOnly, true, `${id} must stay locked GM-only`);
  assert.ok(!entry.contentHtml.includes(`<p>${entry.intro}</p>`), `${id} should not duplicate its italicized introduction`);
  assert.match(entry.levelLabel, /^Item (16|17|18|19)$/);
  assert.ok(entry.contentHtml.includes("<dt>Price</dt>"));
  assert.ok(entry.contentHtml.includes("<dt>Activate</dt>"));
}
for (const entry of [...veteranCatenaIds, ...solidarityDeviceIds].map(id => byId[id])) {
  assert.match(entry.contentHtml, /(counteract|damage|Stride|immobilized|restrained|saving|resistance|reaction|React|Spell|spell)/i);
}
assert.match(byId["nullfoam-canister"].contentHtml, /passes through at least 5 feet of foam/);
assert.match(byId["backstitch-cloth"].contentHtml, /Escape DC 39/);
assert.ok(byId["catena-field-operative"].contentHtml.includes('#entry/black-globe'));
assert.ok(byId["catena-custodian"].contentHtml.includes('#entry/forecasting-plug'));


const juniorCatenaIds = ["catena-rookie", "catena-officer"];
const juniorDeviceIds = ["black-globe-lesser","nullfoam-canister-lesser","black-globe-service","tapestry-scribe-service","nullfoam-canister-service","tuning-stake-service","forecasting-plug-service"];
for (const id of juniorCatenaIds) {
  const entry = byId[id];
  assert.ok(entry, `missing junior Catena ${id}`);
  assert.equal(entry.category, "Fauna/Flora");
  assert.equal(entry.gmOnly, true, `${id} must be permanently GM-only`);
  assert.match(entry.levelLabel, /^Creature (6|13)$/);
  assert.ok(entry.contentHtml.includes("GM Tactics"));
  assert.ok(entry.contentHtml.includes("Chain Classification"));
}
for (const id of juniorDeviceIds) {
  const entry = byId[id];
  assert.ok(entry, `missing service or lesser consumable ${id}`);
  assert.equal(entry.category, "Items");
  assert.equal(entry.gmOnly, true, `${id} must be permanently GM-only`);
  assert.ok(entry.traits.includes("Consumable"));
  assert.ok(entry.contentHtml.includes("<dt>Price</dt>"));
  assert.ok(entry.contentHtml.includes("<dt>Activate</dt>"));
  assert.ok(entry.contentHtml.includes("<h3>Effect</h3>"));
  assert.ok(!entry.contentHtml.includes(`<p>${entry.intro}</p>`), `${id} repeats the italicized description`);
}
assert.equal(byId["catena-rookie"].levelLabel, "Creature 6");
assert.equal(byId["catena-officer"].levelLabel, "Creature 13");
assert.ok(byId["catena-rookie"].contentHtml.includes("#entry/black-globe-lesser"));
assert.ok(byId["catena-officer"].contentHtml.includes("#entry/tuning-stake-service"));
assert.ok(byId["catena-officer"].contentHtml.includes("#entry/forecasting-plug-service"));
assert.ok(byId["nullfoam-canister-lesser"].contentHtml.includes("5 feet of foam"));
assert.ok(byId["nullfoam-canister-service"].contentHtml.includes("5 feet of foam"));
assert.ok(byId["black-globe-lesser"].contentHtml.includes("counteract rank 2"));
assert.ok(byId["black-globe-service"].contentHtml.includes("counteract rank 6"));

const appSource = fs.readFileSync("assets/js/app.js", "utf8");
const cssSource = fs.readFileSync("assets/css/styles.css", "utf8");
const htmlSource = fs.readFileSync("index.html", "utf8");
const visibilitySource = fs.readFileSync("assets/js/visibility-config.js", "utf8");
const canonicalEntries = JSON.parse(fs.readFileSync("content/entries.json", "utf8"));
const canonicalCollections = JSON.parse(fs.readFileSync("content/collections.json", "utf8"));
assert.equal(canonicalEntries.entries.length, entries.length);
assert.deepEqual(
  Array.from(canonicalCollections.collections, (collection) => collection.name),
  Array.from(categories)
);
assert.match(appSource, /showAll:\s*false/, "catalogue must start with All deselected");
assert.match(appSource, /if \(!state\.showAll && state\.categories\.size === 0\) return \[\]/, "zero-selection state must show no entries");
assert.match(appSource, /resultsHeading\.hidden = !hasCollectionSelection/, "results heading must hide with no collection selected");
assert.match(appSource, /category === "All" \? \["All", "None"\]/, "collection controls must place None after All");
assert.match(appSource, /if \(category === "None"\) \{\s*state\.showAll = false;\s*state\.categories\.clear\(\);\s*state\.formulaFilters\.clear\(\);/s, "None must clear every collection selection");
assert.match(appSource, /formulaFilters:\s*new Set\(\)/, "Formulae filters must allow multiple selections");
assert.match(appSource, /state\.formulaFilters\.clear\(\)/, "Formulae filters must reset to All");
assert.match(appSource, /function linkRulesTerms\(container\)/, "rules terms need automatic Archives of Nethys links");
assert.match(appSource, /linkRulesTerms\(detailView\)/, "rules-term linking must run on entry pages");
assert.match(appSource, /\[data-no-rule-link\]/, "marked headings must opt out of automatic rules links");
assert.match(appSource, /window\.GAILEIA_CATEGORY_SYMBOLS/);
assert.match(htmlSource, /assets\/js\/catalogue-data\.js/);
assert.match(htmlSource, /rel="canonical" href="https:\/\/casstform\.github\.io\/pathfinder-gaileia-homebrew\/"/);
assert.doesNotMatch(htmlSource, /preview passcode|PC preview/);
assert.doesNotMatch(htmlSource, /feedback\d-data|phase3-data|catalogue-updates|assets\/js\/content\.js/);
assert.equal(fs.existsSync("assets/js/content.js"), false, "the retired root catalogue layer must stay removed");
assert.equal(fs.existsSync("preview/assets"), false, "the preview must not retain a duplicate production asset tree");
const previewRedirectSource = fs.readFileSync("preview/index.html", "utf8");
assert.match(previewRedirectSource, /window\.location\.replace\(target\.href\)/);
assert.match(previewRedirectSource, /target\.hash = window\.location\.hash/);
assert.match(visibilitySource, /window\.GAILEIA_VISIBILITY_CONFIG/);
assert.match(visibilitySource, /gmPasscodeSha256/);
assert.match(
  visibilitySource,
  /https:\/\/gaileia-visibility-service\.casstform\.chatgpt\.site/,
  "shared visibility service must stay connected"
);
assert.match(appSource, /function visibilityControlMarkup\(entry,/);
assert.match(appSource, /function renderVisibilityManager\(\)/);
assert.match(appSource, /async function setEntryGmOnly\(entry, marked\)/);
assert.match(appSource, /if \(!state\.visibilityReady && state\.mode === "pc"\) return \[\]/);
assert.match(appSource, /data-visibility-id/);
assert.match(appSource, /entry\.traits\.join\(" "\)/, "PC search must include the traits players can now see");
assert.equal((appSource.match(/const visibleTraits = `<ul class="trait-list/g) || []).length, 2, "traits must render on both catalogue cards and entry pages in PC and GM views");
assert.match(cssSource, /\.trait \{[\s\S]*?height: 23px;[\s\S]*?min-height: 23px;/, "all trait chips must use one explicit height");
assert.match(cssSource, /\.trait a \{[\s\S]*?height: 100%;[\s\S]*?min-height: 0;/, "linked trait labels must fill the same chip height");
assert.match(cssSource, /\.detail-body \.trait-list > \.trait \{[\s\S]*?margin-top: 0;/, "generic detail-list spacing must not stagger trait chips");
assert.doesNotMatch(
  appSource,
  /if \(entry\.externalUrl \|\| state\.mode === "gm"\) return true/,
  "external links must not bypass GM-only restrictions"
);
assert.match(htmlSource, /id="manage-visibility"/);
assert.match(htmlSource, /id="visibility-dialog"/);
assert.match(htmlSource, /id="visibility-manager-list"/);
assert.match(htmlSource, /id="entry-total">111</);
assert.match(htmlSource, /id="collection-total">14</);
assert.match(htmlSource, /id="formula-filters"/);

console.log("Production compendium validation passed: 111 entries, 14 collections, and canonical data is current.");


assert.equal(byId["integrated-silencer"].levelLabel, "Item 3");
assert.match(byId["integrated-silencer"].contentHtml, /50 gp/);
assert.match(byId["formula-integrated-silencer"].contentHtml, /#entry\/integrated-silencer/);
assert.match(byId["formula-black-powder-dose-or-round"].contentHtml, /Keg/);
assert.equal(byId["formula-black-powder-horn"], undefined);
for (const {crafting, contentHtml} of regularFormulae) {
  const full = crafting.initial + (crafting.final === "-" ? 0 : crafting.final);
  assert.ok(Math.abs(crafting.tenPercent - full / 10) < 1e-8);
  assert.match(contentHtml, /10% of Item Cost/);
}
