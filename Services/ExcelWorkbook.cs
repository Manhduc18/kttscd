using System.Globalization;
using System.IO.Compression;
using System.Xml;
using SoTaiSan.Models;

namespace SoTaiSan.Services;

public static class ExcelWorkbook
{
    private const string SheetNs = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    private const string OfficeRel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    private const string PackageRel = "http://schemas.openxmlformats.org/package/2006/relationships";

    public static byte[] Write(ReportGrid grid)
    {
        using var output = new MemoryStream();
        using (var zip = new ZipArchive(output, ZipArchiveMode.Create, true))
        {
            WritePart(zip, "[Content_Types].xml", """
                <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
                  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
                  <Default Extension="xml" ContentType="application/xml"/>
                  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
                  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
                  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
                </Types>
                """);
            WritePart(zip, "_rels/.rels",
                $"<Relationships xmlns=\"{PackageRel}\"><Relationship Id=\"rId1\" Type=\"{OfficeRel}/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>");
            WritePart(zip, "xl/_rels/workbook.xml.rels",
                $"<Relationships xmlns=\"{PackageRel}\"><Relationship Id=\"rId1\" Type=\"{OfficeRel}/worksheet\" Target=\"worksheets/sheet1.xml\"/><Relationship Id=\"rId2\" Type=\"{OfficeRel}/styles\" Target=\"styles.xml\"/></Relationships>");
            WritePart(zip, "xl/workbook.xml",
                $"<workbook xmlns=\"{SheetNs}\" xmlns:r=\"{OfficeRel}\"><sheets><sheet name=\"TSCĐ\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>");
            WritePart(zip, "xl/styles.xml", $"""
                <styleSheet xmlns="{SheetNs}">
                  <fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts>
                  <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF5434CB"/><bgColor indexed="64"/></patternFill></fill></fills>
                  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
                  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
                  <cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>
                  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
                </styleSheet>
                """);
            using var entry = zip.CreateEntry("xl/worksheets/sheet1.xml").Open();
            using var xml = XmlWriter.Create(entry, new XmlWriterSettings { CheckCharacters = true });
            xml.WriteStartElement("worksheet", SheetNs);
            xml.WriteStartElement("sheetViews", SheetNs);
            xml.WriteStartElement("sheetView", SheetNs);
            xml.WriteAttributeString("workbookViewId", "0");
            xml.WriteStartElement("pane", SheetNs);
            xml.WriteAttributeString("ySplit", "3");
            xml.WriteAttributeString("topLeftCell", "A4");
            xml.WriteAttributeString("activePane", "bottomLeft");
            xml.WriteAttributeString("state", "frozen");
            xml.WriteEndElement();
            xml.WriteEndElement();
            xml.WriteEndElement();
            xml.WriteStartElement("cols", SheetNs);
            for (var column = 0; column < grid.Headings.Length; column++)
            {
                xml.WriteStartElement("col", SheetNs);
                xml.WriteAttributeString("min", (column + 1).ToString());
                xml.WriteAttributeString("max", (column + 1).ToString());
                var width = grid.Rows.Take(200).Aggregate(grid.Headings[column].Length,
                    (size, row) => Math.Max(size, row[column]?.ToString()?.Length ?? 0));
                xml.WriteAttributeString("width", Math.Clamp(width + 4, 14, 44).ToString());
                xml.WriteAttributeString("customWidth", "1");
                xml.WriteEndElement();
            }
            xml.WriteEndElement();
            xml.WriteStartElement("sheetData", SheetNs);
            WriteRow([grid.Title], false);
            WriteRow([grid.Subtitle], false);
            WriteRow(grid.Headings, true);
            foreach (var row in grid.Rows)
                WriteRow(row, false);
            xml.WriteEndElement();
            xml.WriteEndElement();

            void WriteRow(IEnumerable<object> values, bool header)
            {
                xml.WriteStartElement("row", SheetNs);
                foreach (var value in values)
                {
                    xml.WriteStartElement("c", SheetNs);
                    if (value is decimal or int)
                    {
                        if (value is decimal)
                            xml.WriteAttributeString("s", "2");
                        xml.WriteElementString("v", SheetNs, Convert.ToString(value, CultureInfo.InvariantCulture));
                    }
                    else
                    {
                        if (header)
                            xml.WriteAttributeString("s", "1");
                        xml.WriteAttributeString("t", "inlineStr");
                        xml.WriteStartElement("is", SheetNs);
                        var cleaned = string.Concat((value?.ToString() ?? "").EnumerateRunes()
                            .Where(rune => rune.Value > char.MaxValue || XmlConvert.IsXmlChar((char)rune.Value))
                            .Select(rune => rune.ToString()));
                        xml.WriteElementString("t", SheetNs, cleaned);
                        xml.WriteEndElement();
                    }
                    xml.WriteEndElement();
                }
                xml.WriteEndElement();
            }
        }
        return output.ToArray();
    }

    private static void WritePart(ZipArchive zip, string path, string content)
    {
        using var writer = new StreamWriter(zip.CreateEntry(path).Open());
        writer.Write(content);
    }
}
