import { FONTS } from './render/theme';

/** The site a story link comes from. The reel carries that site's name, address and hashtag. */
export type BrandId = 'banglapapers' | 'domka';
export type Brand = { name: string; site: string; hashtag: string; font: string; letterSpacing: number };

const BRANDS: Record<BrandId, Brand> = {
  banglapapers: {
    name: 'BanglaPapers', site: 'banglapapersbd.com', hashtag: '#BanglaPapers', font: FONTS.wordmark, letterSpacing: 2,
  },
  // Bangla letters join along the top line, so they are never spaced apart.
  domka: {
    name: 'দমকা বাংলা', site: 'domkabangla.onrender.com', hashtag: '#DomkaBangla', font: FONTS.headline, letterSpacing: 0,
  },
};

/** Stories and scripts made before brands existed have none: they are BanglaPapers. */
export const brandOf = (x: { brand?: BrandId }): Brand => BRANDS[x.brand ?? 'banglapapers'];
