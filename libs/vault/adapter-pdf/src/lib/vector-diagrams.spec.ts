import {
  extractVectorDiagramSvg,
  type OperatorListLike,
  type PageTextItem,
  type PdfOpsSubset,
} from './vector-diagrams.js';

const OPS: PdfOpsSubset = {
  save: 10,
  restore: 11,
  transform: 12,
  constructPath: 91,
  setLineWidth: 2,
  setStrokeRGBColor: 58,
  setFillRGBColor: 59,
  setStrokeGray: 56,
  setFillGray: 57,
  stroke: 20,
  closeStroke: 21,
  fill: 22,
  eoFill: 23,
  fillStroke: 24,
  eoFillStroke: 25,
  closeFillStroke: 26,
  closeEOFillStroke: 27,
};

function rectPath(x: number, y: number, w: number, h: number): number[] {
  return [0, x, y, 1, x + w, y, 1, x + w, y + h, 1, x, y + h, 4];
}

function linePath(x1: number, y1: number, x2: number, y2: number): number[] {
  return [0, x1, y1, 1, x2, y2];
}

function circlePath(cx: number, cy: number, r: number): number[] {
  const k = r * 0.5523;
  return [
    0,
    cx + r,
    cy,
    2,
    cx + r,
    cy + k,
    cx + k,
    cy + r,
    cx,
    cy + r,
    2,
    cx - k,
    cy + r,
    cx - r,
    cy + k,
    cx - r,
    cy,
    2,
    cx - r,
    cy - k,
    cx - k,
    cy - r,
    cx,
    cy - r,
    2,
    cx + k,
    cy - r,
    cx + r,
    cy - k,
    cx + r,
    cy,
    4,
  ];
}

function buildOpList(entries: Array<[number, unknown[]]>): OperatorListLike {
  return {
    fnArray: entries.map(([fn]) => fn),
    argsArray: entries.map(([, args]) => args),
  };
}

function decodeSvg(bytes: Uint8Array | null): string | null {
  return bytes ? new TextDecoder().decode(bytes) : null;
}

