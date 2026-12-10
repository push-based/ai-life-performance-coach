type Matrix = [number, number, number, number, number, number];

interface GraphicState {
  ctm: Matrix;
  stroke: string;
  fill: string;
  lineWidth: number;
}

interface VectorShape {
  d: string;
  stroke: string | null;
  fill: string | null;
  fillRule: 'evenodd' | null;
  lineWidth: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  segments: number;
}

interface TextLabel {
  text: string;
  x: number;
  y: number;
  fontSize: number;
}

export interface PageTextItem {
  str: string;
  transform: number[];
  height?: number;
}

export interface OperatorListLike {
  fnArray: number[];
  argsArray: unknown[];
}

export interface PdfOpsSubset {
  save: number;
  restore: number;
  transform: number;
  constructPath: number;
  setLineWidth: number;
  setStrokeRGBColor: number;
  setFillRGBColor: number;
  setStrokeGray: number;
  setFillGray: number;
  stroke: number;
  closeStroke: number;
  fill: number;
  eoFill: number;
  fillStroke: number;
  eoFillStroke: number;
  closeFillStroke: number;
  closeEOFillStroke: number;
}

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

function multiplyMatrix(a: Matrix, b: Matrix): Matrix {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

function applyMatrix(m: Matrix, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

function rgbColor(r: number, g: number, b: number): string {
  const scale = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v <= 1 ? v * 255 : v)));
  return `rgb(${scale(r)},${scale(g)},${scale(b)})`;
}

function grayColor(g: number): string {
  const c = Math.max(0, Math.min(255, Math.round(g <= 1 ? g * 255 : g)));
  return `rgb(${c},${c},${c})`;
}

