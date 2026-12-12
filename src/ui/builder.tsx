import { useEffect, useMemo, useState } from "react";
import { VERSATILE } from "../data/versatile";
import { CALLINGS, COMPANIONS, englishName } from "../data/roster";
import { FEAT_BY_ID, featChoices, featInfo } from "../data/pf-index";
import { rulesCatalog } from "../data/catalog";
import { ruSort } from "../sort";
import { PickList } from "./feat-picker";
import { EDITION_NAME, PACKS, editionsFor, filledEdition, resolveEdition, type RulesEdition } from "../data/editions";
import { ART, artSrc, portraitSrc } from "./art";
import { BACKGROUNDS as BG5, BACKGROUNDS_2014 as BG2014, CLASSES as CL5, GENERAL_FEATS, MASTERY, SKILLS as SK5, SPECIES, SPELLS as SP5, STANDARD_ARRAY, WARLOCK_INVOCATIONS } from "../data/dnd5e";
import { CLASSES_2014, DRAGON_ANCESTORS, FAVORED_ENEMIES, FAVORED_TERRAINS, FIGHTING_STYLES_2014, SPECIES_2014, SUBCLASS_LEVEL_2014, species2014, spells2014 } from "../data/dnd2014";
import { ANCESTRIES, BACKGROUNDS as BG2, CLASSES as CL2, SKILLS as SK2, TRADITION_NAME } from "../data/pf2e";
import {
  blankScoresFor,
  catalog,
  notedGear,
  classKey,
  createCharacter,
  creationClassSkills,
  creationMasteryOptions,
  creationSpellSelection,
  creationSpellTradition,
  creationSpellBlock,
  dndGrantedSpellIds,
  reviewSummary,
  creationMeters,
  fixedSkills,
  gearPreview,
  originAbilities,
  scoresOf,
  skillFeatAtCreation,
  skillNeed,
  spellBudget,
  toggleCreationSpell,
  tomeSpellOptions,
  STEP_HINT,
  STEP_TITLE,
  stepLocked,
  stepsFor,
  STYLE_FEATS,
  SKILL_FEATS,
  ORIGIN_FEATS,
  validateStep,
} from "../create";
import { CropDialog } from "./lightbox";
import { PF_STANDARD, POINT_BUY_BUDGET, pointBuySpent, roll4d6 } from "../rules";
import { loadDraft, saveDraft } from "../storage";
import {
  ABILITIES,
  ABILITY_INFO,
  ABILITY_NAME,
  ABILITY_SHORT,
  type Ability,
  blankDraft,
  type Character,
  type Draft,
} from "../types";
import { GENERAL_FEAT_IDS, skillFeatBlock } from "../pf2e/eligibility";
import { Choice, QuietFold, go, Info, money } from "./common";
import { Advise, classChips, FillButton, orderedIds, reasonFor, StepExplain } from "./beginner";
import { adviceReason, levelAdvice } from "../data/build-advice";
import { developmentAdvice } from "../data/development";
import { DevelopmentPlanner } from "./development";
import { ancestryAdvice, backgroundAdvice, featAdvice, fillStep, peopleSplit, recommendedBoosts, spellAdvice } from "../beginner";
import { planForDraft, SkillPicks } from "./skill-guide";
import { skillTitle } from "../skills/picks";

const ORDER5 = {
  cleric: [
    {
      id: "protector",
      name: "Защитник",
      short: "Жрец в тяжёлом доспехе и с воинским оружием, число заклинаний то же.",
      info: "Божественный порядок защитника. Вы владеете воинским оружием и тяжёлыми доспехами. Число заговоров и подготовленных заклинаний остаётся таким же, как у обычного жреца: порядок не отнимает магию ради брони. На старте это выбор вместо чудотворца, не вместо домена.",
    },
    {
      id: "thaumaturge",
      name: "Чудотворец",
      short: "Ещё один заговор жреца и бонус Мудрости к проверкам Магии и Религии.",
      info: "Дополнительный заговор из списка жреца. К проверкам Магии и Религии добавляется модификатор Мудрости, минимум +1. Владение навыком не выдаётся. Ситуативный бонус пока отмечается в описании, а не в числах листа.",
    },
  ],
  druid: [
    {
      id: "magician",
      name: "Маг",
      short: "Лишний заговор друида. Доспех остаётся лёгким.",
      info: "Первозданный порядок мага. Вы знаете ещё один заговор из списка друида. Владение доспехами остаётся лёгким, средние и тяжёлые этот порядок не открывает. Оружие тоже не расширяется до всего воинского списка.",
    },
    {
      id: "warden",
      name: "Страж",
      short: "Воинское оружие и средние доспехи вместо лишнего заговора.",
      info: "Первозданный порядок стража. Вы владеете воинским оружием и средними доспехами. Лишнего заговора, как у мага, нет. Тяжёлые доспехи порядок не даёт. Металл в ремастере тут ни при чём: это порядок правил 2024 года.",
    },
  ],
};

