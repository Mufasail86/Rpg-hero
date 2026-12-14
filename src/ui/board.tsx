import { useState, type CSSProperties } from "react";
import { SKILLS as DND_SKILLS } from "../data/dnd5e";
import { rulesOf } from "../data/editions";
import { ANCESTRIES, SKILLS as PF_SKILLS } from "../data/pf2e";
import { VERSATILE } from "../data/versatile";
import { sheetDnd } from "../dnd/build";
import { attackName, checkName, damageName, parseDamageFormula, rememberRoll, rollCheck, rollDamage, saveName, type SheetRollResult } from "../play/sheet-roll";
import { conditionList } from "../create";
import { undoLevelUp } from "../levelup";
import { armorClass, initiativeOf, saveMod, skillRows, speedOf, xpToNext } from "../rules";
import {
  ABILITIES,
  ABILITY_NAME,
  ABILITY_SHORT,
  type Character,
  fmt,
  mod,
  uid,
} from "../types";
import { portraitSrc } from "./art";
import { printHeroSheet } from "../print/sheet";
import { HeroCarry } from "./share";
import { CropDialog } from "./lightbox";
import { go, useInfo } from "./common";
import { sheetDerived } from "./remaster";
import { TurnHints } from "./beginner";
import { RollStrip } from "./sheet-roll";
import { choiceCaption } from "../pf2e/build";
import { rulesCatalog } from "../data/catalog";

const PF_RANKS = ["untrained", "trained", "expert", "master", "legendary"] as const;
const PIP_LETTER = ["О", "Э", "М", "Л"];

