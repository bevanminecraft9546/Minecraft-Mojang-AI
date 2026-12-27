import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = fs.existsSync(path.join(__dirname, "public"))
  ? __dirname
  : path.resolve(__dirname, "..");
const STUB_BIN_PATH = path.join(ROOT_DIR, "server", "win_stub", "stub.bin");
const APP_ICO_PATH = path.join(ROOT_DIR, "public", "app.ico");

const SECTION_ALIGNMENT = 0x1000;
const FILE_ALIGNMENT = 0x0200;
const IMAGE_BASE = 0x0000000140000000n;

function alignUp(value: number, alignment: number): number {
  return Math.ceil(value / alignment) * alignment;
}

function padBuffer(buf: Buffer, alignment: number): Buffer {
  const target = alignUp(buf.length, alignment);
  if (target === buf.length) return buf;
  const out = Buffer.alloc(target, 0);
  buf.copy(out, 0);
  return out;
}

let cachedStubBin: Buffer | null = null;
function getStubBin(): Buffer {
  if (!cachedStubBin) {
    cachedStubBin = fs.readFileSync(STUB_BIN_PATH);
  }
  return cachedStubBin;
}

interface IcoEntry {
  width: number;
  height: number;
  colorCount: number;
  reserved: number;
  planes: number;
  bitCount: number;
  bytesInRes: number;
  imageData: Buffer;
}

let cachedIcoEntries: IcoEntry[] | null = null;
function parseAppIco(): IcoEntry[] {
  if (cachedIcoEntries) return cachedIcoEntries;
  const raw = fs.readFileSync(APP_ICO_PATH);
  const count = raw.readUInt16LE(4);
  const entries: IcoEntry[] = [];
  for (let i = 0; i < count; i++) {
    const base = 6 + i * 16;
    const bytesInRes = raw.readUInt32LE(base + 8);
    const imageOffset = raw.readUInt32LE(base + 12);
    entries.push({
      width: raw.readUInt8(base),
      height: raw.readUInt8(base + 1),
      colorCount: raw.readUInt8(base + 2),
      reserved: raw.readUInt8(base + 3),
      planes: raw.readUInt16LE(base + 4),
      bitCount: raw.readUInt16LE(base + 6),
      bytesInRes,
      imageData: raw.subarray(imageOffset, imageOffset + bytesInRes),
    });
  }
  cachedIcoEntries = entries;
  return entries;
}

/**
 * Builds the .idata section at fixed RVA 0x2000 with KERNEL32.dll imports.
 * IAT sits strictly at RVA 0x2040..0x2078 matching stub.lds.
 */
function buildIdataSection(): { buffer: Buffer; importDirSize: number; iatRva: number; iatSize: number } {
  const IDATA_RVA = 0x2000;
  const IAT_OFFSET = 0x40;
  const ILT_OFFSET = 0xa0;
  const DLL_NAME_OFFSET = 0xf8;
  const HINTS_START_OFFSET = 0x110;

  const imports = [
    "GetTempPathW",
    "GetTickCount",
    "GetSystemDirectoryW",
    "CreateFileW",
    "WriteFile",
    "CloseHandle",
    "DeleteFileW",
    "CreateProcessW",
    "ExitProcess",
  ];

  const hintChunks: Buffer[] = [];
  const hintRvas: number[] = [];
  let cursor = HINTS_START_OFFSET;

  for (const fnName of imports) {
    hintRvas.push(IDATA_RVA + cursor);
    const asciiLen = Buffer.byteLength(fnName, "ascii");
    const entryLen = alignUp(2 + asciiLen + 1, 2);
    const entry = Buffer.alloc(entryLen, 0);
    entry.writeUInt16LE(0, 0); // Hint
    entry.write(fnName, 2, "ascii");
    hintChunks.push(entry);
    cursor += entryLen;
  }

  const buf = Buffer.alloc(alignUp(cursor, FILE_ALIGNMENT), 0);

  // IMAGE_IMPORT_DESCRIPTOR (20 bytes) + 20-byte null terminator
  buf.writeUInt32LE(IDATA_RVA + ILT_OFFSET, 0); // OriginalFirstThunk
  buf.writeUInt32LE(0, 4); // TimeDateStamp
  buf.writeUInt32LE(0, 8); // ForwarderChain
  buf.writeUInt32LE(IDATA_RVA + DLL_NAME_OFFSET, 12); // Name
  buf.writeUInt32LE(IDATA_RVA + IAT_OFFSET, 16); // FirstThunk

  // IAT & ILT (10 uint64 slots each: 9 imports + 1 null)
  for (let i = 0; i < hintRvas.length; i++) {
    const rvaVal = BigInt(hintRvas[i]);
    buf.writeBigUInt64LE(rvaVal, IAT_OFFSET + i * 8);
    buf.writeBigUInt64LE(rvaVal, ILT_OFFSET + i * 8);
  }

  // DLL Name
  buf.write("KERNEL32.dll", DLL_NAME_OFFSET, "ascii");

  // Hint/Name Entries
  let hCursor = HINTS_START_OFFSET;
  for (const chunk of hintChunks) {
    chunk.copy(buf, hCursor);
    hCursor += chunk.length;
  }

  return {
    buffer: buf,
    importDirSize: 40,
    iatRva: IDATA_RVA + IAT_OFFSET,
    iatSize: (imports.length + 1) * 8,
  };
}

