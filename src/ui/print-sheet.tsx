import { buildPrintSheet } from "../print/sheet";
import type { Character } from "../types";

export function PrintSheet({ character }: { character: Character }) {
  const sheet = buildPrintSheet(character);
  return (
    <article className="print-sheet" lang="ru" data-testid="print-sheet" aria-hidden="true">
      <header className="print-head print-block">
        {sheet.portrait ? <img className="print-portrait" src={sheet.portrait} alt="Портрет" /> : null}
        <div>
          <p className="print-kicker">{sheet.game}</p>
          <h1>{sheet.name}</h1>
          <p>Игрок: {sheet.player}</p>
          <p>Уровень {sheet.level}</p>
        </div>
      </header>

      <section className="print-identity print-block">
        {sheet.identity.map((row) => (
          <p key={row.label}><b>{row.label}.</b> {row.value}</p>
        ))}
      </section>

      <section className="print-block">
        <h2>Характеристики</h2>
        <div className="print-abilities">
          {sheet.abilities.map((row) => (
            <div key={row.name}>
              <span>{row.name}</span>
              <b>{row.bonus}</b>
              <small>значение {row.score}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="print-vitals print-block">
        {sheet.vitals.map((row) => (
          <p key={row.label}><b>{row.label}</b> {row.value}</p>
        ))}
      </section>

      <section className="print-block">
        <h2>Спасброски</h2>
        <div className="print-inline">
          {sheet.saves.map((row) => (
            <p key={row.name}><b>{row.name}</b> {row.bonus}{row.note ? ` ${row.note}` : ""}</p>
          ))}
        </div>
      </section>

      <section className="print-flow">
        <h2>Навыки</h2>
        <div className="print-skills">
          {sheet.skills.map((row) => (
            <p key={row.name}><b>{row.name}</b> {row.bonus}{row.note ? ` ${row.note}` : ""}</p>
          ))}
        </div>
      </section>

      <section className="print-flow">
        <h2>Удары</h2>
        {sheet.attacks.length === 0 ? <p>Оружия в сумке нет.</p> : sheet.attacks.map((row, index) => (
          <p key={`${row.name}-${index}`} className="print-attack">
            <b>{row.name}</b> {row.bonus} · {row.damage}{row.note ? ` · ${row.note}` : ""}
          </p>
        ))}
      </section>

      <section className="print-flow">
        <h2>Заклинания</h2>
        {sheet.magic.summary ? <p>{sheet.magic.summary}</p> : null}
        {sheet.magic.groups.map((group) => (
          <p key={group.label}><b>{group.label}.</b> {group.names}</p>
        ))}
      </section>

      <section className="print-flow">
        <h2>Черты и умения</h2>
        <p>{sheet.feats}</p>
      </section>

      <section className="print-block">
        <h2>Снаряжение</h2>
        <p>{sheet.gear.join(". ")}</p>
      </section>

      {sheet.notes ? (
        <section className="print-flow">
          <h2>Заметки</h2>
          <p>{sheet.notes}</p>
        </section>
      ) : null}
    </article>
  );
}