export function CharacterBoard({ character, commit, hints = false }: { character: Character; commit: (next: Character) => void; hints?: boolean }) {
  const open = useInfo();
  const derived = sheetDerived(character);
  const dnd = sheetDnd(character);
  const pf = character.system === "pf2e";

  function tell(title: string, text: string) {
    open(title, text);
  }

  function keep(result: SheetRollResult) {
    commit({
      ...character,
      rolls: rememberRoll(character.rolls, {
        id: uid(),
        at: Date.now(),
        system: character.system,
        edition: rulesOf(character).edition,
        action: result.action,
        dice: result.dice,
        kept: result.kept,
        modifier: result.modifier,
        total: result.total,
        dc: null,
        verdict: result.verdict,
      }),
    });
  }

  function roll(label: string, modifier: number, kind: "check" | "attack" = "check") {
    const action = kind === "attack"
      ? label === "Атака" || label === "Удар" ? "Атака" : label.startsWith("Атака") ? label : attackName(label)
      : label;
    keep(rollCheck({
      action,
      modifier,
      system: character.system,
      edition: rulesOf(character).edition,
      kind,
    }));
  }

  function rollHarm(label: string, formula: string) {
    const result = rollDamage({ action: damageName(label), formula });
    if (result) keep(result);
  }

  const ancestry = ANCESTRIES.find((item) => item.id === character.ancestryId);
  const heritage = ancestry?.heritages.find((item) => item.id === character.progress?.heritageId)?.name ?? "";
  const versatileId = character.versatileHeritageId || character.progress?.versatileHeritageId || "";
  const versatile = VERSATILE.find((item) => item.id === versatileId)?.name ?? "";
  const heritageSkillId = character.progress?.choices.find((choice) => choice.source === "heritage-skill")?.pick ?? "";
  const heritageSkill = PF_SKILLS.find((skill) => skill.id === heritageSkillId)?.name ?? "";
  const heritageCore = [heritage, heritage === "Умелый" && heritageSkill ? heritageSkill : "", versatile].filter(Boolean).join(" · ");
  const heritageLine = heritageCore || (pf ? "наследие не выбрано" : character.subclassName || "подкласс не выбран");
  const maxHp = derived?.hp.value ?? dnd?.hp.value ?? character.hpCurrent;
  const ac = derived
    ? { value: derived.ac.value, text: [derived.ac.formula, ...derived.ac.aside].join("\n") }
    : dnd
      ? { value: dnd.ac.value, text: [dnd.ac.formula, ...dnd.ac.aside].join("\n") }
      : armorClass(character);
  const speed = derived
    ? { value: derived.speed.value, text: derived.speed.formula }
    : dnd
      ? { value: dnd.speed.value, text: dnd.speed.formula }
      : speedOf(character);
  const perception = derived
    ? { value: derived.perception.value, text: derived.perception.formula, rank: derived.perception.rank }
    : { value: dnd?.initiative.value ?? initiativeOf(character).value, text: dnd?.initiative.formula ?? initiativeOf(character).text, rank: character.perceptionRank || "untrained" };
  const initiativeValue = derived?.initiative.value ?? perception.value;
  const initiativeText = derived ? [derived.initiative.formula, ...derived.initiative.aside].filter(Boolean).join("\n") : perception.text;
  const spellAttack = derived?.spell
    ? derived.spell.value - 10
    : dnd && character.spellcasting
      ? dnd.pb + dnd.abilities[character.spellcasting.ability].mod
      : null;
  const wornArmor = character.items.find((item) => item.kind === "armor" && item.equipped);
  const shield = character.items.find((item) => item.kind === "shield");
  const dying = character.conditionValues.dying ?? 0;
  const wounded = character.conditionValues.wounded ?? 0;
  const skills = skillLines(character, derived, dnd);
  const strikes = strikeLines(character, derived, dnd);
  const melee = strikes.filter((row) => !row.ranged).slice(0, 3);
  const ranged = strikes.filter((row) => row.ranged).slice(0, 2);
  const conditionText = conditionSummary(character);

  function setNumber(partial: Partial<Character>) {
    commit({ ...character, ...partial });
  }

  function setTrack(id: "dying" | "wounded", value: number) {
    const conditionValues = { ...character.conditionValues };
    const conditions = character.conditions.filter((item) => item !== id);
    if (value > 0) {
      conditionValues[id] = value;
      conditions.push(id);
    } else delete conditionValues[id];
    commit({ ...character, conditionValues, conditions });
  }

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const attack = melee[0]?.attack ?? ranged[0]?.attack ?? 0;
  return (
    <section className={`character-board${hints ? " has-hint" : ""}`} data-testid="character-board">
      {hints && <TurnHints pf={pf} attack={attack} perception={perception.value} onRoll={roll} onGrowth={() => go(`#/c/${character.id}/growth`)} />}
      <header className="board-head">
        <label className="board-portrait" title="Портрет">
          {(character.photo || portraitSrc(character.ancestryId, character.classId)) ? (
            <img src={character.photo || portraitSrc(character.ancestryId, character.classId) || ""} alt="" />
          ) : (
            <span aria-hidden>⚔</span>
          )}
          <input
            type="file"
            accept="image/*"
            data-testid="sheet-photo"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              setPhotoFile(file);
            }}
          />
        </label>
        {photoFile && (
          <CropDialog
            file={photoFile}
            onCancel={() => setPhotoFile(null)}
            onSave={(photo, photoOriginal) => { setNumber({ photo, photoOriginal }); setPhotoFile(null); }}
          />
        )}
        <label className="board-name character-name">
          <span>Имя</span>
          <input data-testid="sheet-name" value={character.name} onChange={(event) => setNumber({ name: event.target.value })} />
        </label>
        <label className="board-name player-name">
          <span>Игрок</span>
          <input data-testid="sheet-player" value={character.player ?? ""} placeholder="имя за столом" onChange={(event) => setNumber({ player: event.target.value })} />
        </label>
        <div className="board-level">
          <b>{character.level}</b>
          <span>уровень</span>
        </div>
        <button type="button" className="num" data-testid="num-xp" onClick={() => tell("Опыт", pf ? `До следующего уровня ${xpToNext(character)} опыта. Сейчас ${character.xp} из 1000.` : `Опыт ${character.xp}. Следующий уровень по таблице книги.`)}>
          <b>{character.xp}</b>
          <span>опыт</span>
        </button>
        <div className="hexes" aria-label={pf ? "Очки героизма" : "Вдохновение"}>
          {(pf ? [0, 1, 2] : [0]).map((index) => (
            <button
              key={index}
              type="button"
              className={`hex ${character.hero > index ? "on" : ""}`}
              aria-pressed={character.hero > index}
              data-testid={`hero-hex-${index}`}
              onClick={() => setNumber({ hero: character.hero === index + 1 ? index : index + 1 })}
            >
              {pf ? "◆" : "★"}
            </button>
          ))}
        </div>
      </header>
      <div className="board-rise">
        <button type="button" className="btn primary" data-testid="open-level-up" disabled={character.level >= 20} onClick={() => go(`#/c/${character.id}/level-up`)}>
          Повысить уровень
        </button>
        {character.levelUndo && (
          <button type="button" className="text-btn" data-testid="undo-level-up" onClick={() => commit(undoLevelUp(character))}>
            Отменить последнее повышение
          </button>
        )}
      </div>
      <RollStrip rolls={character.rolls} />
      <div className="board-carry">
        <HeroCarry character={character} />
        <button type="button" className="btn print-open" data-testid="print-hero" onClick={printHeroSheet}>
          Распечатать / PDF
        </button>
      </div>

      <div className="board-meta">
        <Field label={pf ? "Народ" : "Вид"} value={character.ancestryName} onOpen={() => tell(character.ancestryName, character.ancestryInfo || "Народ листа.")} />
        <Field label={pf ? "Наследие и размер" : "Происхождение"} value={pf ? `${heritageLine} · ${character.size || "размер не задан"}` : character.backgroundName} onOpen={() => tell(pf ? "Наследие" : "Происхождение", pf ? `${heritageLine}. Размер: ${character.size}.` : character.backgroundInfo)} />
        <Field label={pf ? "Происхождение" : "Класс"} value={pf ? character.backgroundName : `${character.className}${character.subclassName ? ` · ${character.subclassName}` : ""}`} onOpen={() => tell(pf ? character.backgroundName : character.className, pf ? character.backgroundInfo : `${character.classInfo}\n${character.subclassName}`)} />
        <Field label={pf ? "Класс" : "Подкласс"} value={pf ? character.className : character.subclassName || "—"} onOpen={() => tell(character.className, character.classInfo)} />
      </div>

      <div className="board-abil">
        {ABILITIES.map((ability) => {
          const row = derived?.abilities[ability] ?? dnd?.abilities[ability];
          const score = row?.score ?? character.abilities[ability];
          const value = row?.mod ?? mod(score);
          return (
            <div key={ability} className="abil">
              <button type="button" className="quiet-label" onClick={() => tell(ABILITY_NAME[ability], row && "formula" in row ? row.formula : `${ABILITY_NAME[ability]} ${score}, модификатор ${fmt(value)}.`)}>
                {ABILITY_SHORT[ability]}
              </button>
              <button type="button" className="num" data-testid={`num-${ability}`} aria-label={checkName(ABILITY_NAME[ability])} onClick={() => roll(checkName(ABILITY_NAME[ability]), value)}>
                {fmt(value)}
              </button>
              <small>{score}</small>
            </div>
          );
        })}
      </div>

      <div className="board-defense">
        <div className="ac-box">
          <button type="button" className="num big-num" data-testid="num-ac" onClick={() => tell("Класс брони", ac.text)}>
            {ac.value}
          </button>
          <div>
            <b>КБ</b>
            <Pips rank={derived?.armorRank ?? (character.armorTraining.length ? "trained" : "untrained")} letters={pf} />
            <small>{derived?.armorName ?? wornArmor?.name ?? "без доспеха"}</small>
          </div>
          <button type="button" className={`shield ${character.shieldRaised ? "on" : ""}`} data-testid="shield-toggle" onClick={() => setNumber({ shieldRaised: !character.shieldRaised })}>
            Щит {shield ? fmt(shield.shield?.acBonus ?? 2) : "—"}
            {character.shieldRaised ? " поднят" : ""}
          </button>
        </div>
        {pf ? (
          (["fort", "ref", "will"] as const).map((key) => {
            const save = derived?.saves[key];
            const name = key === "fort" ? "Стойкость" : key === "ref" ? "Рефлексы" : "Воля";
            const ability = key === "fort" ? "con" : key === "ref" ? "dex" : "wis";
            const value = save?.value ?? saveMod(character, key, ability);
            return (
              <div key={key} className="save-row">
                <button type="button" className="quiet-label" onClick={() => tell(name, save ? [save.formula, ...save.aside].join("\n") : "Испытание.")}>{name}</button>
                <button type="button" className="num" data-testid={`num-${key}`} aria-label={saveName(name)} onClick={() => roll(saveName(name), value)}>{fmt(value)}</button>
                <Pips rank={save?.rank ?? character.saves[key] ?? "untrained"} letters />
              </div>
            );
          })
        ) : (
          <div className="save-row dnd-saves">
            {ABILITIES.map((ability) => {
              const save = dnd?.saves[ability];
              const value = save?.value ?? saveMod(character, ability, ability);
              return (
                <button key={ability} type="button" className="num" data-testid={`num-save-${ability}`} title={save?.formula ?? "Спасбросок."} aria-label={saveName(ABILITY_NAME[ability])} onClick={() => roll(saveName(ABILITY_NAME[ability]), value)}>
                  {ABILITY_SHORT[ability]} {fmt(value)}{save?.proficient ? " ●" : ""}
                </button>
              );
            })}
          </div>
        )}
        <div className="hp-box" style={{ "--hp": String(maxHp > 0 ? Math.max(0, Math.min(1, character.hpCurrent / maxHp)) : 0) } as CSSProperties}>
          <button type="button" className="num" data-testid="num-hp" onClick={() => tell("Хиты", derived?.hp.formula ?? dnd?.hp.formula ?? `Максимум ${maxHp}.`)}>
            макс {maxHp}
          </button>
          <label>
            Сейчас
            <input data-testid="hp-current" inputMode="numeric" value={character.hpCurrent} onChange={(event) => setNumber({ hpCurrent: Number(event.target.value) || 0 })} />
          </label>
          <label>
            Врем.
            <input data-testid="hp-temp" inputMode="numeric" value={character.hpTemp} onChange={(event) => setNumber({ hpTemp: Number(event.target.value) || 0 })} />
          </label>
          {pf ? (
            <>
              <span className="track" aria-label="Умирание">
                {[1, 2, 3, 4].map((step) => (
                  <button key={step} type="button" className={dying >= step ? "on" : ""} data-testid={`dying-${step}`} onClick={() => setTrack("dying", dying === step ? step - 1 : step)} />
                ))}
                <small>умирание</small>
              </span>
              <button type="button" className="num" data-testid="num-wounded" onClick={() => setTrack("wounded", (wounded + 1) % 4)}>
                раны {wounded}
              </button>
            </>
          ) : (
            <span className="track" aria-label="Спасброски от смерти">
              {[1, 2, 3].map((step) => (
                <button key={`s${step}`} type="button" className={(character.death?.success ?? 0) >= step ? "on" : ""} onClick={() => setNumber({ death: { success: (character.death?.success ?? 0) === step ? step - 1 : step, fail: character.death?.fail ?? 0, stable: character.death?.stable ?? false } })} />
              ))}
              {[1, 2, 3].map((step) => (
                <button key={`f${step}`} type="button" className={`fail ${(character.death?.fail ?? 0) >= step ? "on" : ""}`} onClick={() => setNumber({ death: { fail: (character.death?.fail ?? 0) === step ? step - 1 : step, success: character.death?.success ?? 0, stable: character.death?.stable ?? false } })} />
              ))}
              <small>смерть</small>
            </span>
          )}
        </div>
        <div className="sense-row">
          <button type="button" className="num" data-testid="num-perception" aria-label={pf ? "Восприятие" : "Инициатива"} onClick={() => roll(pf ? "Восприятие" : "Инициатива", perception.value)}>{fmt(perception.value)}</button>
          <button type="button" className="quiet-label" onClick={() => tell(pf ? "Восприятие" : "Инициатива", perception.text)}>{pf ? "Восприятие" : "Инициатива"}</button>
          {pf && <Pips rank={perception.rank} letters />}
          <small>{character.senses || (pf ? "чувства не записаны" : "пассивная внимательность рядом")}</small>
          <button type="button" className="num" data-testid="num-speed" onClick={() => tell("Скорость", speed.text)}>{speed.value}</button>
          <span>футов</span>
        </div>
        {pf && (
          <div className="save-row">
            <button type="button" className="quiet-label" onClick={() => tell("Инициатива", initiativeText)}>Инициатива</button>
            <button type="button" className="num" data-testid="num-initiative" aria-label="Инициатива" onClick={() => roll("Инициатива", initiativeValue)}>{fmt(initiativeValue)}</button>
            <span />
          </div>
        )}
        <label className="line-field">
          <span>Сопротивления</span>
          <input value={character.resistances ?? ""} placeholder="нет в полях" onChange={(event) => setNumber({ resistances: event.target.value })} />
        </label>
        <button type="button" className="line-btn" data-testid="conditions-line" onClick={() => tell("Состояния", conditionText || "Сейчас состояний нет. Умирание и раны ставятся кружками выше.")}>
          {conditionText || "Состояний нет"}
        </button>
      </div>

      <div className="board-skills">
        <div className="skill-head">
          <b>Навыки</b>
          <button type="button" className="text-btn" data-testid="open-skill-picks" onClick={() => go(`#/c/${character.id}/skill-picks`)}>Какие брать</button>
        </div>
        <div className="skill-grid">
          {skills.map((skill) => (
            <div key={skill.id} className="skill-line" data-testid={`skill-${skill.id}`}>
              <button type="button" className="skill-roll" aria-label={`Проверка: ${skill.name}`} onClick={() => roll(`Проверка: ${skill.name}`, skill.value)}>{skill.name}</button>
              <button type="button" className="skill-ability" aria-label={`Как считается: ${skill.name}`} onClick={() => tell(skill.name, skill.formula)}>{ABILITY_SHORT[skill.ability]}</button>
              <button type="button" className="num" data-testid={`num-skill-${skill.id}`} aria-label={`Проверка: ${skill.name}`} onClick={() => roll(`Проверка: ${skill.name}`, skill.value)}>{fmt(skill.value)}</button>
              <Pips rank={skill.rank} letters={pf} />
            </div>
          ))}
        </div>
        <label className="line-field">
          <span>Языки</span>
          <input data-testid="sheet-languages" value={character.languages} onChange={(event) => setNumber({ languages: event.target.value })} />
        </label>
      </div>

      <div className="board-strikes">
        <StrikeList title="Ближние удары" rows={melee} onTell={tell} onAttack={(name, modifier) => roll(name, modifier, "attack")} onDamage={rollHarm} />
        <StrikeList title="Дальние удары" rows={ranged} onTell={tell} onAttack={(name, modifier) => roll(name, modifier, "attack")} onDamage={rollHarm} />
        {derived?.classDc && (
          <div className="save-row">
            <span>Классовая СЛ</span>
            <button type="button" className="num" data-testid="num-class-dc" onClick={() => tell("Классовая СЛ", derived.classDc?.formula ?? "")}>{derived.classDc.value}</button>
            <Pips rank={derived.classDc.rank} letters />
          </div>
        )}
        {spellAttack != null && (
          <div className="save-row">
            <span>Атака заклинанием</span>
            <button type="button" className="num" data-testid="num-spell-attack" aria-label="Атака заклинанием" onClick={() => roll("Атака заклинанием", spellAttack, "attack")}>{fmt(spellAttack)}</button>
            {derived?.spell ? <Pips rank={derived.spell.rank} letters /> : <span />}
          </div>
        )}
        {dnd && character.spellcasting && (
          <div className="save-row">
            <span>СЛ заклинаний</span>
            <button type="button" className="num" data-testid="num-spell-dc" onClick={() => tell("СЛ заклинаний", `8 + бонус мастерства ${dnd.pb} + ${ABILITY_NAME[character.spellcasting?.ability ?? "wis"]} ${fmt(dnd.abilities[character.spellcasting?.ability ?? "wis"].mod)}.`)}>
              {8 + dnd.pb + dnd.abilities[character.spellcasting.ability].mod}
            </button>
          </div>
        )}
        {derived && (
          <p className="tiny-ranks">
            Оружие: простое — {rankLong(derived.weaponRanks.simple)}, воинское — {rankLong(derived.weaponRanks.martial)}, без оружия — {rankLong(derived.weaponRanks.unarmed)}, продвинутое — {rankLong(derived.weaponRanks.advanced)}
          </p>
        )}
      </div>

      <footer className="board-foot">
        <p>
          {pf
            ? "Необучен — только модификатор. Обучен — уровень +2. Эксперт +4. Мастер +6. Легенда +8."
            : `Бонус мастерства ${dnd?.pb ?? ""}. Кружок — владение, два кружка — экспертиза.`}
          {" "}Число бросает кость. Название показывает, из чего оно сложилось.
        </p>
        <p className="actions-legend" aria-label="Цена действий">
          <span>◆ 1</span>
          <span>◆◆ 2</span>
          <span>◆◆◆ 3</span>
          <span>↺ реакция</span>
          <span>◇ свободное</span>
        </p>
      </footer>
    </section>
  );
}

