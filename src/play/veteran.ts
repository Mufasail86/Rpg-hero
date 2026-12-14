import { createCharacter } from "../create";
import { class2014 } from "../data/dnd2014";
import { SKILLS } from "../data/dnd5e";
import { blankDraft, type Character } from "../types";

/** Учебный воин по справочнику 5.1, без мастерства оружия. */
export function veteran2014(): Character {
  const draft = blankDraft();
  draft.system = "dnd5e";
  draft.edition = "dnd-2014";
  draft.name = "Ветеран";
  draft.ancestryId = "human";
  draft.backgroundId = "acolyte";
  draft.classId = "fighter";
  draft.choices.abilityMethod = "standard";
  draft.scores = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };
  draft.gearMode = "a";
  const cls = class2014("fighter");
  if (!cls) throw new Error("Нет воина справочника 5.1.");
  const fixed = new Set(["insight", "religion", "perception", "intimidation"]);
  const allowed = cls.skillChoices === "any" ? SKILLS.map(skill => skill.id) : cls.skillChoices;
  draft.multi.skills = allowed.filter(id => !fixed.has(id)).slice(0, cls.skillCount);
  if (cls.fightingStyle) draft.choices.style = "defense";
  const made = createCharacter(draft);
  if (!made.ok) throw new Error(made.error);
  made.character.id = "tutorial-dnd5e-2014-fighter";
  return made.character;
}
