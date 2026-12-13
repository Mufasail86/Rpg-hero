import raw from "./paizo-sources.json";

export { ORC_ATTRIBUTION, ORC_NOTICE, PAIZO_TRADEMARK, SRD_2014_NOTICE, SRD_2024_NOTICE } from "./license-notices";

export interface PaizoSource {
  title: string;
  license: "orc" | "ogl";
  group: "rules" | "story" | "legacy";
  notice: string;
}

/** Официальные названия и строки прав. Список собран из данных, не из каталога издателя целиком. */
export const PAIZO_SOURCES = raw as PaizoSource[];

/**
 * Русская подпись книги в карточках, как она лежит в данных,
 * и официальное название той же публикации.
 */
export const STORED_BOOK: Record<string, string> = {
  "Ядро игрока": "Pathfinder Player Core",
  "Ядро игрока 2": "Pathfinder Player Core 2",
  "Ядро ведущего": "Pathfinder GM Core",
  "Невозможная магия": "Pathfinder Impossible Magic",
  "Война бессмертных": "Pathfinder War of Immortals",
  "Вой дикой природы": "Pathfinder Howl of the Wild",
  "Тёмный архив": "Pathfinder Dark Archive (Remastered)",
  "Тянь-Ся": "Pathfinder Lost Omens Tian Xia Character Guide",
  "Боевой клич": "Pathfinder Battlecry!",
  "Пушки и шестерни": "Pathfinder Guns & Gears",
  "Божественные тайны": "Pathfinder Lost Omens Divine Mysteries",
  "Адские сводки": "Pathfinder Lost Omens Hellfire Dispatches",
  "Челиакс": "Pathfinder Lost Omens Cheliax, Infernal Inheritance",
  "Соперничающие академии": "Pathfinder Lost Omens Rival Academies",
  "Сияющие королевства": "Pathfinder Lost Omens Shining Kingdoms",
  "Драконий кодекс": "Pathfinder Lost Omens Draconic Codex",
  "Открытое море": "Pathfinder Lost Omens High Seas",
  "Сокровищница": "Pathfinder Treasure Vault (Remastered)",
  "Ядро персонажей ведущего": "Pathfinder NPC Core",
  "Ядро чудовищ": "Pathfinder Monster Core",
  "Ядро чудовищ 2": "Pathfinder Monster Core 2",
  "Когти тирана": "Pathfinder Claws of the Tyrant",
  "Добыча смерти": "Pathfinder Adventure: Prey for Death",
  "Рука мёртвого бога": "The Dead God's Hand",
  "Тянь-Ся: мир": "Pathfinder Lost Omens Tian Xia World Guide",
  "Проводники врат": "Gatewalkers Player's Guide (Remastered)",
  "Заметки издателя": "Paizo Blog: Foolish Housekeeping and Other Articles",
};

/** Короткое имя издания в поле sourceVersion и официальное название. */
export const SOURCE_VERSION_BOOK: Record<string, string> = {
  "Player Core": "Pathfinder Player Core",
  "Player Core 2": "Pathfinder Player Core 2",
  "GM Core": "Pathfinder GM Core",
  "Core Rulebook": "Pathfinder Core Rulebook (Second Edition)",
  "Advanced Player's Guide": "Pathfinder Advanced Player's Guide",
  "Gamemastery Guide": "Pathfinder Gamemastery Guide",
};
