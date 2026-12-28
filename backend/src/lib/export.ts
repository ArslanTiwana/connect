import { zipSync, strToU8 } from "fflate";
export function exportSheet(
  rows: string[][],
  title:
    | "Family registry"
    | "Election results"
    | "Professional directory"
    | "Event attendance"
    | "Welfare statement" = "Family registry",
) {
  const xml = (s: string) =>
    strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + s);
  const rel =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const grid = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const links = (t: string, d: string) =>
    xml(
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' +
        rel +
        "/" +
        t +
        '" Target="' +
        d +
        '"/></Relationships>',
    );
  const esc = (s: string) =>
    s
      .replace(/[^\p{L}\p{M}\p{N}\p{P}\p{S} ]/gu, " ")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  return zipSync({
    "[Content_Types].xml": xml(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    ),
    "_rels/.rels": links("officeDocument", "xl/workbook.xml"),
    "xl/workbook.xml": xml(
      '<workbook xmlns="' +
        grid +
        '" xmlns:r="' +
        rel +
        '"><sheets><sheet name="' +
        title +
        '" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    "xl/_rels/workbook.xml.rels": links("worksheet", "worksheets/sheet1.xml"),
    "xl/worksheets/sheet1.xml": xml(
      '<worksheet xmlns="' +
        grid +
        '"><cols><col min="1" max="7" width="22" customWidth="1"/></cols><sheetData>' +
        rows
          .map(
            (r) =>
              "<row>" +
              r
                .map((v, column) =>
                  title === "Welfare statement" &&
                  ((r.length === 4 && column > 0) ||
                    (r.length === 7 && [4, 5].includes(column))) &&
                  /^\d{1,15}$/.test(v)
                    ? '<c t="n"><v>' + v + "</v></c>"
                    : '<c t="inlineStr"><is><t>' + esc(v) + "</t></is></c>",
                )
                .join("") +
              "</row>",
          )
          .join("") +
        "</sheetData></worksheet>",
    ),
  });
}
