import { OGL_LICENSE, OGL_SECTION_15 } from "../data/ogl-license";

export function OglLicenseText() {
  return (
    <div className="stack">
      <p className="tiny">
        Ниже полный текст Open Game License Version 1.0a. Его формулировка задана лицензией и остаётся на английском. Раздел 15 дополнен уведомлениями только тех трёх книг до ремастера, которые есть в данных.
      </p>
      <p className="prose legal-license">{OGL_LICENSE}</p>
      <h3 className="legal-group">15. Copyright notice</h3>
      {OGL_SECTION_15.map((notice, index) => (
        <p key={index} className="prose">{notice}</p>
      ))}
    </div>
  );
}
