import { useState } from "react";
import {
  applyGuidedLevel,
  answersReady,
  levelSummary,
  planLevelUp,
  type ChoiceOption,
  type LevelAnswers,
  type LevelChoice,
  type LevelPlan,
} from "../levelup";
import type { Character } from "../types";
import { fmt } from "../types";
import { go } from "./common";

export function LevelUpPage({ character, onChange }: { character: Character; onChange: (next: Character) => void }) {
  const plan = planLevelUp(character);
  if (plan.blocked) {
    return (
      <section className="card stack" data-testid="level-up-wizard">
        <h2>Повышение уровня</h2>
        <p>{plan.blocked}</p>
        <button type="button" className="btn" onClick={() => go(`#/c/${character.id}`)}>К листу</button>
      </section>
    );
  }
  return (
    <LevelUpWizard
      plan={plan}
      onCancel={() => go(`#/c/${character.id}`)}
      onConfirm={(answers) => {
        onChange(applyGuidedLevel(character, answers));
        go(`#/c/${character.id}`);
      }}
      summaryFor={(answers) => levelSummary(character, applyGuidedLevel(character, answers))}
    />
  );
}

export function LevelUpWizard({
  plan,
  onCancel,
  onConfirm,
  summaryFor,
}: {
  plan: LevelPlan;
  onCancel: () => void;
  onConfirm: (answers: LevelAnswers) => void;
  summaryFor: (answers: LevelAnswers) => string[];
}) {
  const steps = ["gains", ...(plan.hp ? ["hp"] : []), ...plan.choices.map((choice) => choice.id), "summary"];
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<LevelAnswers>({ hpMode: "average", hpRoll: plan.hp?.averageFace ?? 1, picks: {} });
  const key = steps[step] ?? "summary";
  const choice = plan.choices.find((row) => row.id === key);
  const ready = key === "gains" ? true : key === "hp" ? hpReady(plan, answers) : choice ? choiceReady(choice, answers) : answersReady(plan, answers);
  const last = step === steps.length - 1;

  function setPick(id: string, index: number, value: string) {
    const choiceRow = plan.choices.find((row) => row.id === id);
    const count = choiceRow?.count ?? 1;
    const current = answers.picks[id] ?? Array.from({ length: count }, () => "");
    const next = current.slice(0, count);
    while (next.length < count) next.push("");
    next[index] = value;
    setAnswers({ ...answers, picks: { ...answers.picks, [id]: next } });
  }

  return (
    <section className="card stack level-up-wizard" data-testid="level-up-wizard">
      <p className="kicker">Шаг {step + 1} из {steps.length}</p>
      <h2>{last ? "Проверьте и запишите" : key === "gains" ? `С ${plan.next - 1} на ${plan.next} уровень` : key === "hp" ? "Хиты" : choice?.title}</h2>
      {key === "gains" && (
        <div className="stack" data-testid="level-up-gains">
          <p>{plan.intro}</p>
          <ul className="level-up-gains">
            {plan.gains.map((gain) => (
              <li key={`${gain.title}:${gain.detail}`}>
                <b>{gain.title}</b>
                {gain.detail && (
                  <details>
                    <summary>Подробнее</summary>
                    <p>{gain.detail}</p>
                  </details>
                )}
              </li>
            ))}
          </ul>
          {plan.choices.length === 0 && !plan.hp && <p>На этом уровне выбирать нечего. Лист сам прибавит то, что приходит без выбора.</p>}
        </div>
      )}
      {key === "hp" && plan.hp && (
        <HpStep plan={plan} answers={answers} onChange={setAnswers} />
      )}
      {choice && <ChoiceStep key={choice.id} choice={choice} picks={answers.picks[choice.id] ?? []} onPick={(index, value) => setPick(choice.id, index, value)} />}
      {last && (
        <div className="stack" data-testid="level-up-summary">
          <ul className="level-up-gains">
            {summaryFor(answers).map((line) => <li key={line}>{line}</li>)}
          </ul>
          <p className="tiny">Пока не нажмёте «Записать», лист не изменится.</p>
        </div>
      )}
      <div className="level-up-nav">
        <button type="button" className="btn" data-testid="level-up-back" disabled={step === 0} onClick={() => setStep((value) => Math.max(0, value - 1))}>Назад</button>
        {last ? (
          <button type="button" className="btn primary" data-testid="level-up-confirm" disabled={!ready} onClick={() => onConfirm(answers)}>Записать уровень</button>
        ) : (
          <button type="button" className="btn primary" data-testid="level-up-next" disabled={!ready} onClick={() => setStep((value) => value + 1)}>Дальше</button>
        )}
      </div>
      <button type="button" className="text-btn" data-testid="level-up-cancel" onClick={onCancel}>Отмена, ничего не менять</button>
    </section>
  );
}

function hpReady(plan: LevelPlan, answers: LevelAnswers): boolean {
  if (!plan.hp) return true;
  if (answers.hpMode === "average") return true;
  return Number.isInteger(answers.hpRoll) && answers.hpRoll >= 1 && answers.hpRoll <= plan.hp.die;
}

function choiceReady(choice: LevelChoice, answers: LevelAnswers): boolean {
  const picks = answers.picks[choice.id] ?? [];
  if (picks.length !== choice.count) return false;
  const used = new Set<string>();
  return picks.every((pick) => {
    if (pick.startsWith("своё:")) return pick.slice("своё:".length).trim().length > 0;
    if (!choice.options.some((option) => option.id === pick)) return false;
    if (!choice.repeat && used.has(pick)) return false;
    used.add(pick);
    return true;
  });
}