export function FeatsPage({ character }: { character: Character }) {
  const [showArchetypes, setShowArchetypes] = useState(false);
  const derived = sheetDerived(character);
  const visible = character.progress?.choices.filter(row => row.level <= character.level && (row.source.endsWith("-feat") || row.source === "free-archetype")) ?? [];
  const catalogue = derived ? rulesCatalog().filter(row => row.edition === "pf-remaster") : [];
  const rows = new Map<string, { name: string; info: string; level?: number; archetype?: boolean }>();
  for (const item of character.features) rows.set(item.name, { name: item.name, info: item.info });
  for (const item of character.feats) rows.set(item.id, { name: item.name, info: item.info, archetype: item.id.endsWith("-dedication") });
  for (const item of derived?.feats ?? []) {
    const data = catalogue.find(row => row.localId === item.id);
    const choice = visible.find(row => row.pick === item.id);
    rows.set(item.id, { name: choice ? choiceCaption(choice) : item.name, info: rows.get(item.id)?.info || data?.text || "", level: choice?.level, archetype: choice?.source === "free-archetype" || item.id.endsWith("-dedication") || data?.category === "archetype" });
  }
  for (const choice of visible) {
    if (rows.has(choice.pick)) continue;
    const data = catalogue.find(row => row.localId === choice.pick);
    rows.set(choice.pick, { name: choiceCaption(choice), info: data?.text ?? "", level: choice.level, archetype: choice.source === "free-archetype" || choice.pick.endsWith("-dedication") || data?.category === "archetype" });
  }
  const entries = [...rows.entries()].sort(([, a], [, b]) => (a.level ?? 0) - (b.level ?? 0));
  const archetypes = entries.filter(([, row]) => row.archetype);
  const rowsShown = showArchetypes ? archetypes : entries.filter(([, row]) => !row.archetype);
  return (
    <div className="stack" data-testid="feats-page">
      {(character.system === "pf2e" || archetypes.length > 0) && <div className="seg" aria-label="Группа черт">
        <button type="button" className={`pill ${!showArchetypes ? "on" : ""}`} aria-pressed={!showArchetypes} onClick={() => setShowArchetypes(false)}>Черты и умения</button>
        <button type="button" className={`pill ${showArchetypes ? "on" : ""}`} aria-pressed={showArchetypes} onClick={() => setShowArchetypes(true)}>Архетипы · {archetypes.length}</button>
      </div>}
      <section className="sheet-feat-group">
        {rowsShown.length === 0 && <p>Пока не выбраны.</p>}
        {rowsShown.map(([id, row]) => <details key={id} className="sheet-feat-entry">
          <summary><b>{row.name}</b>{row.level !== undefined && <small>{row.level} ур.</small>}</summary>
          <p>{row.info || "Описание этой черты пока не добавлено в справочник."}</p>
        </details>)}
      </section>
    </div>
  );
}

