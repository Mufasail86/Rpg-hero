import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { guardCharacter } from "../dnd/guard";
import { artefolCharacter } from "../pf2e/artefol";
import { HeroCarry, SharePreview } from "./share";

describe("экран переноса", () => {
  it("показывает файл и ссылку без внутреннего номера", () => {
    const hero = guardCharacter();
    const html = renderToStaticMarkup(<HeroCarry character={hero} />);
    expect(html).toContain("Скачать файл");
    expect(html).toContain("Скопировать ссылку на героя");
    expect(html).not.toContain(hero.id);
    expect(html).not.toContain("dnd5e");
  });

  it("называет редакцию по-русски и не сохраняет героя само", () => {
    const modern = guardCharacter();
    const legacy = { ...modern, rules: { edition: "dnd-2014" as const, sources: ["srd-5.1"], houseRules: "" } };
    const pathfinder = artefolCharacter();
    const modernHtml = renderToStaticMarkup(<SharePreview character={modern} leftOut={["портрет"]} clash={false} saved={false} onSave={() => {}} onOpen={() => {}} onClose={() => {}} />);
    const legacyHtml = renderToStaticMarkup(<SharePreview character={legacy} leftOut={[]} clash saved={false} onSave={() => {}} onOpen={() => {}} onClose={() => {}} />);
    const pathHtml = renderToStaticMarkup(<SharePreview character={pathfinder} leftOut={[]} clash={false} saved={false} onSave={() => {}} onOpen={() => {}} onClose={() => {}} />);
    expect(modernHtml).toContain("Правила 2024 года");
    expect(modernHtml).toContain("Сохранить к себе");
    expect(modernHtml).toContain("ваш список не изменится");
    expect(modernHtml).toContain("Портрет в ссылку не вошёл");
    expect(modernHtml).not.toContain(modern.id);
    expect(legacyHtml).toContain("Правила 2014 года");
    expect(legacyHtml).toContain("Сохранить копией");
    expect(legacyHtml).toContain("не сотрёт прежнего");
    expect(pathHtml).toContain("Ремастер");
    expect(pathHtml).not.toContain(pathfinder.id);
    expect(pathHtml).not.toContain("pf2e");
  });

  it("после согласия предлагает открыть лист", () => {
    const hero = guardCharacter();
    const html = renderToStaticMarkup(<SharePreview character={hero} leftOut={[]} clash={false} saved onSave={() => {}} onOpen={() => {}} onClose={() => {}} />);
    expect(html).toContain("Герой сохранён у вас в списке");
    expect(html).toContain("Открыть лист");
    expect(html).not.toContain("Сохранить к себе");
  });
});
