import { strToU8, Zip, ZipDeflate } from "fflate/browser";
import { AnnualReportQuery } from "../../constants/annualReport";

export type WorkbookWriter = (bytes: Uint8Array) => Promise<void>;

// fflate emits synchronously. Drain each batch before requesting more rows, so a slow
// file system cannot build up an unbounded queue of compressed chunks.
export async function writeXlsxZip(
  files: Map<string, string | Iterable<string>>,
  write: WorkbookWriter,
) {
  const pending: Uint8Array[] = [];
  const zip = new Zip((error, chunk) => {
    if (error) throw error;
    if (chunk.byteLength) pending.push(chunk);
  });
  const flush = async () => {
    for (const chunk of pending) await write(chunk);
    pending.length = 0;
  };
  try {
    for (const [name, source] of files) {
      const file = new ZipDeflate(name, { level: AnnualReportQuery.compressionLevel });
      zip.add(file);
      if (typeof source === "string") file.push(strToU8(source), true);
      else {
        for (const part of source) {
          file.push(strToU8(part));
          await flush();
        }
        file.push(new Uint8Array(), true);
      }
      await flush();
    }
    zip.end();
    await flush();
  } finally {
    zip.terminate();
  }
}