function Field({ label, value, onOpen }: { label: string; value: string; onOpen: () => void }) {
  return (
    <button type="button" className="meta-field" onClick={onOpen}>
      <span>{label}</span>
      <b>{value || "—"}</b>
    </button>
  );
}

function Pips({ rank, letters }: { rank: string; letters: boolean }) {
  if (!letters) {
    const filled = rank === "expertise" ? 2 : rank === "proficient" || rank === "trained" ? 1 : 0;
    return (
      <span className="pips" aria-label={rank}>
        {[0, 1].map((index) => <i key={index} className={index < filled ? "on" : ""} />)}
      </span>
    );
  }
  const at = PF_RANKS.indexOf(rank as (typeof PF_RANKS)[number]);
  return (
    <span className="pips" aria-label={rankShort(rank)}>
      {PIP_LETTER.map((letter, index) => <i key={letter} className={index < at ? "on" : ""}>{letter}</i>)}
    </span>
  );
}

function StrikeList({
  title,
  rows,
  onTell,
  onAttack,
  onDamage,
}: {
  title: string;
  rows: StrikeRow[];
  onTell: (title: string, text: string) => void;
  onAttack: (name: string, modifier: number) => void;
  onDamage: (name: string, formula: string) => void;
}) {
  return (
    <div className="strike-block">
      <b>{title}</b>
      {rows.length === 0 && <p className="tiny">Нет оружия в сумке.</p>}
      {rows.map((row) => {
        const harm = row.damage.replace(/(\d)d(?=\d)/g, "$1к");
        const canHarm = parseDamageFormula(row.damage) != null;
        return (
          <div key={row.uid || row.name} className="strike" data-testid={`strike-${row.uid || row.name}`}>
            <button type="button" className="strike-name" onClick={() => onTell(row.name, `${row.formula}\nУрон ${harm}${row.traits ? `\nСвойства: ${row.traits}` : ""}`)}>{row.name}</button>
            <button type="button" className="num" data-testid={`roll-attack-${row.uid || row.name}`} aria-label={attackName(row.name)} onClick={() => onAttack(row.name, row.attack)}>{fmt(row.attack)}</button>
            {canHarm ? (
              <button type="button" className="strike-damage" data-testid={`roll-damage-${row.uid || row.name}`} aria-label={damageName(row.name)} onClick={() => onDamage(row.name, row.damage)}>{harm}</button>
            ) : (
              <small className="strike-damage">{harm}</small>
            )}
            <small className="strike-traits">{row.traits}</small>
          </div>
        );
      })}
    </div>
  );
}

