import { deflateSync } from 'node:zlib';

const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function writeU32BE(buf: Uint8Array, offset: number, value: number): void {
  buf[offset] = (value >>> 24) & 0xff;
  buf[offset + 1] = (value >>> 16) & 0xff;
  buf[offset + 2] = (value >>> 8) & 0xff;
  buf[offset + 3] = value & 0xff;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  writeU32BE(out, 0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crcInput = out.subarray(4, 8 + data.length);
  writeU32BE(out, 8 + data.length, crc32(crcInput));
  return out;
}

function unpack1Bpp(
  data: Uint8Array,
  width: number,
  height: number,
): Uint8Array {
  const rowBytes = Math.ceil(width / 8);
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * rowBytes;
    const dstStart = y * width;
    for (let x = 0; x < width; x++) {
      const byte = data[rowStart + (x >> 3)] ?? 0;
      const bit = (byte >> (7 - (x & 7))) & 1;
      out[dstStart + x] = bit ? 255 : 0;
    }
  }
  return out;
}

export function encodePng(
  width: number,
  height: number,
  kind: number,
  data: Uint8Array | Uint8ClampedArray,
): Uint8Array | null {
  if (width < 1 || height < 1) return null;

  let colorType: number;
  let bytesPerPixel: number;
  let pixels: Uint8Array;

  if (kind === 1) {
    colorType = 0;
    bytesPerPixel = 1;
    pixels = unpack1Bpp(
      new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
      width,
      height,
    );
  } else if (kind === 2) {
    colorType = 2;
    bytesPerPixel = 3;
    pixels = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  } else if (kind === 3) {
    colorType = 6;
    bytesPerPixel = 4;
    pixels = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  } else {
    return null;
  }

  const stride = width * bytesPerPixel;
  if (pixels.length < stride * height) return null;

  const raw = new Uint8Array((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const dst = y * (stride + 1);
    raw[dst] = 0;
    raw.set(pixels.subarray(y * stride, (y + 1) * stride), dst + 1);
  }

  const ihdr = new Uint8Array(13);
  writeU32BE(ihdr, 0, width);
  writeU32BE(ihdr, 4, height);
  ihdr[8] = 8;
  ihdr[9] = colorType;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = deflateSync(raw);
  const idatBytes = new Uint8Array(
    compressed.buffer,
    compressed.byteOffset,
    compressed.byteLength,
  );

  const chunks = [
    PNG_SIGNATURE,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idatBytes),
    pngChunk('IEND', new Uint8Array(0)),
  ];
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const png = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    png.set(c, offset);
    offset += c.length;
  }
  return png;
}
