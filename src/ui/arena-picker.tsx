import { useMemo, useState } from "react";
import { arenaRoster, challengeLabel, FOE_LIMIT, type ArenaBand, type ArenaEdition } from "../play/arena-foes";

const kindLabel = (kind: string) => kind.charAt(0).toLocaleUpperCase("ru") + kind.slice(1);

const BANDS: { id: "все" | ArenaBand; name: string }[] = [
  { id: "все", name: "Любая сила" },
  { id: "слабая", name: "Слабая" },
  { id: "средняя", name: "Средняя" },
  { id: "сильная", name: "Сильная" },
];

export function ArenaFoePicker({ edition, foes, onChange }: { edition: ArenaEdition; foes: string[]; onChange: (ids: string[]) => void }) {
  const roster = useMemo(() => arenaRoster(edition), [edition]);
  const [band, setBand] = useState<(typeof BANDS)[number]["id"]>("все");
  const [kind, setKind] = useState("все");
  const kinds = useMemo(() => [...new Set(roster.map(row => row.kind))].sort((a, b) => a.localeCompare(b, "ru")), [roster]);
  const shown = roster.filter(row => (band === "все" || row.band === band) && (kind === "все" || row.kind === kind));
  const full = foes.length >= FOE_LIMIT;
  return <section className="arena-foe-picker" data-testid="arena-foe-picker">
    <h2>Существа из открытого справочника</h2>
    <p className="tiny">Слабая сила — ниже первого. Средняя — первый и второй. Сильная — с третьего по пятый. Можно выставить до четырёх, в том числе одинаковых. Числа защиты, хитов и удара берутся из справочника и не зависят от сложности учебного стража.</p>
    <div className="arena-foe-filters">
      <label className="field"><span>Сила</span><select data-testid="arena-foe-band" value={band} onChange={event => setBand(event.target.value as typeof band)}>{BANDS.map(row => <option value={row.id} key={row.id}>{row.name}</option>)}</select></label>
      <label className="field"><span>Вид</span><select data-testid="arena-foe-kind" value={kind} onChange={event => setKind(event.target.value)}><option value="все">Любой вид</option>{kinds.map(row => <option value={row} key={row}>{kindLabel(row)}</option>)}</select></label>
    </div>
    {foes.length > 0 && <div className="arena-foe-picked" data-testid="arena-foe-picked">{foes.map((id, index) => {
      const foe = roster.find(row => row.id === id);
      return <button type="button" className="btn" key={`${id}-${index}`} onClick={() => onChange(foes.filter((_, at) => at !== index))}>{foe ? `${foe.name}, убрать` : "Убрать"}</button>;
    })}</div>}
    <div className="arena-foe-list">
      {shown.map(row => <div className="arena-foe-row" key={row.id}><div><b>{row.name}</b><small>{kindLabel(row.kind)} · {challengeLabel(row, edition)} · защита {row.ac} · хиты {row.hp}</small></div><button type="button" className="btn" data-testid={`arena-foe-add-${row.id}`} disabled={full} onClick={() => onChange([...foes, row.id])}>Добавить</button></div>)}
      {shown.length === 0 && <p>В этом сочетании никого нет. Смените силу или вид.</p>}
    </div>
  </section>;
}