function HpStep({ plan, answers, onChange }: { plan: LevelPlan; answers: LevelAnswers; onChange: (next: LevelAnswers) => void }) {
  const hp = plan.hp;
  if (!hp) return null;
  return (
    <div className="stack" data-testid="level-up-hp">
      <p>К кости прибавляется Телосложение {fmt(hp.con)}. Меньше 1 хита уровень не даёт.</p>
      <div className="seg">
        <button type="button" className={`pill ${answers.hpMode === "average" ? "on" : ""}`} onClick={() => onChange({ ...answers, hpMode: "average" })}>
          Среднее, {hp.averageGain} хитов
        </button>
        <button type="button" className={`pill ${answers.hpMode === "roll" ? "on" : ""}`} onClick={() => onChange({ ...answers, hpMode: "roll" })}>
          Свой бросок к{hp.die}
        </button>
      </div>
      {answers.hpMode === "roll" && (
        <label className="field">
          <span>Сколько выпало на кости, без Телосложения</span>
          <input
            inputMode="numeric"
            data-testid="level-up-roll"
            value={answers.hpRoll}
            onChange={(event) => onChange({ ...answers, hpRoll: Number(event.target.value) })}
          />
        </label>
      )}
      <details>
        <summary>Подробнее</summary>
        <p>Среднее для кости к{hp.die} — это {hp.averageFace}. Телосложение {fmt(hp.con)} прибавляется и к среднему, и к броску.</p>
      </details>
    </div>
  );
}

function emptySlot(rows: string[], id: string): number {
  const own = rows.indexOf(id);
  if (own >= 0) return own;
  const blank = rows.indexOf("");
  return blank >= 0 ? blank : 0;
}

function ChoiceStep({ choice, picks, onPick }: { choice: LevelChoice; picks: string[]; onPick: (index: number, value: string) => void }) {
  const rows = Array.from({ length: choice.count }, (_, index) => picks[index] ?? "");
  return (
    <div className="stack" data-testid={`level-up-choice-${choice.id}`}>
      <p>{choice.hint}</p>
      {choice.suggestions.length > 0 && (
        <div className="stack">
          <p className="kicker">С чего начать</p>
          {choice.suggestions.map((tip) => (
            <button key={tip.id} type="button" className={`advise-row ${rows.includes(tip.id) ? "on" : ""}`} onClick={() => onPick(emptySlot(rows, tip.id), tip.id)}>
              <b>{tip.name}</b>
              <small>{tip.reason}</small>
            </button>
          ))}
        </div>
      )}
      {rows.map((value, index) => (
        <PickRow key={`${choice.id}-${index}`} choice={choice} index={index} value={value} taken={choice.repeat ? [] : rows.filter((_, rowIndex) => rowIndex !== index)} onPick={onPick} />
      ))}
    </div>
  );
}

function PickRow({
  choice,
  index,
  value,
  taken,
  onPick,
}: {
  choice: LevelChoice;
  index: number;
  value: string;
  taken: string[];
  onPick: (index: number, value: string) => void;
}) {
  const [query, setQuery] = useState("");
  const manual = value.startsWith("своё:");
  const typed = manual ? value.slice("своё:".length) : "";
  const options = choice.options.filter((option) => option.id === value || !taken.includes(option.id));
  const shown = options.filter((option) => !query.trim() || option.name.toLocaleLowerCase("ru").includes(query.trim().toLocaleLowerCase("ru")));
  const selected = choice.options.find((option) => option.id === value);
  return (
    <div className="stack">
      {choice.count > 1 && <p className="kicker">{index + 1} из {choice.count}</p>}
      {choice.options.length > 8 && (
        <label className="field">
          <span>Найти</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
      )}
      {shown.length > 0 && shown.length <= 8 && (
        <div className="stack">
          {shown.map((option) => (
            <OptionButton key={option.id} option={option} pressed={value === option.id} onPick={() => onPick(index, option.id)} />
          ))}
        </div>
      )}
      {shown.length > 8 && (
        <label className="field">
          <span>Вариант</span>
          <select aria-label={choice.title} value={manual ? "" : value} onChange={(event) => onPick(index, event.target.value)}>
            <option value="">Не выбрано</option>
            {shown.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
          </select>
        </label>
      )}
      {selected?.detail && (
        <details>
          <summary>Подробнее</summary>
          <p>{selected.detail}</p>
        </details>
      )}
      {choice.manual && (
        <label className="field">
          <span>{choice.options.length ? "Или напишите своё название" : "Название своими словами"}</span>
          <input
            value={typed}
            data-testid={`level-up-manual-${choice.id}`}
            onChange={(event) => onPick(index, event.target.value.trim() ? `своё:${event.target.value}` : "")}
          />
        </label>
      )}
      {!choice.options.length && !choice.manual && <p>Для этого шага нет открытого списка.</p>}
    </div>
  );
}

function OptionButton({ option, pressed, onPick }: { option: ChoiceOption; pressed: boolean; onPick: () => void }) {
  return (
    <button type="button" className={`advise-row ${pressed ? "on" : ""}`} aria-pressed={pressed} onClick={onPick}>
      <b>{option.name}{pressed ? " · выбрано" : ""}</b>
    </button>
  );
}