interface StrikeRow {
  uid: string;
  name: string;
  attack: number;
  damage: string;
  traits: string;
  ranged: boolean;
  formula: string;
}

function strikeLines(character: Character, derived: ReturnType<typeof sheetDerived>, dnd: ReturnType<typeof sheetDnd>): StrikeRow[] {
  if (derived) {
    return derived.attacks.map((row) => ({
      uid: row.uid,
      name: row.name,
      attack: row.attack.value,
      damage: row.damage,
      traits: row.traits,
      ranged: row.ranged,
      formula: [row.attack.formula, ...row.attack.aside].join("\n"),
    }));
  }
  if (dnd) {
    return dnd.attacks.map((row) => ({
      uid: row.uid,
      name: row.name,
      attack: row.attack.value,
      damage: row.damage,
      traits: row.traits,
      ranged: row.ranged,
      formula: [row.attack.formula, ...row.attack.aside].join("\n"),
    }));
  }
  return character.items.filter((item) => item.kind === "weapon").map((item) => ({
    uid: item.uid,
    name: item.name,
    attack: 0,
    damage: item.weapon?.damage ?? "",
    traits: item.weapon?.traits ?? "",
    ranged: Boolean(item.weapon?.ranged),
    formula: item.notes ?? item.name,
  }));
}