/**
 * Builds the .rsrc section containing RT_ICON (3) and RT_GROUP_ICON (14)
 * from public/app.ico so Windows Explorer shows the Java Edition icon on the .exe itself.
 */
function buildResourceSection(rsrcRva: number): { buffer: Buffer; virtualSize: number } {
  const icons = parseAppIco();
  const n = icons.length;

  // Directory layout:
  // Root Dir (16 + 2*8 = 32 bytes) at 0x00
  // Type 3 (RT_ICON) Dir (16 + n*8 bytes)
  // Type 14 (RT_GROUP_ICON) Dir (16 + 1*8 = 24 bytes)
  // Leaf Language Dirs: (n + 1) * (16 + 8 = 24 bytes)
  // Data Entries: (n + 1) * 16 bytes
  // Data Payloads: GRPICONDIR (6 + n*14) + raw icon images

  const rootSize = 16 + 2 * 8;
  const type3DirOffset = rootSize;
  const type3DirSize = 16 + n * 8;
  const type14DirOffset = type3DirOffset + type3DirSize;
  const type14DirSize = 16 + 8;

  const langDirsOffset = type14DirOffset + type14DirSize;
  const langDirSize = 24;
  const dataEntriesOffset = langDirsOffset + (n + 1) * langDirSize;
  const dataEntrySize = 16;
  const dataPayloadsStart = alignUp(dataEntriesOffset + (n + 1) * dataEntrySize, 8);

  // Build GRPICONDIR payload
  const grpBuf = Buffer.alloc(6 + n * 14, 0);
  grpBuf.writeUInt16LE(0, 0); // idReserved
  grpBuf.writeUInt16LE(1, 2); // idType = 1 (Icon)
  grpBuf.writeUInt16LE(n, 4); // idCount
  for (let i = 0; i < n; i++) {
    const ic = icons[i];
    const off = 6 + i * 14;
    grpBuf.writeUInt8(ic.width, off);
    grpBuf.writeUInt8(ic.height, off + 1);
    grpBuf.writeUInt8(ic.colorCount, off + 2);
    grpBuf.writeUInt8(ic.reserved, off + 3);
    grpBuf.writeUInt16LE(ic.planes, off + 4);
    grpBuf.writeUInt16LE(ic.bitCount, off + 6);
    grpBuf.writeUInt32LE(ic.bytesInRes, off + 8);
    grpBuf.writeUInt16LE(i + 1, off + 12); // nId = 1..n
  }

  let payloadCursor = dataPayloadsStart;
  const iconOffsets: number[] = [];
  for (let i = 0; i < n; i++) {
    iconOffsets.push(payloadCursor);
    payloadCursor += alignUp(icons[i].imageData.length, 4);
  }
  const grpOffset = payloadCursor;
  payloadCursor += alignUp(grpBuf.length, 4);

  const rawSize = payloadCursor;
  const out = Buffer.alloc(alignUp(rawSize, FILE_ALIGNMENT), 0);

  // Root Directory (sorted by ID: 3, 14)
  out.writeUInt16LE(0, 12); // NumberOfNamedEntries
  out.writeUInt16LE(2, 14); // NumberOfIdEntries
  out.writeUInt32LE(3, 16); // RT_ICON
  out.writeUInt32LE((0x80000000 | type3DirOffset) >>> 0, 20);
  out.writeUInt32LE(14, 24); // RT_GROUP_ICON
  out.writeUInt32LE((0x80000000 | type14DirOffset) >>> 0, 28);

  // Type 3 Directory (IDs 1..n)
  out.writeUInt16LE(n, type3DirOffset + 14);
  for (let i = 0; i < n; i++) {
    const entryOff = type3DirOffset + 16 + i * 8;
    const langOff = langDirsOffset + i * langDirSize;
    out.writeUInt32LE(i + 1, entryOff);
    out.writeUInt32LE((0x80000000 | langOff) >>> 0, entryOff + 4);
  }

  // Type 14 Directory (ID 1)
  out.writeUInt16LE(1, type14DirOffset + 14);
  const grpLangOff = langDirsOffset + n * langDirSize;
  out.writeUInt32LE(1, type14DirOffset + 16);
  out.writeUInt32LE((0x80000000 | grpLangOff) >>> 0, type14DirOffset + 20);

  // Language Dirs (0x0409) + Data Entries + Payloads
  for (let i = 0; i < n; i++) {
    const lOff = langDirsOffset + i * langDirSize;
    const dOff = dataEntriesOffset + i * dataEntrySize;
    out.writeUInt16LE(1, lOff + 14);
    out.writeUInt32LE(0x0409, lOff + 16);
    out.writeUInt32LE(dOff, lOff + 20);

    out.writeUInt32LE(rsrcRva + iconOffsets[i], dOff);
    out.writeUInt32LE(icons[i].imageData.length, dOff + 4);
    icons[i].imageData.copy(out, iconOffsets[i]);
  }

  // Group Icon Language Dir + Data Entry + Payload
  const grpDataOff = dataEntriesOffset + n * dataEntrySize;
  out.writeUInt16LE(1, grpLangOff + 14);
  out.writeUInt32LE(0x0409, grpLangOff + 16);
  out.writeUInt32LE(grpDataOff, grpLangOff + 20);

  out.writeUInt32LE(rsrcRva + grpOffset, grpDataOff);
  out.writeUInt32LE(grpBuf.length, grpDataOff + 4);
  grpBuf.copy(out, grpOffset);

  return { buffer: out, virtualSize: rawSize };
}

