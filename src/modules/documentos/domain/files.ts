const ZIP = [0x50, 0x4b, 0x03, 0x04]; // zip, docx, xlsx and pptx

export const FILE_TYPES: Record<string, { mime: string; signature: number[] }> = {
  pdf: { mime: "application/pdf", signature: [0x25, 0x50, 0x44, 0x46] },
  png: { mime: "image/png", signature: [0x89, 0x50, 0x4e, 0x47] },
  jpg: { mime: "image/jpeg", signature: [0xff, 0xd8, 0xff] },
  jpeg: { mime: "image/jpeg", signature: [0xff, 0xd8, 0xff] },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", signature: ZIP },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", signature: ZIP },
  pptx: { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", signature: ZIP },
  zip: { mime: "application/zip", signature: ZIP },
  dwg: { mime: "image/vnd.dwg", signature: [0x41, 0x43, 0x31, 0x30] },
};

export const DEFAULT_MAX_FILE_MB = 100;

/** Below the 4.5 MB request limit of the host, and a multiple of 320 KiB as Microsoft Graph requires. */
export const CHUNK_BYTES = 10 * 320 * 1024;

export const extensionOf = (fileName: string) => /\.([a-z0-9]+)$/i.exec(fileName)?.[1].toLowerCase() ?? "";

/** Null when the file may be uploaded; otherwise the reason. */
export function validateFile(
  file: { name: string; size: number },
  { maxMb = DEFAULT_MAX_FILE_MB, allowed = Object.keys(FILE_TYPES) }: { maxMb?: number; allowed?: readonly string[] } = {}
): string | null {
  const name = file.name.trim();
  if (!name || name.length > 200 || /[\\/\u0000-\u001f]/.test(name)) return "Nome de arquivo inválido.";
  const extension = extensionOf(name);
  if (!Object.hasOwn(FILE_TYPES, extension) || !allowed.includes(extension)) return "Este tipo de arquivo não é permitido.";
  if (!Number.isSafeInteger(file.size) || file.size <= 0) return "O arquivo está vazio.";
  if (file.size > maxMb * 1024 * 1024) return `O arquivo passa do limite de ${maxMb} MB.`;
  return null;
}

/** The content must be what the extension says (checked on the first chunk). */
export function matchesSignature(fileName: string, firstBytes: Uint8Array): boolean {
  const type = FILE_TYPES[extensionOf(fileName)];
  return Boolean(type) && type.signature.every((byte, i) => firstBytes[i] === byte);
}

/** A chunk is accepted only in order and with the expected size, so the total can never exceed what was declared. */
export function isExpectedChunk(offset: number, length: number, received: number, total: number): boolean {
  return offset === received && offset < total && length === Math.min(CHUNK_BYTES, total - offset);
}