function colorFromArgs(args: unknown[], isGray: boolean): string | null {
  if (typeof args[0] === 'string') return args[0];
  if (isGray && typeof args[0] === 'number') return grayColor(args[0]);
  if (
    typeof args[0] === 'number' &&
    typeof args[1] === 'number' &&
    typeof args[2] === 'number'
  ) {
    return rgbColor(args[0], args[1], args[2]);
  }
  return null;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function decodeConstructPath(
  buffer: ArrayLike<number>,
  ctm: Matrix,
  pageHeight: number,
): {
  d: string;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  segments: number;
} | null {
  const cmds: string[] = [];
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let segments = 0;

  const pt = (x: number, y: number): [number, number] => {
    const [tx, ty] = applyMatrix(ctm, x, y);
    const sy = pageHeight - ty;
    if (tx < minX) minX = tx;
    if (tx > maxX) maxX = tx;
    if (sy < minY) minY = sy;
    if (sy > maxY) maxY = sy;
    return [tx, sy];
  };

  let i = 0;
  while (i < buffer.length) {
    const op = buffer[i++];
    if (op === 0) {
      const [x, y] = pt(buffer[i++], buffer[i++]);
      cmds.push(`M${fmt(x)} ${fmt(y)}`);
    } else if (op === 1) {
      const [x, y] = pt(buffer[i++], buffer[i++]);
      cmds.push(`L${fmt(x)} ${fmt(y)}`);
      segments++;
    } else if (op === 2) {
      const [x1, y1] = pt(buffer[i++], buffer[i++]);
      const [x2, y2] = pt(buffer[i++], buffer[i++]);
      const [x3, y3] = pt(buffer[i++], buffer[i++]);
      cmds.push(
        `C${fmt(x1)} ${fmt(y1)} ${fmt(x2)} ${fmt(y2)} ${fmt(x3)} ${fmt(y3)}`,
      );
      segments++;
    } else if (op === 3) {
      const [x1, y1] = pt(buffer[i++], buffer[i++]);
      const [x2, y2] = pt(buffer[i++], buffer[i++]);
      cmds.push(`Q${fmt(x1)} ${fmt(y1)} ${fmt(x2)} ${fmt(y2)}`);
      segments++;
    } else if (op === 4) {
      cmds.push('Z');
    } else {
      break;
    }
  }

  if (!cmds.length || !Number.isFinite(minX)) return null;
  return { d: cmds.join(' '), minX, minY, maxX, maxY, segments };
}

function isPageBackground(
  shape: VectorShape,
  pageWidth: number,
  pageHeight: number,
): boolean {
  const w = shape.maxX - shape.minX;
  const h = shape.maxY - shape.minY;
  return w >= pageWidth * 0.9 && h >= pageHeight * 0.9;
}

export function extractVectorDiagramSvg(
  opList: OperatorListLike,
  ops: PdfOpsSubset,
  textItems: readonly PageTextItem[],
  pageWidth: number,
  pageHeight: number,
): Uint8Array | null {
  const stack: GraphicState[] = [];
  let state: GraphicState = {
    ctm: [...IDENTITY],
    stroke: 'rgb(0,0,0)',
    fill: 'rgb(0,0,0)',
    lineWidth: 1,
  };

  const strokeOps = new Set([
    ops.stroke,
    ops.closeStroke,
    ops.fillStroke,
    ops.eoFillStroke,
    ops.closeFillStroke,
    ops.closeEOFillStroke,
  ]);
  const fillOps = new Set([
    ops.fill,
    ops.eoFill,
    ops.fillStroke,
    ops.eoFillStroke,
    ops.closeFillStroke,
    ops.closeEOFillStroke,
  ]);
  const eoOps = new Set([ops.eoFill, ops.eoFillStroke, ops.closeEOFillStroke]);

  const shapes: VectorShape[] = [];

  for (let i = 0; i < opList.fnArray.length; i++) {
    const fn = opList.fnArray[i];
    const args = (opList.argsArray[i] ?? []) as unknown[];

    if (fn === ops.save) {
      stack.push({
        ctm: [...state.ctm],
        stroke: state.stroke,
        fill: state.fill,
        lineWidth: state.lineWidth,
      });
    } else if (fn === ops.restore) {
      const prev = stack.pop();
      if (prev) state = prev;
    } else if (fn === ops.transform && args.length >= 6) {
      state.ctm = multiplyMatrix(state.ctm, [
        Number(args[0]),
        Number(args[1]),
        Number(args[2]),
        Number(args[3]),
        Number(args[4]),
        Number(args[5]),
      ]);
    } else if (fn === ops.setLineWidth && typeof args[0] === 'number') {
      state.lineWidth = Math.max(0.5, args[0]);
    } else if (fn === ops.setStrokeRGBColor) {
      const c = colorFromArgs(args, false);
      if (c) state.stroke = c;
    } else if (fn === ops.setFillRGBColor) {
      const c = colorFromArgs(args, false);
      if (c) state.fill = c;
    } else if (fn === ops.setStrokeGray) {
      const c = colorFromArgs(args, true);
      if (c) state.stroke = c;
    } else if (fn === ops.setFillGray) {
      const c = colorFromArgs(args, true);
      if (c) state.fill = c;
    } else if (fn === ops.constructPath) {
      const paintOp = Number(args[0]);
      const dataList = args[1] as ArrayLike<ArrayLike<number>> | undefined;
      const buf = dataList?.[0];
      if (!buf || (!strokeOps.has(paintOp) && !fillOps.has(paintOp))) continue;
      const decoded = decodeConstructPath(buf, state.ctm, pageHeight);
      if (!decoded || decoded.segments < 1) continue;
      const shape: VectorShape = {
        ...decoded,
        stroke: strokeOps.has(paintOp) ? state.stroke : null,
        fill: fillOps.has(paintOp) ? state.fill : null,
        fillRule: eoOps.has(paintOp) ? 'evenodd' : null,
        lineWidth: state.lineWidth,
      };
      if (!isPageBackground(shape, pageWidth, pageHeight)) {
        shapes.push(shape);
      }
    }
  }

  const totalSegments = shapes.reduce((n, s) => n + s.segments, 0);
  if (shapes.length < 2 || totalSegments < 4) return null;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const s of shapes) {
    if (s.minX < minX) minX = s.minX;
    if (s.minY < minY) minY = s.minY;
    if (s.maxX > maxX) maxX = s.maxX;
    if (s.maxY > maxY) maxY = s.maxY;
  }

  const boxW = maxX - minX;
  const boxH = maxY - minY;
  if (boxW < 40 || boxH < 30) return null;

  const pad = 12;
  const vx = Math.max(0, minX - pad);
  const vy = Math.max(0, minY - pad);
  const vw = Math.min(pageWidth - vx, boxW + pad * 2);
  const vh = Math.min(pageHeight - vy, boxH + pad * 2);

  const labels: TextLabel[] = [];
  for (const item of textItems) {
    const str = item.str.trim();
    if (!str || item.transform.length < 6) continue;
    const x = item.transform[4];
    const y = pageHeight - item.transform[5];
    if (x >= vx && x <= vx + vw && y >= vy && y <= vy + vh) {
      const fontSize = Math.max(
        8,
        Math.min(
          24,
          item.height || Math.hypot(item.transform[0], item.transform[1]) || 10,
        ),
      );
      labels.push({ text: str, x, y, fontSize });
    }
  }

  const elements: string[] = [
    `<rect x="${fmt(vx)}" y="${fmt(vy)}" width="${fmt(vw)}" height="${fmt(vh)}" fill="#ffffff"/>`,
  ];
  for (const s of shapes) {
    const attrs = [
      `d="${s.d}"`,
      `fill="${s.fill ?? 'none'}"`,
      ...(s.fillRule ? [`fill-rule="${s.fillRule}"`] : []),
      ...(s.stroke
        ? [`stroke="${s.stroke}"`, `stroke-width="${fmt(s.lineWidth)}"`]
        : ['stroke="none"']),
    ];
    elements.push(`<path ${attrs.join(' ')}/>`);
  }
  for (const l of labels) {
    elements.push(
      `<text x="${fmt(l.x)}" y="${fmt(l.y)}" font-family="sans-serif" font-size="${fmt(l.fontSize)}" fill="#111111">${escapeXml(l.text)}</text>`,
    );
  }

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${fmt(vx)} ${fmt(vy)} ${fmt(vw)} ${fmt(vh)}" width="${Math.ceil(vw)}" height="${Math.ceil(vh)}">`,
    ...elements,
    '</svg>',
    '',
  ].join('\n');

  return new TextEncoder().encode(svg);
}
