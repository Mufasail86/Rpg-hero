import { ORC_ATTRIBUTION, ORC_NOTICE, PAIZO_TRADEMARK } from "../data/license-notices";
import { PAIZO_SOURCES, type PaizoSource } from "../data/paizo-sources";

const GROUPS: { id: PaizoSource["group"]; title: string; lead: string }[] = [
  {
    id: "rules",
    title: "Книги правил ремастера",
    lead: "Открытые правила ремастера. Официальное название оставлено как в издании. Строка прав открывается у каждой книги.",
  },
  {
    id: "story",
    title: "Приключения и короткие публикации ремастера",
    lead: "Из этих выпусков в данные попали отдельные открытые правила: черты, заклинания или снаряжение. Сюжет, имена сеттинга и рисунки не копировались.",
  },
  {
    id: "legacy",
    title: "Книги до ремастера",
    lead: "Эти три книги вышли по Open Game License 1.0a. На лицензию ORC они не переносились и с ремастером не смешиваются. Полный текст лицензии и раздел 15 — в блоке ниже.",
  },
];

function ruPublications(count: number): string {
  const tail = count % 10;
  const hundred = count % 100;
  if (tail === 1 && hundred !== 11) return `${count} публикация`;
  if (tail >= 2 && tail <= 4 && (hundred < 12 || hundred > 14)) return `${count} публикации`;
  return `${count} публикаций`;
}

export function PaizoSourceList() {
  const orc = PAIZO_SOURCES.filter((source) => source.license === "orc");
  const ogl = PAIZO_SOURCES.length - orc.length;
  return (
    <div className="stack">
      <p className="prose">{ORC_NOTICE}</p>
      <p className="prose">{ORC_ATTRIBUTION}</p>
      <p className="prose">{PAIZO_TRADEMARK}</p>
      <p className="tiny">В данных {ruPublications(PAIZO_SOURCES.length)} Paizo: {orc.length} по лицензии ORC и {ogl} по лицензии OGL 1.0a.</p>
      {GROUPS.map((group) => {
        const books = PAIZO_SOURCES.filter((source) => source.group === group.id);
        return (
          <section key={group.id} className="stack">
            <h3 className="legal-group">{group.title}</h3>
            <p className="tiny">{group.lead}</p>
            {books.map((source) => (
              <details key={source.title} className="legal-book">
                <summary>{source.title}</summary>
                <p className="prose">{source.notice}</p>
              </details>
            ))}
          </section>
        );
      })}
    </div>
  );
}
