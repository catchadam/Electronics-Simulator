export interface ParsedIntelHex {
  program: Uint16Array;
  bytesLoaded: number;
  highestAddress: number;
}

export function parseIntelHex(hex: string, flashBytes: number): ParsedIntelHex {
  const bytes = new Uint8Array(flashBytes);
  bytes.fill(0xff);
  let baseAddress = 0;
  let bytesLoaded = 0;
  let highestAddress = -1;
  let eofSeen = false;

  for (const [index, rawLine] of hex.split(/\r?\n/).entries()) {
    const line = rawLine.trim();
    if (!line) continue;
    if (!/^:[0-9a-f]+$/i.test(line) || line.length < 11 || line.length % 2 === 0) {
      throw new Error(`Invalid Intel HEX record on line ${index + 1}.`);
    }
    const record = Uint8Array.from(line.slice(1).match(/.{2}/g) || [], (pair) => Number.parseInt(pair, 16));
    const length = record[0];
    if (record.length !== length + 5) throw new Error(`Intel HEX length mismatch on line ${index + 1}.`);
    const checksum = record.reduce((sum, value) => (sum + value) & 0xff, 0);
    if (checksum !== 0) throw new Error(`Intel HEX checksum mismatch on line ${index + 1}.`);

    const address = (record[1] << 8) | record[2];
    const type = record[3];
    if (type === 0x00) {
      const absolute = baseAddress + address;
      if (absolute + length > flashBytes) throw new Error('Firmware exceeds Arduino Uno flash capacity.');
      for (let offset = 0; offset < length; offset += 1) bytes[absolute + offset] = record[4 + offset];
      bytesLoaded += length;
      highestAddress = Math.max(highestAddress, absolute + length - 1);
    } else if (type === 0x01) {
      eofSeen = true;
      break;
    } else if (type === 0x02) {
      baseAddress = ((record[4] << 8) | record[5]) << 4;
    } else if (type === 0x04) {
      baseAddress = ((record[4] << 8) | record[5]) << 16;
    }
  }

  if (!eofSeen) throw new Error('Intel HEX end-of-file record is missing.');
  const program = new Uint16Array(flashBytes / 2);
  for (let byteIndex = 0; byteIndex < bytes.length; byteIndex += 2) {
    program[byteIndex / 2] = bytes[byteIndex] | (bytes[byteIndex + 1] << 8);
  }
  return { program, bytesLoaded, highestAddress };
}