function computePeChecksum(pe: Buffer, checksumOffset: number): number {
  let sum = 0;
  for (let i = 0; i < pe.length; i += 2) {
    if (i === checksumOffset || i === checksumOffset + 2) continue;
    const word = i + 1 < pe.length ? pe.readUInt16LE(i) : pe.readUInt8(i);
    sum += word;
    sum = (sum & 0xffff) + (sum >>> 16);
  }
  sum = (sum & 0xffff) + (sum >>> 16);
  return (sum + pe.length) >>> 0;
}

/**
 * Packages the PowerShell WinForms Setup Wizard inside a native Windows x64 GUI PE32+ executable (.exe)
 * with embedded Minecraft Java Edition grass block icon resources.
 */
export function buildWindowsExe(psScriptText: string): Buffer {
  const stubRaw = getStubBin();
  const textRaw = padBuffer(stubRaw, FILE_ALIGNMENT);
  const textRva = 0x1000;
  const textVirtualSize = stubRaw.length;

  const idataInfo = buildIdataSection();
  const idataRva = 0x2000;
  const idataVirtualSize = idataInfo.buffer.length;

  // Prepend UTF-8 BOM so Windows PowerShell 5.1 parses Unicode characters cleanly
  const utf8Bom = Buffer.from([0xef, 0xbb, 0xbf]);
  const scriptBytes = Buffer.from(psScriptText.replace(/\r?\n/g, "\r\n"), "utf8");
  const payloadBytes = Buffer.concat([utf8Bom, scriptBytes]);

  const rdataHeader = Buffer.alloc(8);
  rdataHeader.writeUInt32LE(8, 0); // offset from mma_payload_meta (0x3000) to payload
  rdataHeader.writeUInt32LE(payloadBytes.length, 4);

  const rdataContent = Buffer.concat([rdataHeader, payloadBytes]);
  const rdataRaw = padBuffer(rdataContent, FILE_ALIGNMENT);
  const rdataRva = 0x3000;
  const rdataVirtualSize = rdataContent.length;

  const rsrcRva = rdataRva + alignUp(rdataVirtualSize, SECTION_ALIGNMENT);
  const rsrcInfo = buildResourceSection(rsrcRva);

  // Minimal empty Base Relocation block so DYNAMIC_BASE | HIGH_ENTROPY_VA is 100% loader-compliant
  const relocContent = Buffer.alloc(8, 0);
  relocContent.writeUInt32LE(textRva, 0); // VirtualAddress
  relocContent.writeUInt32LE(8, 4); // SizeOfBlock (header only, 0 entries)
  const relocRaw = padBuffer(relocContent, FILE_ALIGNMENT);
  const relocRva = rsrcRva + alignUp(rsrcInfo.virtualSize, SECTION_ALIGNMENT);
  const relocVirtualSize = relocContent.length;

  const sizeOfHeaders = 0x400;
  const textFileOff = sizeOfHeaders;
  const idataFileOff = textFileOff + textRaw.length;
  const rdataFileOff = idataFileOff + idataInfo.buffer.length;
  const rsrcFileOff = rdataFileOff + rdataRaw.length;
  const relocFileOff = rsrcFileOff + rsrcInfo.buffer.length;
  const totalFileSize = relocFileOff + relocRaw.length;

  const sizeOfImage = relocRva + alignUp(relocVirtualSize, SECTION_ALIGNMENT);

  const pe = Buffer.alloc(totalFileSize, 0);

  // 1. DOS Header
  pe.writeUInt16LE(0x5a4d, 0); // "MZ"
  pe.writeUInt32LE(0x80, 0x3c); // e_lfanew

  // 2. PE Signature & COFF Header (0x80)
  pe.writeUInt32LE(0x00004550, 0x80); // "PE\0\0"
  pe.writeUInt16LE(0x8664, 0x84); // Machine: AMD64
  pe.writeUInt16LE(5, 0x86); // NumberOfSections
  pe.writeUInt32LE(Math.floor(Date.now() / 1000), 0x88); // TimeDateStamp
  pe.writeUInt16LE(0x00f0, 0x94); // SizeOfOptionalHeader = 240
  pe.writeUInt16LE(0x0022, 0x96); // Characteristics: EXECUTABLE_IMAGE | LARGE_ADDRESS_AWARE

  // 3. Optional Header PE32+ (0x98, 240 bytes)
  const opt = 0x98;
  pe.writeUInt16LE(0x020b, opt + 0); // Magic: PE32+
  pe.writeUInt8(14, opt + 2); // MajorLinkerVersion
  pe.writeUInt32LE(textRaw.length, opt + 4); // SizeOfCode
  pe.writeUInt32LE(
    idataInfo.buffer.length + rdataRaw.length + rsrcInfo.buffer.length + relocRaw.length,
    opt + 8
  ); // SizeOfInitializedData
  pe.writeUInt32LE(textRva, opt + 16); // AddressOfEntryPoint
  pe.writeUInt32LE(textRva, opt + 20); // BaseOfCode
  pe.writeBigUInt64LE(IMAGE_BASE, opt + 24); // ImageBase
  pe.writeUInt32LE(SECTION_ALIGNMENT, opt + 32);
  pe.writeUInt32LE(FILE_ALIGNMENT, opt + 36);
  pe.writeUInt16LE(6, opt + 40); // MajorOperatingSystemVersion
  pe.writeUInt16LE(6, opt + 48); // MajorSubsystemVersion
  pe.writeUInt32LE(sizeOfImage, opt + 56);
  pe.writeUInt32LE(sizeOfHeaders, opt + 60);
  // CheckSum at opt + 64 filled at end
  pe.writeUInt16LE(2, opt + 68); // Subsystem: IMAGE_SUBSYSTEM_WINDOWS_GUI
  pe.writeUInt16LE(0x8160, opt + 70); // HIGH_ENTROPY_VA | DYNAMIC_BASE | NX_COMPAT | TERMINAL_SERVER_AWARE
  pe.writeBigUInt64LE(0x100000n, opt + 72); // SizeOfStackReserve
  pe.writeBigUInt64LE(0x1000n, opt + 80); // SizeOfStackCommit
  pe.writeBigUInt64LE(0x100000n, opt + 88); // SizeOfHeapReserve
  pe.writeBigUInt64LE(0x1000n, opt + 96); // SizeOfHeapCommit
  pe.writeUInt32LE(16, opt + 108); // NumberOfRvaAndSizes

  // Data Directories (starts at opt + 112)
  const dd = opt + 112;
  // Index 1: Import Table
  pe.writeUInt32LE(idataRva, dd + 1 * 8);
  pe.writeUInt32LE(idataInfo.importDirSize, dd + 1 * 8 + 4);
  // Index 2: Resource Table
  pe.writeUInt32LE(rsrcRva, dd + 2 * 8);
  pe.writeUInt32LE(rsrcInfo.virtualSize, dd + 2 * 8 + 4);
  // Index 5: Base Relocation Table
  pe.writeUInt32LE(relocRva, dd + 5 * 8);
  pe.writeUInt32LE(relocVirtualSize, dd + 5 * 8 + 4);
  // Index 12: IAT
  pe.writeUInt32LE(idataInfo.iatRva, dd + 12 * 8);
  pe.writeUInt32LE(idataInfo.iatSize, dd + 12 * 8 + 4);

  // 4. Section Headers (starts at opt + 240 = 0x188)
  const writeSection = (
    idx: number,
    name: string,
    virtualSize: number,
    virtualAddr: number,
    rawSize: number,
    rawOffset: number,
    characteristics: number
  ) => {
    const sh = opt + 240 + idx * 40;
    pe.write(name.slice(0, 8), sh, "ascii");
    pe.writeUInt32LE(virtualSize, sh + 8);
    pe.writeUInt32LE(virtualAddr, sh + 12);
    pe.writeUInt32LE(rawSize, sh + 16);
    pe.writeUInt32LE(rawOffset, sh + 20);
    pe.writeUInt32LE(characteristics >>> 0, sh + 36);
  };

  writeSection(0, ".text", textVirtualSize, textRva, textRaw.length, textFileOff, 0x60000020);
  writeSection(1, ".idata", idataVirtualSize, idataRva, idataInfo.buffer.length, idataFileOff, 0xc0000040);
  writeSection(2, ".rdata", rdataVirtualSize, rdataRva, rdataRaw.length, rdataFileOff, 0x40000040);
  writeSection(3, ".rsrc", rsrcInfo.virtualSize, rsrcRva, rsrcInfo.buffer.length, rsrcFileOff, 0x40000040);
  writeSection(4, ".reloc", relocVirtualSize, relocRva, relocRaw.length, relocFileOff, 0x42000040);

  // 5. Copy Section Contents
  textRaw.copy(pe, textFileOff);
  idataInfo.buffer.copy(pe, idataFileOff);
  rdataRaw.copy(pe, rdataFileOff);
  rsrcInfo.buffer.copy(pe, rsrcFileOff);
  relocRaw.copy(pe, relocFileOff);

  // 6. Write Checksum
  pe.writeUInt32LE(computePeChecksum(pe, opt + 64), opt + 64);

  return pe;
}
