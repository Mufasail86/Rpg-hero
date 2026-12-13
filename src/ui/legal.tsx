import { lazy, Suspense, useState, type ReactNode } from "react";
import { PAIZO_TRADEMARK, SRD_2014_NOTICE, SRD_2024_NOTICE } from "../data/license-notices";

const PaizoSourceList = lazy(() => import("./legal-sources").then((mod) => ({ default: mod.PaizoSourceList })));
const OglLicenseText = lazy(() => import("./legal-ogl").then((mod) => ({ default: mod.OglLicenseText })));

function Fold({ summary, children }: { summary: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="legal-fold"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>{summary}</summary>
      {open ? <Suspense fallback={<p className="tiny">Открываем текст…</p>}>{children}</Suspense> : null}
    </details>
  );
}

export function LegalText() {
  return (
    <div className="stack">
      <section className="card">
        <h2>Откуда правила</h2>
        <p className="prose">
          В приложении свой короткий русский пересказ открытых правил: числа, проверки и шаги. Абзацы книг, чужие переводы, карты и рисунки издателей сюда не копировались. Английские абзацы ниже оставлены, потому что так требует лицензия.
        </p>
      </section>
      <section className="card">
        <h2>D&D</h2>
        <p className="prose">
          Правила 2024 года взяты из открытого справочника 5.2.1. Правила 2014 года лежат отдельно и взяты из выпуска открытого справочника 5.1 по лицензии Creative Commons Attribution 4.0. Для справочника 5.1 эта сборка не использует Open Game License. Закрытые главы книги игрока и миры в правила не входят: на экране преданий только свой короткий пересказ и ссылка.
        </p>
        <details className="legal-fold">
          <summary>Текст пометки CC-BY-4.0</summary>
          <p className="tiny">Формулировка задана лицензией и остаётся на английском.</p>
          <p className="prose">{SRD_2024_NOTICE}</p>
          <p className="prose">{SRD_2014_NOTICE}</p>
        </details>
      </section>
      <section className="card">
        <h2>Pathfinder</h2>
        <p className="prose">
          Ремастер взят из публикаций Paizo по лицензии ORC. Правила до ремастера лежат отдельно, по лицензии OGL 1.0a, и в конструктор ремастера не подмешиваются. Имена стран и божеств стоят только на экране преданий, по политике сообщества, и в формулы листа не входят.
        </p>
        <p className="prose">{PAIZO_TRADEMARK}</p>
        <Fold summary="Список книг Paizo и строки прав">
          <PaizoSourceList />
        </Fold>
        <Fold summary="Полный текст лицензии OGL 1.0a">
          <OglLicenseText />
        </Fold>
      </section>
      <section className="card">
        <h2>Своя запись</h2>
        <p className="prose">
          Пункт «Своя запись» ничего не берёт из чужих книг. Текст, который вы туда вписываете, хранится только на этом телефоне, пока вы сами не выгрузите файл.
        </p>
      </section>
    </div>
  );
}