function skillLines(character: Character, derived: ReturnType<typeof sheetDerived>, dnd: ReturnType<typeof sheetDnd>) {
  if (derived) {
    const known = new Set(PF_SKILLS.map((skill) => skill.id));
    const extra = Object.keys(derived.skills).filter((id) => !known.has(id)).slice(0, 2);
    return [...PF_SKILLS.map((skill) => skill.id), ...extra].map((id) => {
      const row = derived.skills[id];
      const named = PF_SKILLS.find((skill) => skill.id === id)?.name;
      const head = (row?.formula ?? id).split(" = ")[0] ?? id;
      const name = named ?? head.replace(/\s[+\u2212-]?\d+$/, "");
      const formula = [row?.formula, ...(row?.aside ?? [])].filter(Boolean).join("\n") || name;
      return { id, name, ability: row?.ability ?? "int", value: row?.value ?? 0, rank: row?.rank ?? "untrained", formula };
    });
  }
  if (dnd) {
    return DND_SKILLS.map((skill) => {
      const row = dnd.skills[skill.id];
      const formula = row ? [row.formula, ...row.aside].filter(Boolean).join("\n") : skill.name;
      return { id: skill.id, name: skill.name, ability: skill.ability, value: row?.value ?? 0, rank: row?.rank ?? "untrained", formula };
    });
  }
  return skillRows(character).map((skill) => ({ id: skill.id, name: skill.name, ability: skill.ability, value: skill.mod, rank: skill.rank, formula: skill.info }));
}

function conditionSummary(character: Character): string {
  const names = new Map(conditionList(character.system).map((item) => [item.id, item.name]));
  const parts = Object.entries(character.conditionValues).filter(([, value]) => value > 0).map(([id, value]) => `${names.get(id) ?? id} ${value}`);
  const flags = character.conditions.filter((id) => (character.conditionValues[id] ?? 0) <= 0).map((id) => names.get(id) ?? id);
  return [...parts, ...flags].join(", ");
}

function rankLong(rank: string): string {
  if (rank === "trained") return "обученное";
  if (rank === "expert") return "экспертное";
  if (rank === "master") return "мастерское";
  if (rank === "legendary") return "легендарное";
  return "необученное";
}

function rankShort(rank: string): string {
  if (rank === "trained") return "обучен";
  if (rank === "expert") return "эксперт";
  if (rank === "master") return "мастер";
  if (rank === "legendary") return "легенда";
  if (rank === "proficient") return "владеет";
  if (rank === "expertise") return "экспертиза";
  return "необучен";
}
