import sax from "sax";
import JSZip from "jszip";
import { SUPPORTED_HK_TYPES, mapHKType } from "./type-mapper";

export type ParsedRecord = {
  metricType: string;
  value: number;
  unit: string;
  sourceName: string | null;
  recordedAt: string;
};

export type ParseProgress = {
  recordsParsed: number;
  recordsAccepted: number;
};

/**
 * Parse an Apple Health export ZIP or XML file.
 * Uses SAX streaming parser to handle large files (200MB+) without loading
 * the entire XML into memory.
 */
export async function parseAppleHealthExport(
  fileBuffer: Buffer,
  fileName: string,
  onBatch: (records: ParsedRecord[]) => Promise<void>,
  onProgress?: (progress: ParseProgress) => void
): Promise<ParseProgress> {
  let xmlContent: string;

  if (fileName.endsWith(".zip")) {
    const zip = await JSZip.loadAsync(fileBuffer);
    const exportXml =
      zip.file("apple_health_export/export.xml") ??
      zip.file("export.xml");

    if (!exportXml) {
      throw new Error(
        "Could not find export.xml in the ZIP file. Make sure this is an Apple Health export."
      );
    }

    xmlContent = await exportXml.async("string");
  } else {
    xmlContent = fileBuffer.toString("utf-8");
  }

  return new Promise((resolve, reject) => {
    const parser = sax.parser(true, { trim: true });
    const BATCH_SIZE = 1000;
    let batch: ParsedRecord[] = [];
    let recordsParsed = 0;
    let recordsAccepted = 0;

    parser.onopentag = (node) => {
      if (node.name !== "Record") return;

      const type = node.attributes.type as string | undefined;
      if (!type || !SUPPORTED_HK_TYPES.has(type)) {
        recordsParsed++;
        return;
      }

      const mapping = mapHKType(type);
      if (!mapping) return;

      const valueStr = node.attributes.value as string | undefined;
      if (!valueStr) return;

      const value = parseFloat(valueStr);
      if (isNaN(value)) return;

      recordsParsed++;
      recordsAccepted++;

      batch.push({
        metricType: mapping.metricType,
        value,
        unit: (node.attributes.unit as string) || mapping.defaultUnit,
        sourceName: (node.attributes.sourceName as string) || null,
        recordedAt:
          (node.attributes.startDate as string) ||
          (node.attributes.creationDate as string) ||
          new Date().toISOString(),
      });

      if (batch.length >= BATCH_SIZE) {
        const currentBatch = batch;
        batch = [];
        // Fire and forget - we'll await at the end
        onBatch(currentBatch).catch(() => {});
        onProgress?.({ recordsParsed, recordsAccepted });
      }
    };

    parser.onend = async () => {
      // Flush remaining batch
      if (batch.length > 0) {
        await onBatch(batch);
      }
      onProgress?.({ recordsParsed, recordsAccepted });
      resolve({ recordsParsed, recordsAccepted });
    };

    parser.onerror = (err) => {
      reject(new Error(`XML parse error: ${err.message}`));
    };

    parser.write(xmlContent).close();
  });
}
