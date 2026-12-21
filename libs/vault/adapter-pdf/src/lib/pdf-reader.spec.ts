import { isExtractableRasterImage } from './pdf-reader.js';

describe('isExtractableRasterImage', () => {
  it('rejects images smaller than the minimum dimension', () => {
    expect(isExtractableRasterImage(23, 200)).toBe(false);
    expect(isExtractableRasterImage(200, 23)).toBe(false);
    expect(isExtractableRasterImage(16, 16)).toBe(false);
  });

  it('rejects decorative horizontal and vertical divider strips with extreme aspect ratios', () => {
    expect(isExtractableRasterImage(1198, 26)).toBe(false);
    expect(isExtractableRasterImage(26, 1198)).toBe(false);
    expect(isExtractableRasterImage(600, 40)).toBe(false);
    expect(isExtractableRasterImage(40, 600)).toBe(false);
  });

  it('rejects thin decorative ornament strips', () => {
    expect(isExtractableRasterImage(240, 30)).toBe(false);
    expect(isExtractableRasterImage(30, 240)).toBe(false);
  });

  it('preserves genuine book figures, charts, wide banners, and small icons', () => {
    expect(isExtractableRasterImage(1030, 754)).toBe(true);
    expect(isExtractableRasterImage(1326, 2000)).toBe(true);
    expect(isExtractableRasterImage(1080, 240)).toBe(true);
    expect(isExtractableRasterImage(1000, 120)).toBe(true);
    expect(isExtractableRasterImage(423, 300)).toBe(true);
    expect(isExtractableRasterImage(34, 43)).toBe(true);
  });
});