describe('extractVectorDiagramSvg', () => {
  const pageWidth = 612;
  const pageHeight = 792;

  it('rejects hyperlink underlines and tiny end-cap squares in link blue', () => {
    const opList = buildOpList([
      [OPS.setFillRGBColor, ['#0000ee']],
      [OPS.setStrokeRGBColor, ['#0000ee']],
      [OPS.constructPath, [OPS.fill, [rectPath(72, 600, 0.8, 0.8)]]],
      [OPS.constructPath, [OPS.fill, [rectPath(220, 600, 0.8, 0.8)]]],
      [OPS.constructPath, [OPS.stroke, [linePath(72, 600, 220, 600)]]],
      [OPS.constructPath, [OPS.fill, [rectPath(72, 420, 0.8, 0.8)]]],
      [OPS.constructPath, [OPS.fill, [rectPath(310, 420, 0.8, 0.8)]]],
      [OPS.constructPath, [OPS.stroke, [linePath(72, 420, 310, 420)]]],
    ]);

    const result = extractVectorDiagramSvg(
      opList,
      OPS,
      [],
      pageWidth,
      pageHeight,
    );
    expect(result).toBeNull();
  });

  it('rejects numeric rgb(0,0,238) hyperlink underlines', () => {
    const opList = buildOpList([
      [OPS.setStrokeRGBColor, [0, 0, 238 / 255]],
      [OPS.setFillRGBColor, [0, 0, 238 / 255]],
      [OPS.constructPath, [OPS.stroke, [linePath(72, 600, 250, 600)]]],
      [OPS.constructPath, [OPS.stroke, [linePath(72, 560, 280, 560)]]],
      [OPS.constructPath, [OPS.fill, [rectPath(72, 520, 150, 1)]]],
      [OPS.constructPath, [OPS.fill, [rectPath(72, 480, 150, 1)]]],
    ]);

    const result = extractVectorDiagramSvg(
      opList,
      OPS,
      [],
      pageWidth,
      pageHeight,
    );
    expect(result).toBeNull();
  });

  it('rejects pages containing only bullet-point dots', () => {
    const opList = buildOpList([
      [OPS.setFillRGBColor, ['#000000']],
      [OPS.setStrokeRGBColor, ['#000000']],
      [OPS.constructPath, [OPS.fillStroke, [circlePath(80, 620, 2.65)]]],
      [OPS.constructPath, [OPS.fillStroke, [circlePath(80, 580, 2.65)]]],
      [OPS.constructPath, [OPS.fillStroke, [circlePath(80, 540, 2.65)]]],
      [OPS.constructPath, [OPS.fillStroke, [circlePath(80, 500, 2.65)]]],
    ]);

    const result = extractVectorDiagramSvg(
      opList,
      OPS,
      [],
      pageWidth,
      pageHeight,
    );
    expect(result).toBeNull();
  });

  it('rejects standalone horizontal and vertical separator rules', () => {
    const opList = buildOpList([
      [OPS.setFillRGBColor, ['#000000']],
      [OPS.constructPath, [OPS.fill, [rectPath(72, 700, 468, 0.8)]]],
      [OPS.constructPath, [OPS.fill, [rectPath(72, 120, 468, 0.8)]]],
      [OPS.constructPath, [OPS.fill, [rectPath(72, 120, 1.2, 580)]]],
    ]);

    const result = extractVectorDiagramSvg(
      opList,
      OPS,
      [],
      pageWidth,
      pageHeight,
    );
    expect(result).toBeNull();
  });

  it('rejects combined link underlines, bullets, and footnote rules', () => {
    const opList = buildOpList([
      [OPS.setFillRGBColor, ['#000000']],
      [OPS.constructPath, [OPS.fill, [rectPath(72, 100, 468, 0.8)]]],
      [OPS.constructPath, [OPS.fillStroke, [circlePath(80, 600, 2.65)]]],
      [OPS.constructPath, [OPS.fillStroke, [circlePath(80, 550, 2.65)]]],
      [OPS.setStrokeRGBColor, ['#0000ee']],
      [OPS.setFillRGBColor, ['#0000ee']],
      [OPS.constructPath, [OPS.fill, [rectPath(100, 500, 0.8, 0.8)]]],
      [OPS.constructPath, [OPS.stroke, [linePath(100, 500, 260, 500)]]],
    ]);

    const textItems: PageTextItem[] = [
      { str: 'Body paragraph text', transform: [12, 0, 0, 12, 100, 560] },
    ];

    const result = extractVectorDiagramSvg(
      opList,
      OPS,
      textItems,
      pageWidth,
      pageHeight,
    );
    expect(result).toBeNull();
  });

  it('rejects decorative promotional border frames made of thin bars', () => {
    const opList = buildOpList([
      [OPS.setFillRGBColor, ['#bc1a1f']],
      [OPS.constructPath, [OPS.fill, [rectPath(72, 567, 468, 11.3)]]],
      [OPS.constructPath, [OPS.fill, [rectPath(72, 514.5, 468, 11.3)]]],
      [OPS.constructPath, [OPS.fill, [rectPath(72, 514.5, 11.3, 63.8)]]],
      [OPS.constructPath, [OPS.fill, [rectPath(528.8, 514.5, 11.3, 63.8)]]],
    ]);

    const result = extractVectorDiagramSvg(
      opList,
      OPS,
      [],
      pageWidth,
      pageHeight,
    );
    expect(result).toBeNull();
  });

  it('rejects a single isolated callout rectangle', () => {
    const opList = buildOpList([
      [OPS.setStrokeRGBColor, ['#333333']],
      [OPS.constructPath, [OPS.stroke, [rectPath(72, 400, 468, 90)]]],
    ]);

    const result = extractVectorDiagramSvg(
      opList,
      OPS,
      [],
      pageWidth,
      pageHeight,
    );
    expect(result).toBeNull();
  });

  it('preserves a flowchart with boxes, connecting arrows, and labels', () => {
    const opList = buildOpList([
      [OPS.setStrokeRGBColor, ['#111111']],
      [OPS.constructPath, [OPS.stroke, [rectPath(80, 500, 120, 50)]]],
      [OPS.constructPath, [OPS.stroke, [rectPath(280, 500, 120, 50)]]],
      [OPS.constructPath, [OPS.stroke, [linePath(200, 525, 280, 525)]]],
    ]);
    const textItems: PageTextItem[] = [
      { str: 'Capture', transform: [12, 0, 0, 12, 115, 525] },
      { str: 'Organize', transform: [12, 0, 0, 12, 315, 525] },
    ];

    const svg = decodeSvg(
      extractVectorDiagramSvg(opList, OPS, textItems, pageWidth, pageHeight),
    );
    expect(svg).not.toBeNull();
    expect(svg).toContain('<svg ');
    expect(svg).toContain('Capture');
    expect(svg).toContain('Organize');
    expect(svg?.match(/<path /g)?.length).toBe(3);
  });

  it('crops a real diagram tightly and excludes distant page noise and body text', () => {
    const opList = buildOpList([
      [OPS.setStrokeRGBColor, ['#111111']],
      [OPS.constructPath, [OPS.stroke, [rectPath(100, 620, 100, 45)]]],
      [OPS.constructPath, [OPS.stroke, [rectPath(260, 620, 100, 45)]]],
      [OPS.constructPath, [OPS.stroke, [linePath(200, 642, 260, 642)]]],
      [OPS.setFillRGBColor, ['#000000']],
      [OPS.constructPath, [OPS.fillStroke, [circlePath(80, 220, 2.65)]]],
      [OPS.constructPath, [OPS.fill, [rectPath(72, 100, 468, 0.8)]]],
      [OPS.setStrokeRGBColor, ['#0000ee']],
      [OPS.constructPath, [OPS.stroke, [linePath(100, 200, 260, 200)]]],
    ]);
    const textItems: PageTextItem[] = [
      { str: 'Diagram Node', transform: [12, 0, 0, 12, 115, 640] },
      { str: 'Unrelated body paragraph', transform: [12, 0, 0, 12, 100, 220] },
    ];

    const svg = decodeSvg(
      extractVectorDiagramSvg(opList, OPS, textItems, pageWidth, pageHeight),
    );
    expect(svg).not.toBeNull();
    expect(svg).toContain('Diagram Node');
    expect(svg).not.toContain('Unrelated body paragraph');
    expect(svg).not.toContain('#0000ee');
    expect(svg?.match(/<path /g)?.length).toBe(3);
  });

  it('preserves a bar chart with narrow bars and axes', () => {
    const opList = buildOpList([
      [OPS.setStrokeRGBColor, ['#000000']],
      [OPS.constructPath, [OPS.stroke, [linePath(80, 300, 300, 300)]]],
      [OPS.constructPath, [OPS.stroke, [linePath(80, 300, 80, 460)]]],
      [OPS.setFillRGBColor, ['#2266aa']],
      [OPS.constructPath, [OPS.fill, [rectPath(100, 300, 10, 60)]]],
      [OPS.constructPath, [OPS.fill, [rectPath(130, 300, 10, 110)]]],
      [OPS.constructPath, [OPS.fill, [rectPath(160, 300, 10, 85)]]],
    ]);

    const svg = decodeSvg(
      extractVectorDiagramSvg(opList, OPS, [], pageWidth, pageHeight),
    );
    expect(svg).not.toBeNull();
    expect(svg?.match(/<path /g)?.length).toBe(5);
  });

  it('preserves a line chart with axes and a single plotted series', () => {
    const opList = buildOpList([
      [OPS.setStrokeRGBColor, ['#000000']],
      [OPS.constructPath, [OPS.stroke, [linePath(80, 300, 320, 300)]]],
      [OPS.constructPath, [OPS.stroke, [linePath(80, 300, 80, 460)]]],
      [OPS.setStrokeRGBColor, ['#cc3300']],
      [
        OPS.constructPath,
        [OPS.stroke, [[0, 90, 320, 1, 150, 370, 1, 210, 345, 1, 290, 440]]],
      ],
    ]);

    const svg = decodeSvg(
      extractVectorDiagramSvg(opList, OPS, [], pageWidth, pageHeight),
    );
    expect(svg).not.toBeNull();
    expect(svg?.match(/<path /g)?.length).toBe(3);
  });

  it('preserves a Venn diagram built from Bezier circles', () => {
    const opList = buildOpList([
      [OPS.setStrokeRGBColor, ['#222222']],
      [OPS.constructPath, [OPS.stroke, [circlePath(180, 450, 60)]]],
      [OPS.constructPath, [OPS.stroke, [circlePath(250, 450, 60)]]],
    ]);

    const svg = decodeSvg(
      extractVectorDiagramSvg(opList, OPS, [], pageWidth, pageHeight),
    );
    expect(svg).not.toBeNull();
    expect(svg?.match(/<path /g)?.length).toBe(2);
  });
});