export function Builder({ onDone }: { onDone: (character: Character) => void }) {
  const [draft, setDraft] = useState<Draft>(() => loadDraft() ?? blankDraft());
  const [stepIndex, setStepIndex] = useState(0);
  const [finishError, setFinishError] = useState("");
  const steps = stepsFor(draft);
  const index = Math.min(stepIndex, steps.length - 1);
  const step = steps[index];
  const error = validateStep(draft, step);

  useEffect(() => {
    saveDraft(draft);
  }, [draft]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  function update(partial: Partial<Draft>) {
    setDraft((prev) => ({ ...prev, ...partial }));
  }

  function setChoice(key: string, value: string) {
    setDraft((prev) => ({ ...prev, choices: { ...prev.choices, [key]: value } }));
  }

  function toggleMulti(key: string, id: string, max: number) {
    setDraft((prev) => {
      const current = prev.multi[key] ?? [];
      const next = current.includes(id) ? current.filter((item) => item !== id) : current.length >= max ? current : [...current, id];
      return { ...prev, multi: { ...prev.multi, [key]: next } };
    });
  }

  function chooseSystem(system: "dnd5e" | "pf2e") {
    if (draft.system === system) return;
    const next = blankDraft();
    next.system = system;
    next.edition = system === "dnd5e" ? "dnd-2024" : "pf-remaster";
    next.name = draft.name;
    setDraft(next);
    setStepIndex(0);
  }

  function chooseEdition(edition: RulesEdition) {
    if (!draft.system || resolveEdition(draft.system, draft.edition) === edition) return;
    const next = blankDraft();
    next.system = draft.system;
    next.edition = edition;
    next.name = draft.name;
    setDraft(next);
  }

  function goNext() {
    if (error) return;
    if (index >= steps.length - 1) return;
    setStepIndex(index + 1);
  }

  function finish() {
    const made = createCharacter(draft);
    if (!made.ok) {
      setFinishError(made.error);
      return;
    }
    made.character.readiness = "built";
    saveDraft(null);
    onDone(made.character);
  }

  function keepDraft() {
    const made = createCharacter(draft);
    if (!made.ok) {
      setFinishError("Черновик шагов остаётся в браузере. Лист появится, когда обязательные выборы закрыты. Это не проверенный лист.");
      return;
    }
    made.character.readiness = "draft";
    saveDraft(null);
    onDone(made.character);
  }

  return (
    <div className="app builder-app">
      <header className="topbar">
        <button type="button" className="icon-btn" aria-label="На главную" onClick={() => go("#/")}>
          ←
        </button>
        <div className="grow">
          <h1>{STEP_TITLE[step]}</h1>
        </div>
        <p className="tiny step-subtitle">Шаг {index + 1} из {steps.length}. {STEP_HINT[step]}</p>
      </header>
      <div className="progress" data-testid="step-progress" style={{ margin: "0 16px" }}>
        <i style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
      </div>
      <nav className="step-rail" data-testid="step-rail" aria-label="Шаги создания">
        {steps.map((id, itemIndex) => {
          const locked = stepLocked(draft, steps, itemIndex);
          const done = !locked && itemIndex < index && !validateStep(draft, id);
          const state = itemIndex === index ? "current" : locked ? "locked" : done ? "done" : "open";
          return (
            <button
              key={id}
              type="button"
              className="step-pill"
              data-testid={`step-${id}`}
              data-state={state}
              disabled={locked}
              onClick={() => setStepIndex(itemIndex)}
            >
              {itemIndex + 1}. {STEP_TITLE[id]}
            </button>
          );
        })}
      </nav>
      <main className="screen pad-dock stack">
        <StepExplain step={step} />
        {(step === "abilities" || step === "feats" || step === "spells" || step === "gear") && (
          <FillButton draft={draft} step={step} onFill={update} />
        )}
        {step === "system" && (
          <SystemStep
            system={draft.system}
            edition={draft.system ? resolveEdition(draft.system, draft.edition) : ""}
            onPick={chooseSystem}
            onEdition={chooseEdition}
          />
        )}
        {step === "name" && (
          <label className="field">
            <span>Как зовут героя</span>
            <input data-testid="character-name" value={draft.name} autoComplete="off" onChange={(event) => update({ name: event.target.value })} />
          </label>
        )}
        {step === "ancestry" && <section className="card stack" data-testid="step-card"><AncestryStep draft={draft} update={update} /></section>}
        {step === "heritage" && <section className="card stack" data-testid="step-card"><HeritageStep draft={draft} update={update} setChoice={setChoice} toggleMulti={toggleMulti} /></section>}
        {step === "background" && <BackgroundStep draft={draft} update={update} setChoice={setChoice} />}
        {step === "class" && <ClassStep draft={draft} update={update} setChoice={setChoice} />}
        {step === "abilities" && <AbilityStep draft={draft} update={update} setChoice={setChoice} toggleMulti={toggleMulti} />}
        {step === "skills" && <SkillStep draft={draft} update={update} toggleMulti={toggleMulti} />}
        {step === "feats" && <FeatStep draft={draft} update={update} setChoice={setChoice} toggleMulti={toggleMulti} />}
        {step === "gear" && <GearStep draft={draft} update={update} />}
        {step === "spells" && <SpellStep draft={draft} update={update} />}
        {(step === "abilities" || step === "skills" || step === "feats" || step === "spells") && <Meters draft={draft} />}
        {step === "review" && <ReviewStep draft={draft} update={update} error={finishError} />}
        {error && step !== "review" && (
          <p className="warn" data-testid="step-error">
            {error}
          </p>
        )}
      </main>
      <div className="dock">
        <button type="button" className="btn" data-testid="back" onClick={() => (index === 0 ? go("#/") : setStepIndex(index - 1))}>
          Назад
        </button>
        {step === "review" ? (
          <>
            <button type="button" className="btn" data-testid="save-draft" onClick={keepDraft}>
              Черновик
            </button>
            <button type="button" className="btn primary" data-testid="finish" disabled={Boolean(error)} onClick={finish}>
              Создать лист
            </button>
          </>
        ) : (
          <button type="button" className="btn primary" data-testid="next" disabled={Boolean(error)} onClick={goNext}>
            Дальше
          </button>
        )}
      </div>
    </div>
  );
}

function SystemStep({
  system,
  edition,
  onPick,
  onEdition,
}: {
  system: Draft["system"];
  edition: RulesEdition | "";
  onPick: (system: "dnd5e" | "pf2e") => void;
  onEdition: (edition: RulesEdition) => void;
}) {
  return (
    <>
      <figure className="figure-card">
        <img src={artSrc(ART.castle)} alt="Ночной замок, свой рисунок" />
      </figure>
      <p className="lead">Дальше шаги идут по порядку. Закрытый шаг не открыть, пока предыдущий не закончен.</p>
      <QuietFold title="Как читать лист">
        <p>Характеристика — Сила, Ловкость, Телосложение, Интеллект, Мудрость или Харизма. Навык — подготовка в одном деле. Черта — отдельное правило. Владение — бонус за обучение. Если на листе уже +7, к кости к20 прибавьте только 7. к20 — двадцатигранная кость, 2к6 — две шестигранные. СЛ — сложность, КБ — защита, ПЗ — здоровье. КБ и СЛ сами не бросают.</p>
      </QuietFold>
      <Choice
        id="dnd5e"
        testId="system-dnd5e"
        name="Подземелья и драконы (D&D)"
        hint="открытый справочник, две редакции отдельно"
        info="Кость к20, модификатор характеристики, бонус мастерства и преимущество или помеха. Справочник 5.2, правила 2024 года, и справочник 5.1, правила 2014 года, лежат отдельно. Конструктор считает лист по выбранной редакции и не смешивает классы, черты происхождения и мастерство оружия."
        on={system === "dnd5e"}
        onPick={() => onPick("dnd5e")}
      />
      <Choice
        id="pf2e"
        testId="system-pf2e"
        name="Pathfinder (PF)"
        hint="ремастер и отдельно правила до него"
        info={`Три действия в ход, четыре ступени успеха и владение от необученного до легенды. В конструкторе ${ANCESTRIES.length} народов и ${CL2.length} классов ремастера. Правила до ремастера — другой пакет и другая лицензия, их сюда не подмешивают. Предания мира — на своём экране, не в правилах.`}
        on={system === "pf2e"}
        onPick={() => onPick("pf2e")}
      />
      {system && (
        <>
          <p className="kicker">Редакция</p>
          <div className="seg" role="group" aria-label="Редакция">
            {editionsFor(system).map((id) => (
              <button key={id} type="button" className={`pill ${edition === id ? "on" : ""}`} aria-pressed={edition === id} data-testid={`edition-${id}`} onClick={() => onEdition(id)}>
                {EDITION_NAME[id]}
              </button>
            ))}
          </div>
          {edition === "pf-legacy" && <p className="tiny">Отдельного списка до ремастера в расчёте нет. На шаге народа человека и остальные открытые народы выбрать можно.</p>}
          {edition === "dnd-2014" && <p className="tiny">Правила 2014 года: прибавки даёт народ, происхождение даёт навыки, а не черту. Мастерства оружия нет.</p>}
          {edition && <BookLine edition={edition} />}
        </>
      )}
    </>
  );
}

function BookLine({ edition }: { edition: RulesEdition }) {
  const books = PACKS.filter((pack) => pack.edition === edition);
  const titles: Record<string, string> = { feybound: "Дополнение о феях", "pf-orc-more": "Другие открытые книги" };
  return (
    <p className="tiny" data-testid="book-count">
      Книг этой редакции: {books.length}. {books.map((pack) => titles[pack.id] ?? pack.title).join(" · ") || "Список пуст."}
    </p>
  );
}

function Meters({ draft }: { draft: Draft }) {
  const rows = creationMeters(draft);
  if (!rows.length) return null;
  return (
    <p className="tiny" data-testid="choice-meters">
      {rows.map((row, index) => (
        <span key={row.id} data-testid={`meter-${row.id}`}>
          {index > 0 ? " · " : ""}{row.label}: {row.have} из {row.need}
        </span>
      ))}
    </p>
  );
}

function AncestrySearch({ query, onQuery }: { query: string; onQuery: (value: string) => void }) {
  return (
    <label className="field">
      <span>Найти народ</span>
      <input className="search" type="search" data-testid="ancestry-search" placeholder="человек" value={query} onChange={(event) => onQuery(event.target.value)} />
    </label>
  );
}

function UnfilledNote({ edition, ancestry = false }: { edition: RulesEdition; ancestry?: boolean }) {
  const text = ancestry
    ? edition === "dnd-2014"
      ? "Отдельной книги 2014 года в расчёте нет. Человек и остальные народы открытого справочника — в списке ниже."
      : "Отдельной книги до ремастера в расчёте нет. Человек и остальные открытые народы — в списке ниже."
    : edition === "dnd-2014"
      ? "Правила 2014 года лежат в справочнике отдельно. Конструктор их в расчёт не подставляет, чтобы не смешать с правилами 2024 года. Здесь можно завести свою запись."
      : "Правила до ремастера лежат в справочнике отдельным пакетом. Конструктор этот список в расчёт не подставляет, чтобы не смешать с ремастером. Здесь можно завести свою запись.";
  return (
    <p className="lead" data-testid="edition-empty">
      {text}
    </p>
  );
}

function ancestryFacts(item: { speed: number; senses: string; hp?: number }) {
  return [`Скорость: ${item.speed} фт.`, item.senses, item.hp ? `Хиты народа: ${item.hp}` : ""].filter(Boolean).join(" · ");
}

function AncestryStep({
  draft,
  update,
}: {
  draft: Draft;
  update: (partial: Partial<Draft>) => void;
}) {
  const [query, setQuery] = useState("");
  if (draft.system === "dnd5e") {
    const edition = resolveEdition("dnd5e", draft.edition);
    const legacy = edition === "dnd-2014";
    const people = ruSort(legacy ? SPECIES_2014 : SPECIES, (item) => item.name);
    const { recommended, all } = peopleSplit(ancestryAdvice("dnd5e"), people, query);
    const rest = all.filter((item) => !recommended.some((row) => row.id === item.id));
    const restGrid = (
      <div className="portrait-grid">
        {rest.map((item) => (
          <Choice key={item.id} id={item.id} name={item.name} hint={item.hint} facts={ancestryFacts(item)} info={item.info} short={item.short} art={portraitSrc(item.id) ?? undefined} on={draft.ancestryId === item.id} onPick={() => update({ ancestryId: item.id, choices: { ...draft.choices, lineage: "", lineageAbility: "", elfSkill: "", size: "" } })} />
        ))}
      </div>
    );
    return (
      <>
        {!legacy && !filledEdition(edition) && <UnfilledNote edition={edition} ancestry />}
        {legacy && <p className="lead">Народы справочника 5.1. Прибавку к характеристикам даёт народ, не происхождение.</p>}
        <AncestrySearch query={query} onQuery={setQuery} />
        <p className="kicker">Советуем новичку</p>
        <div className="portrait-grid">
        {recommended.map((item) => (
          <Choice key={`top-${item.id}`} id={item.id} testId={`advise-${item.id}`} name={item.name} hint={item.hint} reason={reasonFor("ancestry", "dnd5e", item.id)} facts={ancestryFacts(item)} info={item.info} short={item.short} art={portraitSrc(item.id) ?? undefined} on={draft.ancestryId === item.id} onPick={() => update({ ancestryId: item.id, choices: { ...draft.choices, lineage: "", lineageAbility: "", elfSkill: "", size: "" } })} />
        ))}
        </div>
        {draft.ancestryId === "custom" && <CustomAncestry draft={draft} update={update} speedLabel="Скорость, футы" />}
        {query.trim() ? restGrid : <QuietFold title={`Все народы · ${rest.length}`}>{restGrid}</QuietFold>}
        <Choice id="custom" name="Своя запись" hint="Народ, которого нет в открытом справочнике" info={legacy ? "Вы сами пишете название, скорость и размер. Прибавки этой редакции происхождение не даёт: запишите их в описании." : "Вы сами пишете название, скорость и размер. Прибавки к характеристикам всё равно даёт происхождение, как в правилах 2024 года."} on={draft.ancestryId === "custom"} onPick={() => update({ ancestryId: "custom" })} />
      </>
    );
  }

  const edition = resolveEdition("pf2e", draft.edition);
  const people = ruSort(ANCESTRIES, (item) => item.name);
  const { recommended, all } = peopleSplit(ancestryAdvice("pf2e"), people, query, (item) => englishName(item.id));
  const rest = all.filter((item) => !recommended.some((row) => row.id === item.id));
  const restGrid = (
    <div className="portrait-grid">
      {rest.map((item) => (
        <Choice key={item.id} id={item.id} name={item.name} hint={item.hint} facts={ancestryFacts(item)} info={item.info} short={item.short} art={portraitSrc(item.id) ?? undefined} on={draft.ancestryId === item.id} onPick={() => update({ ancestryId: item.id, heritageId: "", choices: { ...draft.choices, ancestryMode: item.boosts.length ? "listed" : "free", ancFree: "" } })} />
      ))}
    </div>
  );
  return (
    <div data-testid="ancestry-list">
      {!filledEdition(edition) && <UnfilledNote edition={edition} ancestry />}
      <AncestrySearch query={query} onQuery={setQuery} />
      <p className="kicker">Советуем новичку</p>
      <div className="portrait-grid">
      {recommended.map((item) => (
        <Choice key={`top-${item.id}`} id={item.id} testId={`advise-${item.id}`} name={item.name} hint={item.hint} reason={reasonFor("ancestry", "pf2e", item.id)} facts={ancestryFacts(item)} info={item.info} short={item.short} art={portraitSrc(item.id) ?? undefined} on={draft.ancestryId === item.id} onPick={() => update({ ancestryId: item.id, heritageId: "", choices: { ...draft.choices, ancestryMode: item.boosts.length ? "listed" : "free", ancFree: "" } })} />
      ))}
      </div>
      {draft.ancestryId === "custom" && <CustomAncestry draft={draft} update={update} speedLabel="Скорость, футы" />}
      {query.trim() ? restGrid : <QuietFold title={`Все народы · ${rest.length}`}>{restGrid}</QuietFold>}
      <Choice id="custom" name="Своя запись" hint="Свой народ" info="Название, хиты народа, скорость и размер. Два свободных повышения без изъяна задаются на шаге характеристик." on={draft.ancestryId === "custom"} onPick={() => update({ ancestryId: "custom", heritageId: "custom", choices: { ...draft.choices, ancestryMode: "free" } })} />
    </div>
  );
}

function CustomAncestry({ draft, update, speedLabel }: { draft: Draft; update: (partial: Partial<Draft>) => void; speedLabel: string }) {
  const custom = draft.customAncestry;
  function set(key: keyof Draft["customAncestry"], value: string) {
    update({ customAncestry: { ...custom, [key]: value } });
  }
  return (
    <div className="card stack">
      <label className="field"><span>Название</span><input value={custom.name} onChange={(event) => set("name", event.target.value)} /></label>
      <label className="field"><span>{speedLabel}</span><input inputMode="numeric" value={custom.speed} onChange={(event) => set("speed", event.target.value)} /></label>
      <label className="field"><span>Размер</span><input value={custom.size} onChange={(event) => set("size", event.target.value)} /></label>
      {draft.system === "pf2e" && <label className="field"><span>Хиты народа</span><input inputMode="numeric" value={custom.hp} onChange={(event) => set("hp", event.target.value)} /></label>}
      <label className="field"><span>Как это работает</span><textarea value={custom.info} onChange={(event) => set("info", event.target.value)} /></label>
    </div>
  );
}

function advisedLine(draft: Draft, id: string): string | undefined {
  if (!draft.system || !draft.classId) return;
  const edition = resolveEdition(draft.system, draft.edition);
  const reason = adviceReason(edition, draft.classId, 1, id);
  return reason || undefined;
}

function Heritage2014({
  draft,
  setChoice,
  toggleMulti,
}: {
  draft: Draft;
  setChoice: (key: string, value: string) => void;
  toggleMulti: (key: string, id: string, max: number) => void;
}) {
  const species = species2014(draft.ancestryId);
  if (!species) return <p>Этот народ в списке 2014 года не найден.</p>;
  const plain = !species.lineage && !species.bonusPicks && !species.skillPicks && !species.wizardCantrip;
  const cantrips = species.wizardCantrip ? spells2014("wizard", 0).filter((spell) => spell.level === 0) : [];
  return (
    <div data-testid="heritage-list">
      {plain && <p>У этого народа отдельного наследия нет. Прибавки уже записаны в народе. Можно идти дальше.</p>}
      {species.lineage && (
        <>
          <p className="kicker">Наследие</p>
          {species.lineage.map((item) => (
            <Choice key={item.id} id={item.id} name={item.name} hint={item.hint} info={item.info} short={item.short} on={draft.choices.lineage === item.id} onPick={() => setChoice("lineage", item.id)} />
          ))}
        </>
      )}
      {species.bonusPicks && (
        <>
          <p className="kicker">Две характеристики +1</p>
          <p className="tiny">Харизма уже получила +2. Эти +1 идут в две другие характеристики.</p>
          <AbilityRow label="Первая" value={draft.choices.asi1 ?? ""} blocked={species.bonusPicks.blocked} onPick={(ability) => setChoice("asi1", ability)} />
          <AbilityRow label="Вторая" value={draft.choices.asi2 ?? ""} blocked={[...species.bonusPicks.blocked, (draft.choices.asi1 ?? "") as Ability]} onPick={(ability) => setChoice("asi2", ability)} />
        </>
      )}
      {species.skillPicks && (
        <>
          <p className="kicker">Два навыка полуэльфа</p>
          {SK5.map((skill) => (
            <Choice key={skill.id} id={`half-${skill.id}`} name={skill.name} hint={ABILITY_SHORT[skill.ability]} info={skill.info} short={skill.short} on={(draft.multi.heritageSkills ?? []).includes(skill.id)} onPick={() => toggleMulti("heritageSkills", skill.id, 2)} />
          ))}
        </>
      )}
      {species.wizardCantrip && (
        <>
          <p className="kicker">Заговор волшебника</p>
          {cantrips.map((spell) => (
            <Choice key={spell.id} id={spell.id} name={spell.name} info={spell.info} on={draft.choices.elfCantrip === spell.id} onPick={() => setChoice("elfCantrip", spell.id)} />
          ))}
        </>
      )}
    </div>
  );
}

function HeritageStep({
  draft,
  update,
  setChoice,
  toggleMulti,
}: {
  draft: Draft;
  update: (partial: Partial<Draft>) => void;
  setChoice: (key: string, value: string) => void;
  toggleMulti: (key: string, id: string, max: number) => void;
}) {
  if (!draft.ancestryId) return <p>Сначала выберите народ. Этот шаг закрыт, пока народ не выбран.</p>;
  if (draft.ancestryId === "custom") return <p>У своей записи отдельного наследия нет. Можно идти дальше.</p>;
  if (draft.system === "dnd5e" && resolveEdition("dnd5e", draft.edition) === "dnd-2014") return <Heritage2014 draft={draft} setChoice={setChoice} toggleMulti={toggleMulti} />;
  if (draft.system === "dnd5e") {
    const species = SPECIES.find((item) => item.id === draft.ancestryId);
    if (!species) return <p>Этот народ в списке не найден.</p>;
    const plain = !species.lineage && !species.sizeChoice && !species.skillChoice && !species.originFeat;
    return (
      <div data-testid="heritage-list">
        {plain && <p>У этого вида отдельного наследия нет. Можно идти дальше.</p>}
        {species.lineage && (
          <>
            <p className="kicker">Наследие</p>
            {species.lineage.map((item) => (
              <Choice key={item.id} id={item.id} name={item.name} hint={item.hint} info={item.info} short={item.short} on={draft.choices.lineage === item.id} onPick={() => setChoice("lineage", item.id)} />
            ))}
          </>
        )}
        {species.id !== "dragonborn" && species.id !== "goliath" && species.lineage && (
          <AbilityRow label="Характеристика заклинаний наследия" value={draft.choices.lineageAbility ?? ""} allowed={["int", "wis", "cha"]} onPick={(ability) => setChoice("lineageAbility", ability)} />
        )}
        {species.sizeChoice && (
          <div className="seg">
            {["Средний", "Малый"].map((size) => (
              <button key={size} type="button" className={`pill ${draft.choices.size === size ? "on" : ""}`} data-testid={`opt-size-${size}`} onClick={() => setChoice("size", size)}>
                {size}
              </button>
            ))}
          </div>
        )}
        {species.skillChoice && (
          <>
            <p className="kicker">Острые чувства</p>
            {species.skillChoice.map((id) => {
              const skill = SK5.find((item) => item.id === id);
              return skill ? <Choice key={id} id={id} name={skill.name} info={skill.info} short={skill.short} on={draft.choices.elfSkill === id} onPick={() => setChoice("elfSkill", id)} /> : null;
            })}
          </>
        )}
        {species.originFeat && (
          <>
            <p className="kicker">Навык человека</p>
            {SK5.map((skill) => (
              <Choice key={skill.id} id={`human-${skill.id}`} name={skill.name} hint={ABILITY_SHORT[skill.ability]} info={skill.info} short={skill.short} on={draft.choices.humanSkill === skill.id} onPick={() => setChoice("humanSkill", skill.id)} />
            ))}
          </>
        )}
      </div>
    );
  }
  const ancestry = ANCESTRIES.find((item) => item.id === draft.ancestryId);
  if (!ancestry) return <p>Этот народ в списке не найден.</p>;
  const free = ancestry.boosts.length === 0 || draft.choices.ancestryMode === "free";
  return (
    <div data-testid="heritage-list">
      <p className="kicker">Наследие</p>
      {ancestry.heritages.map((item) => (
        <Choice key={item.id} id={item.id} name={item.name} info={item.info} short={item.short} on={draft.heritageId === item.id} onPick={() => update({ heritageId: item.id })} />
      ))}
      {ancestry.boosts.length > 0 && (
        <div className="seg">
          <button type="button" className={`pill ${draft.choices.ancestryMode !== "free" ? "on" : ""}`} onClick={() => setChoice("ancestryMode", "listed")}>
            Повышения из списка
          </button>
          <button type="button" className={`pill ${draft.choices.ancestryMode === "free" ? "on" : ""}`} onClick={() => setChoice("ancestryMode", "free")}>
            Два свободных, без изъяна
          </button>
        </div>
      )}
      {!free && (
        <AbilityRow label="Свободное повышение народа" value={draft.choices.ancFree ?? ""} blocked={ancestry.boosts} onPick={(ability) => setChoice("ancFree", ability)} />
      )}
      {free && (
        <MultiAbilities group="anc" label="Два свободных повышения" picked={draft.multi.ancestryBoosts ?? []} max={2} onToggle={(ability) => toggleMulti("ancestryBoosts", ability, 2)} />
      )}
      <QuietFold title={draft.versatileHeritageId ? "Универсальное наследие · выбрано" : "Универсальное наследие · по желанию"} note="Оно складывается с народом и обычным наследием и не заменяет их.">
        <Choice id="versatile-none" name="Без универсального наследия" info="Народ и его обычное наследие остаются единственными." on={draft.versatileHeritageId === ""} onPick={() => update({ versatileHeritageId: "" })} />
        {ruSort(VERSATILE, (item) => item.name).map((item) => (
          <Choice key={item.id} id={item.id} name={item.name} info={item.info} short={item.short} on={draft.versatileHeritageId === item.id} onPick={() => update({ versatileHeritageId: item.id })} />
        ))}
      </QuietFold>
      {draft.heritageId === "skilled" && (
        <>
          <p className="kicker">Навык умелого наследия</p>
          {SK2.map((skill) => (
            <Choice key={skill.id} id={`h2-${skill.id}`} name={skill.name} info={skill.info} short={skill.short} on={draft.choices.humanSkill === skill.id} onPick={() => setChoice("humanSkill", skill.id)} />
          ))}
        </>
      )}
    </div>
  );
}

function BackgroundRest({
  open,
  items,
  picked,
  factsFor,
  onPick,
}: {
  open: boolean;
  items: { id: string; name: string; hint?: string; info: string; short?: string }[];
  picked: string;
  factsFor: (id: string) => string | undefined;
  onPick: (id: string) => void;
}) {
  const [shown, setShown] = useState(18);
  if (!items.length) return null;
  const chosen = items.find((item) => item.id === picked);
  const page = items.slice(0, shown);
  const list = (
    <>
      {page.map((item) => (
        <Choice key={item.id} id={item.id} name={item.name} hint={factsFor(item.id) ? undefined : item.hint} facts={factsFor(item.id)} info={item.info} short={item.short} on={picked === item.id} onPick={() => onPick(item.id)} />
      ))}
      {shown < items.length && <button type="button" className="btn" onClick={() => setShown((value) => value + 18)}>Показать ещё</button>}
    </>
  );
  return open ? list : <QuietFold title={chosen ? `Другие происхождения · ${chosen.name}` : `Другие происхождения · ${items.length}`} startOpen={Boolean(chosen)}>{list}</QuietFold>;
}

function BackgroundStep({ draft, update, setChoice }: { draft: Draft; update: (partial: Partial<Draft>) => void; setChoice: (key: string, value: string) => void }) {
  const [backgroundQuery, setBackgroundQuery] = useState("");
  const edition = draft.system ? resolveEdition(draft.system, draft.edition) : "dnd-2024";
  const legacyDnd = edition === "dnd-2014";
  const unfilled = Boolean(draft.system && !filledEdition(edition) && !legacyDnd);
  const source = draft.system === "pf2e" ? BG2 : legacyDnd ? BG2014 : BG5;
  const list = unfilled ? [] : [...source].sort((left, right) => left.name.localeCompare(right.name, "ru") || left.id.localeCompare(right.id));
  const picked = draft.system === "pf2e" ? BG2.find((item) => item.id === draft.backgroundId) : undefined;
  const skillOptions = picked?.skillChoices.includes("*") ? SK2.map((skill) => skill.id) : picked?.skillChoices ?? [];
  const game = draft.system === "dnd5e" ? "dnd5e" : "pf2e";
  const advice = backgroundAdvice(game);
  const advised = new Set(advice.map((item) => item.id));
  function factsFor(id: string): string | undefined {
    if (draft.system === "dnd5e" && !legacyDnd) {
      const row = BG5.find(item => item.id === id);
      if (!row) return;
      const feat = ORIGIN_FEATS.find(item => item.id === row.feat);
      return [row.abilities.map(ability => ABILITY_NAME[ability]).join(", "), row.skills.map(skill => skillTitle("dnd5e", skill)).join(", "), feat?.name].filter(Boolean).join(" · ");
    }
    const row = draft.system === "pf2e" ? BG2.find(item => item.id === id) : undefined;
    if (!row) return;
    return [...row.skills.map(skill => skillTitle("pf2e", skill)), ...row.feats.map(feat => feat.name)].join(" · ");
  }
  return (
    <>
      {legacyDnd && <p className="lead">В справочнике 5.1 одно происхождение: послушник. Оно даёт навыки и снаряжение. Прибавок к характеристикам и черты происхождения нет.</p>}
      {unfilled && <UnfilledNote edition={edition} />}
      <label className="field">
        <span>Найти происхождение</span>
        <input className="search" type="search" value={backgroundQuery} placeholder="Например, стражник" onChange={(event) => setBackgroundQuery(event.target.value)} />
      </label>
      {!backgroundQuery.trim() && <p className="kicker">Советуем новичку</p>}
      {list.filter((item) => advised.has(item.id) && (!backgroundQuery.trim() || `${item.name} ${item.hint ?? ""}`.toLocaleLowerCase("ru").includes(backgroundQuery.trim().toLocaleLowerCase("ru")))).map((item) => (
        <Choice key={`top-${item.id}`} id={item.id} name={item.name} hint={item.hint} reason={reasonFor("background", game, item.id)} facts={factsFor(item.id)} info={item.info} short={item.short} on={draft.backgroundId === item.id} onPick={() => update({ backgroundId: item.id, choices: { ...draft.choices, bgSkill: "", bgFeat: "", bgCraft: "" } })} />
      ))}
      <BackgroundRest
        open={Boolean(backgroundQuery.trim())}
        items={list.filter((item) => !advised.has(item.id) && (!backgroundQuery.trim() || `${item.name} ${item.hint ?? ""}`.toLocaleLowerCase("ru").includes(backgroundQuery.trim().toLocaleLowerCase("ru"))))}
        picked={draft.backgroundId}
        factsFor={factsFor}
        onPick={(id) => update({ backgroundId: id, choices: { ...draft.choices, bgSkill: "", bgFeat: "", bgCraft: "" } })}
      />
      {picked && skillOptions.length > 0 && (
        <>
          <p className="kicker">Навык происхождения</p>
          {skillOptions.map((id) => {
            const skill = SK2.find((item) => item.id === id);
            return skill ? <Choice key={id} id={`bg-skill-${id}`} name={skill.name} info={skill.info} short={skill.short} on={draft.choices.bgSkill === id} onPick={() => setChoice("bgSkill", id)} /> : null;
          })}
        </>
      )}
      {picked && picked.featChoices.length > 0 && (
        <>
          <p className="kicker">Черта происхождения</p>
          {picked.featChoices.map((feat) => (
            <Choice key={feat.id} id={`bg-feat-${feat.id}`} name={feat.name} info="Одна черта из поля происхождения. Если у неё нет отдельного числа, лист его не выдумывает." on={draft.choices.bgFeat === feat.id} onPick={() => setChoice("bgFeat", feat.id)} />
          ))}
        </>
      )}
      {picked && picked.craftChoices.length > 0 && (
        <>
          <p className="kicker">Специальность ремесла</p>
          {picked.craftChoices.map((craft) => (
            <Choice key={craft.id} id={`bg-craft-${craft.id}`} name={craft.name} info="Узкое ремесло записывает эту специальность. Цену изделия лист сам не меняет." on={draft.choices.bgCraft === craft.id} onPick={() => setChoice("bgCraft", craft.id)} />
          ))}
        </>
      )}
      <Choice id="custom" name="Своя запись" info="Своё происхождение. Для правил 2024 года укажите три характеристики, если хотите прибавки +2/+1 или +1 трижды. Для ремастера — две характеристики и навык." on={draft.backgroundId === "custom"} onPick={() => update({ backgroundId: "custom" })} />
      {draft.backgroundId === "custom" && draft.system === "dnd5e" && (
        <div className="card stack">
          <label className="field"><span>Название</span><input value={draft.customBackground.name} onChange={(event) => update({ customBackground: { ...draft.customBackground, name: event.target.value } })} /></label>
          <button type="button" className={`pill ${draft.choices.noBoost === "yes" ? "on" : ""}`} onClick={() => setChoice("noBoost", draft.choices.noBoost === "yes" ? "" : "yes")}>
            Без прибавок к характеристикам
          </button>
          {draft.choices.noBoost !== "yes" && (
            <>
              <AbilityRow label="Первая" value={draft.choices.cba ?? ""} onPick={(ability) => setChoice("cba", ability)} />
              <AbilityRow label="Вторая" value={draft.choices.cbb ?? ""} onPick={(ability) => setChoice("cbb", ability)} />
              <AbilityRow label="Третья" value={draft.choices.cbc ?? ""} onPick={(ability) => setChoice("cbc", ability)} />
            </>
          )}
          <label className="field"><span>Описание</span><textarea value={draft.customBackground.info} onChange={(event) => update({ customBackground: { ...draft.customBackground, info: event.target.value } })} /></label>
        </div>
      )}
      {draft.backgroundId === "custom" && draft.system === "pf2e" && (
        <div className="card stack">
          <label className="field"><span>Название</span><input value={draft.customBackground.name} onChange={(event) => update({ customBackground: { ...draft.customBackground, name: event.target.value } })} /></label>
          <AbilityRow label="Первая характеристика" value={draft.choices.cba ?? ""} onPick={(ability) => setChoice("cba", ability)} />
          <AbilityRow label="Вторая характеристика" value={draft.choices.cbb ?? ""} onPick={(ability) => setChoice("cbb", ability)} />
          {!unfilled && (
            <>
              <p className="kicker">Навык</p>
              {SK2.map((skill) => (
                <Choice key={skill.id} id={`bg-${skill.id}`} name={skill.name} info={skill.info} short={skill.short} on={draft.choices.customSkill === skill.id} onPick={() => setChoice("customSkill", skill.id)} />
              ))}
            </>
          )}
          <label className="field"><span>Описание</span><textarea value={draft.customBackground.info} onChange={(event) => update({ customBackground: { ...draft.customBackground, info: event.target.value } })} /></label>
        </div>
      )}
    </>
  );
}

function CompanionLists({ companion, calling, onPick }: { companion: string; calling: string; onPick: (key: string, value: string) => void }) {
  const companions = useMemo(() => ruSort(COMPANIONS, (item) => item.name).map((item) => ({ id: item.id, name: item.name, info: item.info, hint: item.title })), []);
  const callings = useMemo(() => ruSort(CALLINGS, (item) => item.name).map((item) => ({ id: item.id, name: item.name, info: item.info })), []);
  return (
    <>
      <PickList title="Звериные спутники, фамильяры и спутники" testId="companion-picker" rows={companions} selected={companion} onPick={(row) => onPick("companion", row.id)} note="Список взят из открытых данных. Отдельных описаний животных в выгрузке нет." />
      <PickList title="Мифические призвания" testId="calling-picker" rows={callings} selected={calling} onPick={(row) => onPick("calling", row.id)} />
    </>
  );
}

function ClassStep({ draft, update, setChoice }: { draft: Draft; update: (partial: Partial<Draft>) => void; setChoice: (key: string, value: string) => void }) {
  const edition = draft.system ? resolveEdition(draft.system, draft.edition) : "dnd-2024";
  const legacyDnd = edition === "dnd-2014";
  if (draft.system && !filledEdition(edition) && !legacyDnd) {
    return (
      <>
        <UnfilledNote edition={edition} />
        <CustomClassCard draft={draft} update={update} />
      </>
    );
  }
  if (draft.system === "dnd5e") {
    const orders = legacyDnd ? undefined : ORDER5[draft.classId as keyof typeof ORDER5];
    const sorted = ruSort(legacyDnd ? CLASSES_2014 : CL5, (item) => item.name);
    const { top, rest } = orderedIds("dnd5e", sorted.map((item) => item.id));
    const byId = new Map(sorted.map((item) => [item.id, item]));
    function card(id: string, recommended: boolean) {
      const item = byId.get(id);
      if (!item) return null;
      const face = classChips("dnd5e", item.id);
      const at = legacyDnd ? SUBCLASS_LEVEL_2014[item.id] ?? 3 : 3;
      return (
        <Choice key={id} id={item.id} name={item.name} chips={face.chips} reason={face.reason} facts={legacyDnd ? `Подкласс «${item.subclass.name}» на ${at}-м уровне` : undefined} info={`${item.info} Подкласс «${item.subclass.name}» открывается на ${at}-м уровне. ${item.subclass.info}`} short={item.short} on={draft.classId === item.id} onPick={() => { if (draft.classId !== item.id) update({ classId: item.id, gearMode: "", knownSpells: [], preparedSpells: [], choices: { ...draft.choices, order: "", style: "", invocation: "", favoredEnemy: "", favoredTerrain: "", dragonAncestor: "" }, multi: { ...draft.multi, skills: [], mastery: [], expertise: [], tomeSpells: [] } }); }} testId={recommended ? `advise-${item.id}` : undefined} />
      );
    }
    return (
      <>
        <div data-testid="class-list">
          {legacyDnd && <p className="lead">Классы справочника 5.1. Здесь нет мастерства оружия и нет черт происхождения.</p>}
          <p className="kicker">Советуем новичку</p>
          {top.map((id) => card(id, true))}
          <p className="kicker">Все классы</p>
          {rest.map((id) => card(id, false))}
        </div>
        <CustomClassCard draft={draft} update={update} />
        {orders && (
          <>
            <p className="kicker">Порядок</p>
            {orders.map((item) => (
              <Choice key={item.id} id={item.id} name={item.name} info={item.info} short={item.short} on={draft.choices.order === item.id} onPick={() => setChoice("order", item.id)} />
            ))}
          </>
        )}
        {legacyDnd && draft.classId === "ranger" && (
          <>
            <p className="kicker">Избранный враг</p>
            {FAVORED_ENEMIES.map((item) => (
              <Choice key={item.id} id={item.id} name={item.name} info={item.info} short={item.short} on={draft.choices.favoredEnemy === item.id} onPick={() => setChoice("favoredEnemy", item.id)} />
            ))}
            <p className="kicker">Избранная местность</p>
            {FAVORED_TERRAINS.map((item) => (
              <Choice key={item.id} id={item.id} name={item.name} info={item.info} short={item.short} on={draft.choices.favoredTerrain === item.id} onPick={() => setChoice("favoredTerrain", item.id)} />
            ))}
          </>
        )}
        {legacyDnd && draft.classId === "sorcerer" && (
          <>
            <p className="kicker">Предок дракона</p>
            {DRAGON_ANCESTORS.map((item) => (
              <Choice key={item.id} id={item.id} name={item.name} info={item.info} short={item.short} on={draft.choices.dragonAncestor === item.id} onPick={() => setChoice("dragonAncestor", item.id)} />
            ))}
          </>
        )}
        {draft.classId && <QuietFold title="Путь развития · по желанию"><DevelopmentPlanner system={draft.system ?? undefined} classId={draft.classId} value={draft.development} onChange={development => update({ development })} /></QuietFold>}
      </>
    );
  }
  const cls = CL2.find((item) => item.id === draft.classId);
  const sorted = ruSort(CL2, (item) => item.name);
  const { top, rest } = orderedIds("pf2e", sorted.map((item) => item.id));
  const byId = new Map(sorted.map((item) => [item.id, item]));
  function card(id: string, recommended: boolean) {
    const item = byId.get(id);
    if (!item) return null;
    const face = classChips("pf2e", item.id);
    return (
      <Choice key={id} id={item.id} name={item.name} chips={face.chips} reason={face.reason} info={item.info} short={item.short} on={draft.classId === item.id} onPick={() => update({ classId: item.id, gearMode: "", knownSpells: [], preparedSpells: [], multi: { ...draft.multi, skills: [] } })} testId={recommended ? `advise-${item.id}` : undefined} />
    );
  }
  return (
    <>
      <div data-testid="class-list">
        <p className="kicker">Советуем новичку</p>
        {top.map((id) => card(id, true))}
        <p className="kicker">Все классы</p>
        {rest.map((id) => card(id, false))}
      </div>
      <CustomClassCard draft={draft} update={update} />
      {cls?.choices.map((choice) => (
        <div key={choice.id} className="stack">
          <p className="kicker">{choice.title}</p>
          {choice.options.map((item) => (
            <Choice key={item.id} id={`${choice.id}-${item.id}`} name={item.name} hint={item.hint} info={item.info} short={item.short} on={draft.choices[choice.id] === item.id} onPick={() => setChoice(choice.id, item.id)} />
          ))}
        </div>
      ))}
      {draft.classId && <QuietFold title="Путь развития · по желанию"><DevelopmentPlanner system={draft.system ?? undefined} classId={draft.classId} value={draft.development} onChange={development => update({ development })} /></QuietFold>}
      {cls?.id === "fighter" && (
        <>
          <p className="kicker">Навык воина</p>
          {["acrobatics", "athletics"].map((id) => {
            const skill = SK2.find((item) => item.id === id);
            return skill ? <Choice key={id} id={`fight-${id}`} name={skill.name} info={skill.info} short={skill.short} on={draft.choices.fighterSkill === id} onPick={() => setChoice("fighterSkill", id)} /> : null;
          })}
        </>
      )}
      {cls?.id === "cleric" && (draft.choices.deity === "knowledge" || draft.choices.deity === "secret") && (
        <>
          <p className="kicker">Навык покровителя</p>
          {SK2.map((skill) => (
            <Choice key={skill.id} id={`deity-${skill.id}`} name={skill.name} info={skill.info} short={skill.short} on={draft.choices.deitySkill === skill.id} onPick={() => setChoice("deitySkill", skill.id)} />
          ))}
        </>
      )}
      {(draft.choices.racket === "ruffian" || draft.choices.racket === "scoundrel") && (
        <AbilityRow label="Ключ плута вместо Ловкости" value={draft.choices.rogueKey ?? ""} allowed={draft.choices.racket === "ruffian" ? ["str", "dex"] : ["cha", "dex"]} onPick={(ability) => setChoice("rogueKey", ability)} />
      )}
      {cls && cls.key.length > 1 && (
        <AbilityRow label="Ключ класса" value={draft.choices.key ?? ""} allowed={cls.key} onPick={(ability) => setChoice("key", ability)} />
      )}
      <QuietFold title="Спутники и призвания · по желанию">
        <CompanionLists companion={draft.choices.companion ?? ""} calling={draft.choices.calling ?? ""} onPick={setChoice} />
      </QuietFold>
    </>
  );
}

function CustomClassCard({ draft, update }: { draft: Draft; update: (partial: Partial<Draft>) => void }) {
  const custom = draft.customClass;
  return (
    <>
      <Choice id="custom" name="Своя запись" info="Свой класс: кость хитов или хиты класса, ключевая характеристика и есть ли заклинания." on={draft.classId === "custom"} onPick={() => update({ classId: "custom" })} />
      {draft.classId === "custom" && (
        <div className="card stack">
          <label className="field"><span>Название</span><input value={custom.name} onChange={(event) => update({ customClass: { ...custom, name: event.target.value } })} /></label>
          <label className="field"><span>{draft.system === "pf2e" ? "Хиты класса" : "Кость хитов"}</span><input inputMode="numeric" value={draft.system === "pf2e" ? custom.hp : custom.hit} onChange={(event) => update({ customClass: { ...custom, [draft.system === "pf2e" ? "hp" : "hit"]: event.target.value } })} /></label>
          <AbilityRow label="Ключевая характеристика" value={custom.key} onPick={(ability) => update({ customClass: { ...custom, key: ability } })} />
          <label className="field">
            <span>Заклинания</span>
            <select value={custom.caster} onChange={(event) => update({ customClass: { ...custom, caster: event.target.value } })}>
              <option value="none">Нет</option>
              <option value="prepared">Подготовленные</option>
              <option value="known">Известные</option>
              <option value="book">Книга</option>
              <option value="pact">Пакт</option>
            </select>
          </label>
          <label className="field"><span>Описание</span><textarea value={custom.info} onChange={(event) => update({ customClass: { ...custom, info: event.target.value } })} /></label>
        </div>
      )}
    </>
  );
}

function AbilityStep({
  draft,
  update,
  setChoice,
  toggleMulti,
}: {
  draft: Draft;
  update: (partial: Partial<Draft>) => void;
  setChoice: (key: string, value: string) => void;
  toggleMulti: (key: string, id: string, max: number) => void;
}) {
  const method = draft.choices.abilityMethod ?? "";
  const scored = scoresOf(draft);
  function methodOf(next: string) {
    if (!draft.system) return;
    update({
      choices: { ...draft.choices, abilityMethod: next },
      scores: blankScoresFor(next, draft.system),
      pool: [],
    });
  }
  return (
    <>
      <div className="row-between">
        <p className="kicker">Способ</p>
        <Info title="Характеристики" text={draft.system === "dnd5e" ? (resolveEdition("dnd5e", draft.edition) === "dnd-2014" ? "Покупка тратит 27 очков, значения 8–15. Стандартный набор — 15, 14, 13, 12, 10, 8. Бросок — 4к6, меньшая кость отбрасывается. Прибавку даёт народ, её уже видно в итоге. Происхождение числа не повышает." : "Покупка тратит 27 очков, значения 8–15. Стандартный набор — 15, 14, 13, 12, 10, 8. Бросок — 4d6, меньшая кость отбрасывается. Потом происхождение даёт +2 и +1 или +1 трём своим характеристикам.") : "Официальный путь — повышения: старт 10, повышение даёт +2, а если значение уже 18 или выше — только +1. Есть народ, происхождение, ключ класса и четыре свободных. Набор 18, 14, 14, 12, 10, 10 — договорённость стола, не правило книги. Бросок 4d6 тоже помечайте как правило стола."} />
      </div>
      {draft.system === "dnd5e" ? (
        <div className="seg">
          <button type="button" className={`pill ${method === "pointbuy" ? "on" : ""}`} data-testid="method-pointbuy" onClick={() => methodOf("pointbuy")}>Покупка</button>
          <button type="button" className={`pill ${method === "standard" ? "on" : ""}`} data-testid="method-standard" onClick={() => methodOf("standard")}>Набор</button>
          <button type="button" className={`pill ${method === "roll" ? "on" : ""}`} data-testid="method-roll" onClick={() => methodOf("roll")}>Бросок</button>
        </div>
      ) : (
        <div className="seg">
          <button type="button" className={`pill ${method === "boost" ? "on" : ""}`} data-testid="method-boost" onClick={() => methodOf("boost")}>Повышения</button>
          <button type="button" className={`pill ${method === "standard" ? "on" : ""}`} data-testid="method-standard" onClick={() => methodOf("standard")}>Набор</button>
          <button type="button" className={`pill ${method === "roll" ? "on" : ""}`} data-testid="method-roll" onClick={() => methodOf("roll")}>Бросок</button>
        </div>
      )}
      {method === "pointbuy" && <PointBuy draft={draft} update={update} />}
      {(method === "standard" || method === "roll") && <ArrayAssign draft={draft} update={update} />}
      {method === "boost" && <Boosts draft={draft} setChoice={setChoice} toggleMulti={toggleMulti} />}
      {draft.classId && <p className="tiny">Для этого класса советуем поднять: {recommendedBoosts(draft).map((ability) => ABILITY_NAME[ability]).join(" и ") || "ключ класса"}.</p>}
      {draft.system === "dnd5e" && method && <BackgroundBoosts draft={draft} setChoice={setChoice} />}
      <div className="card">
        <b>Итог</b>
        {scored.ok ? (
          <div className="quick">
            {ABILITIES.map((ability) => (
              <div key={ability} className="stat">
                <b>{scored.scores[ability]}</b>
                <span>{ABILITY_SHORT[ability]}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="tiny">{scored.error}</p>
        )}
      </div>
    </>
  );
}

function PointBuy({ draft, update }: { draft: Draft; update: (partial: Partial<Draft>) => void }) {
  const spent = pointBuySpent(draft.scores);
  function set(ability: Ability, value: number) {
    update({ scores: { ...draft.scores, [ability]: value } });
  }
  return (
    <div className="card">
      <p>Потрачено {spent} из {POINT_BUY_BUDGET}. От 8 до 15. Цена шага растёт: 14 стоит 7, 15 стоит 9.</p>
      {ABILITIES.map((ability) => (
        <div key={ability} className="ability">
          <div>
            <b>{ABILITY_NAME[ability]}</b>
            <Info title={ABILITY_NAME[ability]} text={ABILITY_INFO[ability]} />
          </div>
          <div className="stepper">
            <button type="button" aria-label="Меньше" onClick={() => set(ability, Math.max(8, draft.scores[ability] - 1))}>−</button>
            <b>{draft.scores[ability]}</b>
            <button type="button" aria-label="Больше" onClick={() => set(ability, Math.min(15, draft.scores[ability] + 1))}>+</button>
          </div>
          <span className="mod">{draft.scores[ability]}</span>
        </div>
      ))}
    </div>
  );
}

function ArrayAssign({ draft, update }: { draft: Draft; update: (partial: Partial<Draft>) => void }) {
  const source = draft.choices.abilityMethod === "roll" ? draft.pool : draft.system === "pf2e" ? PF_STANDARD : STANDARD_ARRAY;
  function place(ability: Ability, value: number) {
    const scores = { ...draft.scores };
    if (scores[ability] === value) return;
    const donor = ABILITIES.find((other) => other !== ability && scores[other] === value);
    if (!donor) {
      scores[ability] = value;
    } else {
      const mine = scores[ability];
      scores[ability] = scores[donor];
      scores[donor] = mine;
    }
    update({ scores });
  }
  function roll() {
    const rolled = Array.from({ length: 6 }, () => roll4d6());
    const pool = rolled.map((item) => item.total);
    const scores = { str: pool[0], dex: pool[1], con: pool[2], int: pool[3], wis: pool[4], cha: pool[5] };
    update({ pool, scores });
  }
  const options = [...new Set(source)];
  return (
    <div className="card stack">
      {draft.choices.abilityMethod === "roll" && (
        <button type="button" className="btn" data-testid="roll-scores" onClick={roll}>
          Бросить 4d6 шесть раз
        </button>
      )}
      <p className="tiny">Числа набора: {source.length ? source.join(", ") : "ещё не брошены"}. Выбор меняет местами две характеристики.</p>
      {ABILITIES.map((ability) => (
        <label key={ability} className="field">
          <span>{ABILITY_NAME[ability]}</span>
          <select data-testid={`score-${ability}`} value={draft.scores[ability]} onChange={(event) => place(ability, Number(event.target.value))}>
            {options.map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}

function Boosts({
  draft,
  setChoice,
  toggleMulti,
}: {
  draft: Draft;
  setChoice: (key: string, value: string) => void;
  toggleMulti: (key: string, id: string, max: number) => void;
}) {
  const ancestry = ANCESTRIES.find((item) => item.id === draft.ancestryId);
  const free = draft.ancestryId === "custom" || draft.choices.ancestryMode === "free" || !ancestry || ancestry.boosts.length === 0;
  const options = originAbilities(draft);
  const key = classKey(draft);
  const marks = recommendedBoosts(draft);
  const background = BG2.find((item) => item.id === draft.backgroundId);
  const backgroundFrees = background?.freeBoosts ?? 1;
  return (
    <div className="stack">
      <div className="card stack">
        <b>Народ</b>
        {free ? (
          <MultiAbilities group="anc" label="Два разных повышения" picked={draft.multi.ancestryBoosts ?? []} max={2} marks={marks} onToggle={(ability) => toggleMulti("ancestryBoosts", ability, 2)} />
        ) : (
          <>
            <p className="tiny">Уже дано: {ancestry?.boosts.map((ability) => ABILITY_NAME[ability]).join(", ")}. Изъян: {ancestry?.flaw ? ABILITY_NAME[ancestry.flaw] : "нет"}.</p>
            <AbilityRow label="Свободное, не из списка" value={draft.choices.ancFree ?? ""} blocked={ancestry?.boosts} marks={marks} onPick={(ability) => setChoice("ancFree", ability)} />
          </>
        )}
      </div>
      <div className="card stack">
        <b>Происхождение</b>
        {background && background.abilities.length !== 2 ? (
          <>
            {background.abilities.length > 0 && (
              <AbilityRow label="Из списка происхождения" value={draft.choices.bgFixed ?? ""} allowed={background.abilities} marks={marks} onPick={(ability) => setChoice("bgFixed", ability)} />
            )}
            {Array.from({ length: backgroundFrees }, (_, index) => {
              const keyName = (["bgFree", "bgFree2", "bgFree3"] as const)[index];
              const blocked = (["bgFixed", "bgFree", "bgFree2", "bgFree3"] as const)
                .filter((key) => key !== keyName)
                .map((key) => draft.choices[key])
                .filter((value): value is Ability => Boolean(value));
              return (
                <AbilityRow
                  key={keyName}
                  label={backgroundFrees > 1 ? `Свободное ${index + 1}` : "Свободное"}
                  value={draft.choices[keyName] ?? ""}
                  blocked={blocked}
                  marks={marks}
                  onPick={(ability) => setChoice(keyName, ability)}
                />
              );
            })}
          </>
        ) : (
          <>
            <AbilityRow label="Одно из двух" value={draft.choices.bgFixed ?? ""} allowed={options} marks={marks} onPick={(ability) => setChoice("bgFixed", ability)} />
            <AbilityRow label="Другое свободное" value={draft.choices.bgFree ?? ""} blocked={draft.choices.bgFixed ? [draft.choices.bgFixed as Ability] : []} marks={marks} onPick={(ability) => setChoice("bgFree", ability)} />
          </>
        )}
      </div>
      <div className="card">
        <b>Ключ класса: {key ? ABILITY_NAME[key] : "ещё не выбран"}</b>
        <p className="tiny">Повышение ключа применяется само. У воина и следопыта ключ выбирается на шаге класса.</p>
      </div>
      <div className="card">
        <MultiAbilities group="free" label="Четыре свободных в разные характеристики" picked={draft.multi.freeBoosts ?? []} max={4} marks={marks} onToggle={(ability) => toggleMulti("freeBoosts", ability, 4)} />
      </div>
    </div>
  );
}

function BackgroundBoosts({ draft, setChoice }: { draft: Draft; setChoice: (key: string, value: string) => void }) {
  const abilities = originAbilities(draft);
  if (abilities.length < 3) return null;
  return (
    <div className="card stack">
      <b>Прибавка происхождения</b>
      <p className="tiny">Можно дать +2 и +1 двум из трёх или +1 всем: {abilities.map((ability) => ABILITY_NAME[ability]).join(", ")}.</p>
      <div className="seg">
        <button type="button" className={`pill ${draft.choices.boostMode === "split" ? "on" : ""}`} data-testid="boost-split" onClick={() => setChoice("boostMode", "split")}>+2 и +1</button>
        <button type="button" className={`pill ${draft.choices.boostMode === "all" ? "on" : ""}`} data-testid="boost-all" onClick={() => setChoice("boostMode", "all")}>+1 всем трём</button>
      </div>
      {draft.choices.boostMode === "split" && (
        <>
          <AbilityRow label="+2" value={draft.choices.boost2 ?? ""} allowed={abilities} onPick={(ability) => setChoice("boost2", ability)} />
          <AbilityRow label="+1" value={draft.choices.boost1 ?? ""} allowed={abilities.filter((ability) => ability !== draft.choices.boost2)} onPick={(ability) => setChoice("boost1", ability)} />
        </>
      )}
    </div>
  );
}

function SkillStep({ draft, update, toggleMulti }: { draft: Draft; update: (partial: Partial<Draft>) => void; toggleMulti: (key: string, id: string, max: number) => void }) {
  const edition = draft.system ? resolveEdition(draft.system, draft.edition) : "dnd-2024";
  if (draft.system && !filledEdition(edition) && edition !== "dnd-2014") return <UnfilledNote edition={edition} />;
  const scored = scoresOf(draft);
  const need = scored.ok ? skillNeed(draft, scored.scores) : 0;
  const fixed = new Set(fixedSkills(draft));
  const picked = draft.multi.skills ?? [];
  const skills = draft.system === "pf2e" ? SK2 : SK5;
  const allowed = new Set(creationClassSkills(draft));
  const visible = skills.filter(skill => allowed.has(skill.id) || fixed.has(skill.id) || picked.includes(skill.id));
  const plan = draft.system && draft.classId
    ? planForDraft({
      system: draft.system,
      classId: draft.classId,
      keyAbility: classKey(draft) ?? "str",
      scores: scored.ok ? scored.scores : undefined,
    })
    : null;
  const tips = [...(plan?.grow ?? []), ...(levelAdvice(edition, draft.classId, 1)?.skills ?? []), ...developmentAdvice(draft.classId, draft.development)];
  const reason = new Map(tips.map((row) => [row.id, row.reason]));
  const recommended = (id: string) => reason.has(id) && !fixed.has(id);
  const ordered = [...visible].sort((left, right) => Number(recommended(right.id)) - Number(recommended(left.id)) || left.name.localeCompare(right.name, "ru"));
  return (
    <>
      <p className="lead">Навыки на выбор: {picked.length} из {need}. Уже полученные навыки не занимают эти места.</p>
      {plan && (
        <div className="card stack" data-testid="builder-skill-plan">
          <b>Тебе советуем развивать</b>
          <button type="button" className="btn primary" data-testid="take-recommended-skills" onClick={() => update(fillStep(draft, "skills"))}>Взять советованные</button>
          <details className="choice-more"><summary>Подробнее</summary><p className="tiny">Можно не вкладываться: {plan.skip.map((row) => skillTitle(draft.system!, row.id)).join(", ")}.</p></details>
        </div>
      )}
      <details className="card" data-testid="builder-skill-guide">
        <summary>Какие навыки брать</summary>
        {draft.system ? <SkillPicks system={draft.system} catalog /> : <p>Сначала выберите игру.</p>}
      </details>
      {ordered.map((skill) => (
        <Choice
          key={skill.id}
          id={skill.id}
          name={skill.name}
          hint={fixed.has(skill.id) ? "Уже получен" : !allowed.has(skill.id) ? "Уберите: недоступен как навык класса" : ABILITY_SHORT[skill.ability]}
          reason={allowed.has(skill.id) && recommended(skill.id) ? reason.get(skill.id) : undefined}
          info={skill.info} short={skill.short}
          on={picked.includes(skill.id)}
          disabled={fixed.has(skill.id) && !picked.includes(skill.id)}
          onPick={() => {
            if (picked.includes(skill.id)) {
              update({ multi: { ...draft.multi, skills: picked.filter(id => id !== skill.id), expertise: (draft.multi.expertise ?? []).filter(id => id !== skill.id) } });
              return;
            }
            if (fixed.has(skill.id) || !allowed.has(skill.id)) return;
            toggleMulti("skills", skill.id, need);
          }}
        />
      ))}
      {draft.system === "dnd5e" && <details className="card"><summary>Другие навыки</summary><p className="tiny">Из этого списка класс не даёт владение. Его могут дать народ, происхождение или черта.</p>{skills.filter(skill => !allowed.has(skill.id) && !fixed.has(skill.id)).map(skill => <p key={skill.id}>{skill.name}</p>)}</details>}
    </>
  );
}

const FEAT_SLOT: Record<string, string> = {
  "sudden-charge": "classFeat",
  "reactive-shield": "classFeat",
  exacting: "classFeat",
  "shield-block": "generalFeat",
  fleet: "generalFeat",
  toughness: "generalFeat",
  "battle-medicine": "skillFeat",
  "natural-ambition": "ancestryFeat",
  defense: "style",
  alert: "humanFeat",
};

const FEAT_NAME: Record<string, string> = {
  "sudden-charge": "Внезапный рывок",
  "reactive-shield": "Реактивный щит",
  exacting: "Точный замах",
  "shield-block": "Блок щитом",
  fleet: "Быстроногий",
  toughness: "Живучесть",
  "battle-medicine": "Боевая медицина",
  "natural-ambition": "Природная амбиция",
  defense: "Оборона",
  alert: "Бдительный",
};

function FeatAdvise({ draft, setChoice }: { draft: Draft; setChoice: (key: string, value: string) => void }) {
  const rows = featAdvice().filter((row) => draft.system === "dnd5e" ? row.id === "defense" || row.id === "alert" : row.id !== "defense" && row.id !== "alert").slice(0, 5);
  if (draft.system === "dnd5e") return null;
  return (
    <Advise
      items={rows.map((row) => ({ id: row.id, name: FEAT_NAME[row.id] ?? row.id }))}
      advice={rows}
      onPick={(id) => setChoice(FEAT_SLOT[id] ?? "classFeat", id)}
    />
  );
}

function FeatStep({
  draft,
  update,
  setChoice,
  toggleMulti,
}: {
  draft: Draft;
  update: (partial: Partial<Draft>) => void;
  setChoice: (key: string, value: string) => void;
  toggleMulti: (key: string, id: string, max: number) => void;
}) {
  const [featLevel, setFeatLevel] = useState(1);
  const [archetypeLevel, setArchetypeLevel] = useState(2);
  const edition = draft.system ? resolveEdition(draft.system, draft.edition) : "dnd-2024";
  if (draft.system && !filledEdition(edition) && edition !== "dnd-2014") return <UnfilledNote edition={edition} />;
  if (draft.system === "dnd5e" && edition === "dnd-2014") {
    const cls = CLASSES_2014.find((item) => item.id === draft.classId);
    const proficient = [...new Set([...fixedSkills(draft), ...(draft.multi.skills ?? [])])];
    return (
      <>
        <p className="lead">В правилах 2014 года нет черт происхождения и нет мастерства оружия. Здесь только то, что класс даёт на 1 уровне.</p>
        {cls?.fightingStyle && (
          <>
            <p className="kicker">Боевой стиль</p>
            {FIGHTING_STYLES_2014.map((feat) => (
              <Choice key={feat.id} id={feat.id} name={feat.name} info={feat.info} short={feat.short} on={draft.choices.style === feat.id} onPick={() => setChoice("style", feat.id)} />
            ))}
          </>
        )}
        {cls?.expertise && (
          <>
            <p className="kicker">Экспертиза, два навыка которыми уже владеете</p>
            {proficient.map((id) => {
              const skill = SK5.find((item) => item.id === id);
              return (
                <Choice key={id} id={`exp-${id}`} name={skill?.name ?? "неизвестный навык"} info={skill?.info ?? "Навык, которым вы владеете."} short={skill?.short} on={(draft.multi.expertise ?? []).includes(id)} onPick={() => toggleMulti("expertise", id, 2)} />
              );
            })}
          </>
        )}
        {!cls?.fightingStyle && !cls?.expertise && <p>На 1 уровне этот класс не выбирает черту, стиль или мастерство. Можно идти дальше.</p>}
        <CustomFeats draft={draft} update={update} />
      </>
    );
  }
  if (draft.system === "dnd5e") {
    const cls = CL5.find((item) => item.id === draft.classId);
    const bg = BG5.find((item) => item.id === draft.backgroundId);
    const proficient = [...new Set([...fixedSkills(draft), ...(draft.multi.skills ?? [])])];
    const originFeat = ORIGIN_FEATS.find(feat => feat.id === bg?.feat);
    const humanCanPick = (id: string) => id !== bg?.feat || id === "skilled";
    return (
      <>
        {originFeat && <p className="lead">От происхождения: <b>{originFeat.name}</b>{originFeat.hint && ` · ${originFeat.hint}`}</p>}
        {draft.ancestryId === "human" && (
          <>
            <p className="kicker">Вторая черта происхождения</p>
            {ORIGIN_FEATS.map((feat) => (
              <Choice key={feat.id} id={feat.id} name={feat.name} hint={humanCanPick(feat.id) ? feat.hint : "Уже получена от происхождения"} info={feat.info} short={feat.short} disabled={!humanCanPick(feat.id)} on={draft.choices.humanFeat === feat.id} onPick={() => setChoice("humanFeat", feat.id)} />
            ))}
            {draft.choices.humanFeat === "skilled" && (
              <>
                <p className="kicker">Три навыка одарённого</p>
                {SK5.filter((skill) => !new Set([...fixedSkills({ ...draft, choices: { ...draft.choices, humanFeat: "" } }), ...(draft.multi.skills ?? [])]).has(skill.id)).map((skill) => (
                  <Choice key={skill.id} id={`gift-${skill.id}`} name={skill.name} info={skill.info} short={skill.short} on={(draft.multi.hskilled ?? []).includes(skill.id)} onPick={() => toggleMulti("hskilled", skill.id, 3)} />
                ))}
              </>
            )}
            <MagicPicks draft={draft} featId={draft.choices.humanFeat ?? ""} prefix="h" setChoice={setChoice} />
          </>
        )}
        {bg && <MagicPicks draft={draft} featId={bg.feat} prefix="bg" setChoice={setChoice} />}
        {draft.classId === "warlock" && (
          <section className="stack" data-testid="warlock-invocations">
            <p className="kicker">Мистическое воззвание · одно на 1-м уровне</p>
            {WARLOCK_INVOCATIONS.map(row => <Choice key={row.id} id={row.id} name={row.name} info={row.info} hint={row.info} on={draft.choices.invocation === row.id}
              onPick={() => setChoice("invocation", row.id)} />)}
            {draft.choices.invocation === "pact-of-the-tome" && <TomePicks draft={draft} update={update} />}
          </section>
        )}
        {cls?.fightingStyle && (
          <>
            <p className="kicker">Боевой стиль</p>
            {STYLE_FEATS.map((feat) => (
              <Choice key={feat.id} id={feat.id} name={feat.name} info={feat.info} short={feat.short} on={draft.choices.style === feat.id} onPick={() => setChoice("style", feat.id)} />
            ))}
          </>
        )}
        {cls?.mastery && (
          <>
            <p className="kicker">Мастерство оружия: {draft.multi.mastery?.length ?? 0} из {cls.mastery}</p>
            {creationMasteryOptions(draft)
              .map((item) => (
                <Choice key={item.id} id={item.id} name={item.name} hint={MASTERY[item.weapon?.mastery ?? ""]?.name} info={`${item.info} ${MASTERY[item.weapon?.mastery ?? ""]?.info ?? ""}`} short={item.short ?? MASTERY[item.weapon?.mastery ?? ""]?.short} on={(draft.multi.mastery ?? []).includes(item.id)} onPick={() => toggleMulti("mastery", item.id, cls.mastery ?? 0)} />
              ))}
          </>
        )}
        {cls?.expertise && (
          <>
            <p className="kicker">Экспертиза, два навыка которыми уже владеете</p>
            {proficient.map((id) => {
              const skill = SK5.find((item) => item.id === id);
              return (
                <Choice key={id} id={`exp-${id}`} name={skill?.name ?? "неизвестный навык"} info={skill?.info ?? "Навык, которым вы владеете."} short={skill?.short} on={(draft.multi.expertise ?? []).includes(id)} onPick={() => toggleMulti("expertise", id, 2)} />
              );
            })}
          </>
        )}
        <details className="card"><summary>Черты справочника · без добавления</summary>
          {ruSort([...ORIGIN_FEATS, ...GENERAL_FEATS, ...STYLE_FEATS], item => item.name).map(item => <div className="row" key={item.id}>
            <span className="grow">{item.name}<small className="tiny"> · {GENERAL_FEATS.includes(item) ? "с 4-го уровня при доступном выборе" : STYLE_FEATS.includes(item) ? "нужна особенность боевого стиля" : "даётся происхождением или особенностью"}</small></span>
            <Info title={item.name} text={item.info} />
          </div>)}
        </details>
        <CustomFeats draft={draft} update={update} />
      </>
    );
  }
  const ancestry = ANCESTRIES.find((item) => item.id === draft.ancestryId);
  const cls = CL2.find((item) => item.id === draft.classId);
  const ambition = draft.choices.ancestryFeat === "natural-ambition";
  const trained = new Set([...fixedSkills(draft), ...(draft.multi.skills ?? [])]);
  const generalSlot = draft.heritageId === "versatile" || draft.choices.ancestryFeat === "general-training";
  const skillRows = [
    ...SKILL_FEATS.filter((feat) => !GENERAL_FEAT_IDS.has(feat.id)).map((feat) => ({ id: feat.id, name: feat.name, info: feat.info, level: 1 })),
    ...featChoices({ kind: "skill", level: featLevel || undefined }).map((feat) => ({ id: feat.id, name: feat.name, info: "", hint: `Уровень ${feat.level}`, level: feat.level })),
  ];
  const generalRows = [
    ...SKILL_FEATS.filter((feat) => GENERAL_FEAT_IDS.has(feat.id)).map((feat) => ({ id: feat.id, name: feat.name, info: feat.info, level: 1 })),
    { id: "fleet", name: "Быстроногий", info: "Скорость +5 футов.", level: 1 },
    { id: "canny-acumen", name: "Дальновидность", info: "Выбранное испытание или Восприятие становится экспертом, а с 17 уровня — мастером.", level: 1 },
    { id: "breath-control", name: "Контроль дыхания", info: "Вы дольше задерживаете дыхание и легче переносите вдыхаемые угрозы.", level: 1 },
    ...featChoices({ kind: "general", level: featLevel || undefined }).map((feat) => ({ id: feat.id, name: feat.name, info: "", hint: `Уровень ${feat.level}`, level: feat.level })),
  ];
  const ancestrySeen = new Set<string>();
  const heritageFeats = draft.versatileHeritageId
    ? featChoices({ kind: "ancestry", level: featLevel || undefined }).filter((feat) => feat.ancestries.includes(draft.versatileHeritageId))
    : [];
  const ancestryRows = [
    ...(ancestry?.feats ?? []).map((feat) => ({ id: feat.id, name: feat.name, info: feat.info, level: feat.level })),
    ...featChoices({ kind: "ancestry", ancestryId: draft.ancestryId, level: featLevel || undefined }).map((feat) => ({ id: feat.id, name: feat.name, info: "", hint: `Уровень ${feat.level}`, level: feat.level })),
    ...heritageFeats.map((feat) => ({ id: feat.id, name: feat.name, info: "", hint: `Уровень ${feat.level}`, level: feat.level })),
  ].filter((feat) => {
    if (ancestrySeen.has(feat.id)) return false;
    ancestrySeen.add(feat.id);
    return true;
  });
  const classRows = [
    ...(cls?.feats ?? []).map((feat) => ({ id: feat.id, name: feat.name, info: feat.info, level: 1 })),
    ...(cls ? featChoices({ kind: "class", classId: cls.id, level: featLevel || undefined }).map((feat) => ({ id: feat.id, name: feat.name, info: "", hint: `Уровень ${feat.level}`, level: feat.level })) : []),
  ];
  const archetypeRows = featChoices({ kind: "archetype", level: archetypeLevel || undefined }).map((feat) => ({ id: feat.id, name: feat.name, info: "", hint: `Уровень ${feat.level}`, level: feat.level }));
  function mark<T extends { id: string; hint?: string }>(rows: T[]): T[] {
    return rows.map((row) => {
      const line = advisedLine(draft, row.id);
      return line ? { ...row, hint: line } : row;
    });
  }
  function remember(row: { id: string; name: string; info: string }) {
    const indexed = FEAT_BY_ID.get(row.id);
    update({ customFeats: [...draft.customFeats, { name: row.name, info: row.info || (indexed ? featInfo(indexed) : row.name) }] });
  }
  const needSkill = skillFeatAtCreation(draft.classId);
  const needClass = Boolean((cls?.featLevel1 || ambition) && draft.classId !== "custom");
  const focus = !draft.choices.ancestryFeat ? "ancestry" : needSkill && !draft.choices.skillFeat ? "skill" : generalSlot && !draft.choices.generalFeat ? "general" : needClass && !draft.choices.classFeat ? "class" : "";
  const slotTitle = (title: string, id: string | undefined, required: boolean) => {
    const name = id ? FEAT_BY_ID.get(id)?.name : "";
    return name ? `${title} · ${name}` : required ? `${title} · выберите одну` : `${title} · по желанию`;
  };
  return (
    <>
      <FeatAdvise draft={draft} setChoice={setChoice} />
      {draft.heritageId === "skilled" && <p className="tiny">Навык умелого наследия выбирается на шаге наследия.</p>}
      <p className="tiny">Откройте одну строку и выберите черту. Правило откроется по «Подробнее».</p>
      <QuietFold title={slotTitle("Черта народа", draft.choices.ancestryFeat, draft.ancestryId !== "custom")} startOpen={focus === "ancestry"}>
        <PickList
          title="Черта народа"
          testId="feat-picker"
          rows={mark(ancestryRows)}
          selected={draft.choices.ancestryFeat ?? ""}
          level={featLevel}
          onLevel={setFeatLevel}
          onPick={(row) => { if ((row.level ?? 1) <= 1) setChoice("ancestryFeat", row.id); else remember(row); }}
          empty="У этого народа в выбранном уровне нет черты. Поставьте другой уровень."
        />
      </QuietFold>
      {needSkill ? (
        <QuietFold title={slotTitle("Черта навыка", draft.choices.skillFeat, true)} startOpen={focus === "skill"}>
          <PickList
            title="Черта навыка"
            testId="skill-feat-picker"
            rows={mark(skillRows)}
            selected={draft.choices.skillFeat ?? ""}
            level={featLevel}
            onLevel={setFeatLevel}
            note="Если черта серая в коротком списке, не хватает навыка. Остальные черты книги выбираются по имени."
            onPick={(row) => {
              const reason = skillFeatBlock(row.id, trained);
              if (reason) return;
              if ((row.level ?? 1) <= 1) setChoice("skillFeat", row.id);
              else remember(row);
            }}
          />
        </QuietFold>
      ) : (
        <p className="tiny">Черта навыка у этого класса начинается со 2 уровня. На создании её нет.</p>
      )}
      <QuietFold title={slotTitle("Общая черта", draft.choices.generalFeat, generalSlot)} startOpen={focus === "general"}>
        <PickList
          title="Общие черты"
          testId="general-feat-picker"
          rows={mark(generalRows)}
          selected={draft.choices.generalFeat ?? ""}
          level={featLevel}
          onLevel={setFeatLevel}
          note={generalSlot ? "Общий слот открыт." : "Без универсального наследия или «Общей подготовки» общий слот 1 уровня закрыт. Черту всё равно можно записать на лист."}
          onPick={(row) => {
            if (generalSlot && (row.level ?? 1) <= 1) setChoice("generalFeat", row.id);
            else remember(row);
          }}
        />
      </QuietFold>
      <QuietFold title={slotTitle("Черта класса", draft.choices.classFeat, needClass)} startOpen={focus === "class"}>
        <PickList
          title="Черта класса"
          testId="class-feat-picker"
          rows={mark(classRows)}
          selected={draft.choices.classFeat ?? ""}
          level={featLevel}
          onLevel={setFeatLevel}
          note={needClass ? "На 1 уровне этому классу нужна черта класса." : "На 1 уровне отдельный слот класса может быть закрыт. Черты следующих уровней всё равно открыты."}
          empty="На этом уровне у класса нет черты. Выберите другой уровень: список не пустой на тех ступенях, где книга даёт черту."
          onPick={(row) => {
            if ((row.level ?? 1) <= 1 && needClass) setChoice("classFeat", row.id);
            else remember(row);
          }}
        />
      </QuietFold>
      <QuietFold title={slotTitle("Архетипы и посвящения", draft.choices.archetype, false)}>
        <PickList
          title="Архетипы и посвящения"
          testId="archetype-picker"
          rows={mark(archetypeRows)}
          selected={draft.choices.archetype ?? ""}
          level={archetypeLevel}
          onLevel={setArchetypeLevel}
          note="Посвящение обычно берётся со 2 уровня. Здесь его можно выбрать и записать на лист."
          onPick={(row) => { setChoice("archetype", row.id); remember(row); }}
        />
      </QuietFold>
      <CustomFeats draft={draft} update={update} />
    </>
  );
}

function TomePicks({ draft, update }: { draft: Draft; update: (partial: Partial<Draft>) => void }) {
  const picked = draft.multi.tomeSpells ?? [];
  const pool = new Set(tomeSpellOptions(draft).map(row => row.id));
  function toggle(id: string) {
    update({ multi: { ...draft.multi, tomeSpells: picked.includes(id) ? picked.filter(row => row !== id) : [...picked, id] } });
  }
  return <section className="card stack" data-testid="warlock-tome">
    <b>Книга теней</b>
    {[0, 1].map(rank => {
      const count = picked.filter(id => SP5.some(spell => spell.id === id && spell.level === rank)).length;
      const need = rank === 0 ? 3 : 2;
      return <details key={rank} open={count < need}><summary>{rank === 0 ? "Заговоры книги" : "Ритуалы книги"}: {count} из {need}</summary>
        {ruSort(SP5.filter(spell => spell.level === rank && (pool.has(spell.id) || picked.includes(spell.id))), spell => spell.name).map(spell => (
          <Choice key={spell.id} id={`tome-${spell.id}`} name={spell.name} info={spell.info} hint={!pool.has(spell.id) ? "Уже известно из другого источника. Уберите из книги." : undefined}
            on={picked.includes(spell.id)} disabled={!picked.includes(spell.id) && count >= need} onPick={() => toggle(spell.id)} />
        ))}
      </details>;
    })}
  </section>;
}

function MagicPicks({ draft, featId, prefix, setChoice }: { draft: Draft; featId: string; prefix: string; setChoice: (key: string, value: string) => void }) {
  if (!featId.startsWith("magic")) return null;
  const list = featId.endsWith("wizard") ? "wizard" : featId.endsWith("druid") ? "druid" : "cleric";
  const cantrips = SP5.filter((spell) => spell.level === 0 && spell.classes.includes(list));
  const spells = SP5.filter((spell) => spell.level === 1 && spell.classes.includes(list));
  return (
    <div className="card stack">
      <b>Посвящение в магию</b>
      <p className="kicker">Заговоры</p>
      {cantrips.map((spell) => (
        <div key={spell.id} className="row">
          <button type="button" className={`pill ${(draft.choices[`${prefix}c1`] === spell.id || draft.choices[`${prefix}c2`] === spell.id) ? "on" : ""}`} onClick={() => {
            if (!draft.choices[`${prefix}c1`]) setChoice(`${prefix}c1`, spell.id);
            else if (draft.choices[`${prefix}c1`] === spell.id) setChoice(`${prefix}c1`, "");
            else if (!draft.choices[`${prefix}c2`]) setChoice(`${prefix}c2`, spell.id);
            else if (draft.choices[`${prefix}c2`] === spell.id) setChoice(`${prefix}c2`, "");
            else setChoice(`${prefix}c2`, spell.id);
          }}>
            {spell.name}
          </button>
          <Info title={spell.name} text={spell.info} />
        </div>
      ))}
      <p className="kicker">Заклинание 1-го круга</p>
      {spells.map((spell) => (
        <Choice key={spell.id} id={`${prefix}-${spell.id}`} name={spell.name} info={spell.info} short={spell.short} on={draft.choices[`${prefix}Spell`] === spell.id} onPick={() => setChoice(`${prefix}Spell`, spell.id)} />
      ))}
      <AbilityRow label="Характеристика" value={draft.choices[`${prefix}Ability`] ?? ""} allowed={["int", "wis", "cha"]} onPick={(ability) => setChoice(`${prefix}Ability`, ability)} />
    </div>
  );
}

function CustomFeats({ draft, update }: { draft: Draft; update: (partial: Partial<Draft>) => void }) {
  return (
    <div className="card stack">
      <b>Своя черта · запись с мастером игры</b>
      {draft.customFeats.map((feat, index) => (
        <div className="row" key={index}><span className="grow">{feat.name}</span><button type="button" className="btn" onClick={() => update({ customFeats: draft.customFeats.filter((_, i) => i !== index) })} aria-label={`Убрать: ${feat.name}`}>Убрать</button></div>
      ))}
      <FeatForm onAdd={(feat) => {
        if (draft.customFeats.some(row => row.name.trim().toLocaleLowerCase("ru") === feat.name.toLocaleLowerCase("ru"))) return;
        update({ customFeats: [...draft.customFeats, feat] });
      }} />
    </div>
  );
}

function FeatForm({ onAdd }: { onAdd: (feat: { name: string; info: string }) => void }) {
  const [name, setName] = useState("");
  const [info, setInfo] = useState("");
  return (
    <>
      <input placeholder="Название" value={name} onChange={(event) => setName(event.target.value)} />
      <textarea placeholder="Что делает" value={info} onChange={(event) => setInfo(event.target.value)} />
      <button type="button" className="btn" onClick={() => { if (!name.trim()) return; onAdd({ name: name.trim(), info }); setName(""); setInfo(""); }}>
        Добавить черту
      </button>
    </>
  );
}

function GearStep({ draft, update }: { draft: Draft; update: (partial: Partial<Draft>) => void }) {
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(24);
  const edition = draft.system ? resolveEdition(draft.system, draft.edition) : "dnd-2024";
  const legacyDnd = edition === "dnd-2014";
  const shelf = useMemo(() => catalog(draft.system), [draft.system]);
  const noteShelf = useMemo(() => notedGear(draft.system), [draft.system]);
  const needle = query.trim().toLocaleLowerCase("ru");
  const items = useMemo(() => ruSort(shelf.filter((item) => item.name.toLocaleLowerCase("ru").includes(needle)), (item) => item.name), [shelf, needle]);
  const notes = useMemo(() => ruSort(noteShelf.filter((item) => item.name.toLocaleLowerCase("ru").includes(needle)), (item) => item.name), [noteShelf, needle]);
  if (draft.system && !filledEdition(edition) && !legacyDnd) {
    return (
      <>
        <UnfilledNote edition={edition} />
        <Choice id="gold" name="Без лавки другой редакции" info="Снаряжение этого пакета ещё не заведено. Чужой список вещей не предлагается. Свои предметы можно дописать ниже." on={draft.gearMode === "gold" || draft.gearMode === "shop"} onPick={() => update({ gearMode: draft.system === "pf2e" ? "shop" : "gold" })} />
        <CustomItems draft={draft} update={update} />
      </>
    );
  }
  const preview = gearPreview(draft);
  const cls5 = (legacyDnd ? CLASSES_2014 : CL5).find((item) => item.id === draft.classId);
  function buy(id: string, delta: number) {
    const bought = draft.bought.map((row) => ({ ...row }));
    const row = bought.find((item) => item.id === id);
    if (!row && delta > 0) bought.push({ id, qty: 1 });
    else if (row) row.qty += delta;
    update({ bought: bought.filter((item) => item.qty > 0) });
  }
  return (
    <>
      {draft.system === "dnd5e" && cls5 && (
        <>
          {cls5.packages.map((pack) => (
            <Choice key={pack.id} id={pack.id} name={pack.name} hint={`${pack.gp} зм впридачу`} info={pack.items.length ? `Набор класса. Монеты после покупок показывает строка ниже.` : "Вместо вещей класса берёте монеты и докупаете сами."} on={draft.gearMode === pack.id} onPick={() => update({ gearMode: pack.id })} />
          ))}
          <Choice id="gold" name="Только монеты класса" info="Если у класса есть пустой набор, он и так в списке. Эта кнопка оставляет покупки без фиксированного пакета." on={draft.gearMode === "gold"} onPick={() => update({ gearMode: "gold" })} />
          {!legacyDnd && <div className="seg">
            <button type="button" className={`pill ${draft.choices.bgGear !== "gold" ? "on" : ""}`} onClick={() => update({ choices: { ...draft.choices, bgGear: "" } })}>Пакет происхождения</button>
            <button type="button" className={`pill ${draft.choices.bgGear === "gold" ? "on" : ""}`} onClick={() => update({ choices: { ...draft.choices, bgGear: "gold" } })}>50 зм вместо пакета</button>
          </div>}
        </>
      )}
      {draft.system === "pf2e" && (
        <>
          <Choice id="kit" name="Набор класса" hint="Укладывается в 15 зм" info="Готовый комплект класса: доспех, оружие и мелочь. Остаток 15 золотых можно добрать в лавке." on={draft.gearMode === "kit"} onPick={() => update({ gearMode: "kit" })} />
          <Choice id="shop" name="Только лавка" info="Все 15 зм тратите сами. Ниже список открытых предметов." on={draft.gearMode === "shop"} onPick={() => update({ gearMode: "shop" })} />
        </>
      )}
      {draft.classId === "custom" && draft.system === "dnd5e" && draft.gearMode === "" && (
        <button type="button" className="btn" onClick={() => update({ gearMode: "gold" })}>Взять монеты и лавку</button>
      )}
      <p className={preview.ok ? "ok" : "bad"}>{preview.ok ? `Останется ${money(preview.copper)}` : preview.error}</p>
      <input className="search" type="search" placeholder="Найти предмет" value={query} onChange={(event) => { setQuery(event.target.value); setShown(24); }} />
      <p className="tiny">Показано {Math.min(shown, items.length)} из {items.length}</p>
      {items.slice(0, shown).map((item) => {
        const qty = draft.bought.find((row) => row.id === item.id)?.qty ?? 0;
        return (
          <div key={item.id} className="item-row">
            <div>
              <b>{item.name}</b>
              <span className="tiny">{money(item.costCp)} · {item.weight} {draft.system === "pf2e" ? "об." : "фнт"}</span>
            </div>
            <Info title={item.name} text={item.info} />
            <div className="stepper">
              <button type="button" onClick={() => buy(item.id, -1)}>−</button>
              <span>{qty}</span>
              <button type="button" onClick={() => buy(item.id, 1)}>+</button>
            </div>
          </div>
        );
      })}
      {shown < items.length && (
        <button type="button" className="btn" data-testid="gear-more" onClick={() => setShown((value) => value + 24)}>
          Показать ещё
        </button>
      )}
      <details className="card">
        <summary>Без цены в поле, {notes.length}</summary>
        <div className="stack">
          {notes.slice(0, shown).map((item) => (
            <div key={item.id} className="item-row">
              <div>
                <b>{item.name}</b>
                <span className="tiny">Цены в поле нет, в бюджет лавки не входит</span>
              </div>
              <Info title={item.name} text={item.info} />
              <button type="button" className="btn" onClick={() => update({ customItems: [...draft.customItems, { name: item.name, weight: "1", qty: "1", kind: "gear" }] })}>На лист</button>
            </div>
          ))}
        </div>
      </details>
      <CustomItems draft={draft} update={update} />
    </>
  );
}

function CustomItems({ draft, update }: { draft: Draft; update: (partial: Partial<Draft>) => void }) {
  const [name, setName] = useState("");
  const [weight, setWeight] = useState("1");
  const [qty, setQty] = useState("1");
  return (
    <div className="card stack">
      <b>Свой предмет</b>
      <input placeholder="Название" value={name} onChange={(event) => setName(event.target.value)} />
      <div className="grid-2">
        <input inputMode="decimal" value={weight} onChange={(event) => setWeight(event.target.value)} />
        <input inputMode="numeric" value={qty} onChange={(event) => setQty(event.target.value)} />
      </div>
      <button type="button" className="btn" onClick={() => {
        if (!name.trim()) return;
        update({ customItems: [...draft.customItems, { name: name.trim(), weight, qty, kind: "gear" }] });
        setName("");
      }}>
        Положить в сумку
      </button>
    </div>
  );
}

function SpellStep({ draft, update }: { draft: Draft; update: (partial: Partial<Draft>) => void }) {
  const edition = draft.system ? resolveEdition(draft.system, draft.edition) : "dnd-2024";
  const budget = spellBudget(draft);
  const [name, setName] = useState("");
  const [level, setLevel] = useState("0");
  const [info, setInfo] = useState("");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(24);
  const [rank, setRank] = useState(-1);
  const tradition = creationSpellTradition(draft);
  const unfilled = draft.system ? !filledEdition(edition) && edition !== "dnd-2014" : false;
  const selection = useMemo(() => creationSpellSelection(draft), [draft]);
  const { options: spells, cantrips, leveled, prepared, invalid } = selection;
  const queryText = query.trim().toLocaleLowerCase("ru");
  const matches = ruSort(spells.filter(spell => (rank < 0 || spell.level === rank) && spell.name.toLocaleLowerCase("ru").includes(queryText)), spell => spell.name);
  const visible = matches.slice(0, shown);
  const granted = SP5.filter(spell => dndGrantedSpellIds(draft).includes(spell.id));
  const picked = spells.filter(spell => draft.knownSpells.includes(spell.id) || draft.preparedSpells.includes(spell.id));
  const spellList = (id: string) => spells.find(spell => spell.id === id)?.level === 1 && budget?.kind === "prepared" ? "preparedSpells" : "knownSpells";
  const select = (id: string, list: "knownSpells" | "preparedSpells" = spellList(id)) => update(toggleCreationSpell(draft, list, id));
  return (
    <>
      {unfilled && <UnfilledNote edition={edition} />}
      <p className="tiny">В этом шаге только доступные заклинания из проверенного стартового списка. Другие круги, заклинания и ритуалы можно <a href="#/library">посмотреть в справочнике</a>.</p>
      {budget && (
        <p className="lead" data-testid="spell-selection-count">
          {budget.cantrips > 0 && `Заговоры класса: ${cantrips} из ${budget.cantrips}. `}
          {budget.kind === "book" ? `В книге: ${leveled}, нужно не меньше ${budget.known}. ` : budget.kind === "prepared" ? "" : `Заклинания 1-го круга: ${leveled} из ${budget.known}. `}
          {(budget.kind === "prepared" || budget.kind === "book") && `Подготовлено: ${prepared} из ${budget.prepare}. `}
          {draft.system === "pf2e" && TRADITION_NAME[tradition] ? `Традиция: ${TRADITION_NAME[tradition]}.` : ""}
        </p>
      )}
      {granted.length > 0 && <div className="card"><b>Дано особенностями · отдельно от выбора класса</b><p>{granted.map(row => row.name).join(", ")}</p></div>}
      {invalid.length > 0 && <section className="card stack" aria-label="Недоступные выборы" data-testid="unavailable-spell-picks">
        <b>Недоступные записи в черновике</b>
        {invalid.map(row => <div key={row.id} className="row"><span className="grow">{row.name === "запись из справочника" ? rulesCatalog().find(entry => entry.edition === edition && entry.localId === row.id)?.name ?? row.name : row.name}</span>
          <button type="button" className="btn" onClick={() => update({ knownSpells: draft.knownSpells.filter(id => id !== row.id), preparedSpells: draft.preparedSpells.filter(id => id !== row.id) })}>Убрать</button></div>)}
      </section>}
      {picked.length > 0 && <details className="card"><summary>Выбранное · {picked.length}</summary>{picked.map(spell => <div key={spell.id} className="row"><span className="grow">{spell.name}</span>
        <button type="button" className="btn" onClick={() => select(spell.id, draft.knownSpells.includes(spell.id) ? "knownSpells" : "preparedSpells")}>Убрать</button></div>)}</details>}
      <Advise items={spells.filter(spell => !creationSpellBlock(draft, spell.id, spellList(spell.id), selection))} advice={draft.system ? spellAdvice(draft.system) : []} onPick={id => select(id)} />
      <input className="search" type="search" placeholder="Найти заклинание или ритуал" value={query} onChange={(event) => { setQuery(event.target.value); setShown(24); }} />
      <label className="field">
        <span>Круг</span>
        <select value={rank} onChange={(event) => { setRank(Number(event.target.value)); setShown(24); }}>
          <option value={-1}>Все круги</option>
          {budget?.cantrips ? <option value={0}>Заговоры</option> : null}
          <option value={1}>1-й круг</option>
        </select>
      </label>
      <p className="tiny" data-testid="spell-picker">Показано {visible.length} из {matches.length}</p>
      {!visible.length && <p className="tiny">По этому запросу нет доступных заклинаний.</p>}
      {visible.map((spell) => {
        const list = spellList(spell.id);
        const chosen = draft[list].includes(spell.id);
        const block = creationSpellBlock(draft, spell.id, list, selection);
        const showPrepare = spell.level > 0 && budget?.kind === "book";
        const prepareBlock = showPrepare ? creationSpellBlock(draft, spell.id, "preparedSpells", selection) : null;
        return <div key={spell.id} className="spell-row">
          <div>
            <b>{spell.name}</b>
            <span className="tiny">{spell.level === 0 ? "заговор" : `${spell.level} круг`}</span>
            {block && <span className="tiny">{block}</span>}
          </div>
          <Info title={spell.name} text={spell.info} />
          <div className="wrap">
            <button type="button" className={`pill ${chosen ? "on" : ""}`} data-testid={`spell-${spell.id}`} aria-pressed={chosen} disabled={!!block} onClick={() => select(spell.id, list)}>
              {list === "preparedSpells" ? (chosen ? "Готово" : "Подготовить") : showPrepare ? (chosen ? "В книге" : "Записать") : chosen ? "Выбрано" : "Выбрать"}
            </button>
            {showPrepare && (
              <button type="button" className={`pill ${draft.preparedSpells.includes(spell.id) ? "on" : ""}`} data-testid={`prep-${spell.id}`} aria-pressed={draft.preparedSpells.includes(spell.id)} disabled={!!prepareBlock} title={prepareBlock ?? undefined} onClick={() => select(spell.id, "preparedSpells")}>
                {draft.preparedSpells.includes(spell.id) ? "Готово" : "Подготовить"}
              </button>
            )}
          </div>
        </div>;
      })}
      {shown < matches.length && (
        <button type="button" className="btn" onClick={() => setShown((value) => value + 24)}>Показать ещё</button>
      )}
      {draft.classId === "custom" && <div className="card stack">
        <b>Своё заклинание</b>
        <input placeholder="Название" value={name} onChange={(event) => setName(event.target.value)} />
        <label className="field"><span>Круг</span><select value={level} onChange={(event) => setLevel(event.target.value)}><option value="0">Заговор</option><option value="1">1-й круг</option></select></label>
        <textarea placeholder="Что делает" value={info} onChange={(event) => setInfo(event.target.value)} />
        <button type="button" className="btn" onClick={() => {
          if (!name.trim()) return;
          update({ customSpells: [...draft.customSpells, { name: name.trim(), level, info }] });
          setName("");
          setInfo("");
        }}>
          Добавить
        </button>
      </div>}
    </>
  );
}

function ReviewStep({ draft, update, error }: { draft: Draft; update: (partial: Partial<Draft>) => void; error: string }) {
  const scored = scoresOf(draft);
  const summary = reviewSummary(draft);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  return (
    <>
      <div className="card hero-card">
        <label className="avatar-btn">
          {draft.photo ? <img src={draft.photo} alt="" /> : <span>+</span>}
          <input hidden type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0]; if (file) setPhotoFile(file); }} />
        </label>
        {photoFile && (
          <CropDialog
            file={photoFile}
            onCancel={() => setPhotoFile(null)}
            onSave={(photo, photoOriginal) => { update({ photo, photoOriginal }); setPhotoFile(null); }}
          />
        )}
        <div>
          <b>{draft.name || "Без имени"}</b>
          <p className="tiny">Фото сжимается и остаётся в памяти телефона. В сеть оно не уходит.</p>
        </div>
      </div>
      <div className="card stack">
        <label className="field">
          <span>Собрать сразу до уровня</span>
          <input data-testid="build-level" type="number" min={1} max={20} value={draft.choices.buildLevel || "1"} onChange={(event) => update({ choices: { ...draft.choices, buildLevel: String(Math.max(1, Math.min(20, Number(event.target.value) || 1))) } })} />
        </label>
        {draft.system === "pf2e" && (
          <button type="button" className={`pill ${draft.choices.freeArchetype === "yes" ? "on" : ""}`} data-testid="free-archetype" onClick={() => update({ choices: { ...draft.choices, freeArchetype: draft.choices.freeArchetype === "yes" ? "" : "yes" } })}>
            Свободный архетип {draft.choices.freeArchetype === "yes" ? "включён" : "выключен"}
          </button>
        )}
        <p className="tiny">Уровень 1 собирается здесь. Остальные слоты закрываются в разделе «Развитие».</p>
      </div>
      <div className="card" data-testid="review-summary">
        <p data-testid="review-edition">{summary.heading}</p>
        <p className="tiny">Готовый лист не называется полностью проверенным: черта без расчёта в развитии всё ещё требует руки.</p>
        <p data-testid="review-ancestry">{summary.ancestry}</p>
        <p data-testid="review-background">{summary.background}</p>
        <p data-testid="review-class">{summary.className}</p>
        {scored.ok && <p data-testid="review-ability-totals">{ABILITIES.map((ability) => {
          const base = draft.scores[ability], value = scored.scores[ability];
          const from = draft.system === "dnd5e" && resolveEdition("dnd5e", draft.edition) === "dnd-2014" ? "народа" : "происхождения";
          return draft.system === "dnd5e" && value > base ? `${ABILITY_SHORT[ability]} ${base} + ${value - base} от ${from} = ${value}` : `${ABILITY_SHORT[ability]} ${value}`;
        }).join(" · ")}</p>}
      </div>
      {error && <p className="warn">{error}</p>}
    </>
  );
}

function AbilityRow({
  label,
  value,
  onPick,
  allowed,
  blocked,
  marks,
}: {
  label: string;
  value: string;
  onPick: (ability: Ability) => void;
  allowed?: Ability[];
  blocked?: Ability[];
  marks?: Ability[];
}) {
  const list = (allowed ?? ABILITIES).filter((ability) => !blocked?.includes(ability));
  return (
    <div>
      <p className="kicker">{label}</p>
      <div className="ability-picks">
        {list.map((ability) => (
          <button key={ability} type="button" aria-pressed={value === ability} title={marks?.includes(ability) ? "Рекомендовано для класса" : ABILITY_INFO[ability]} className={`ability-pick ${value === ability ? "on" : ""} ${marks?.includes(ability) ? "recommended" : ""}`} data-testid={`abs-${label}-${ability}`} onClick={() => onPick(ability)}>
            {ABILITY_NAME[ability]}
          </button>
        ))}
      </div>
    </div>
  );
}

function MultiAbilities({ group, label, picked, max, onToggle, marks }: { group: string; label: string; picked: string[]; max: number; onToggle: (ability: Ability) => void; marks?: Ability[] }) {
  return (
    <div>
      <p className="kicker">{label}: {picked.length} из {max}</p>
      <div className="ability-picks">
        {ABILITIES.map((ability) => (
          <button key={ability} type="button" aria-pressed={picked.includes(ability)} title={marks?.includes(ability) ? "Рекомендовано для класса" : ABILITY_INFO[ability]} className={`ability-pick ${picked.includes(ability) ? "on" : ""} ${marks?.includes(ability) ? "recommended" : ""}`} data-testid={`multi-${group}-${ability}`} onClick={() => onToggle(ability)}>
            {ABILITY_NAME[ability]}
          </button>
        ))}
      </div>
    </div>
  );
}
