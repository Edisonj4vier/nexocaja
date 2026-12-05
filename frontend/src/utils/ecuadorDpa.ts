import {
  getProvincias,
  getCantones,
  getParroquias,
} from '@lobo.cyber.ec/ecuador-geo';
import { PROVINCES_ECUADOR } from './ecuadorianIdValidator';

export interface DpaOption {
  code: string;
  name: string;
}

const LOWERCASE_CONNECTORS = new Set([
  'de',
  'del',
  'la',
  'las',
  'los',
  'el',
  'y',
  'e',
  'en',
  'a',
  'al',
]);

export function normalizeGeoKey(value: string | null | undefined): string {
  return (value || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

function toSpanishTitleCase(raw: string): string {
  const words = raw.trim().toLowerCase().split(/\s+/);
  return words
    .map((word, index) => {
      if (!word) return '';
      if (index > 0 && LOWERCASE_CONNECTORS.has(word)) {
        return word;
      }
      // Preserve parenthesized segments like (Catanahuán Grande)
      if (word.startsWith('(') && word.length > 1) {
        return `(${word[1].toUpperCase()}${word.slice(2)}`;
      }
      return `${word[0].toUpperCase()}${word.slice(1)}`;
    })
    .join(' ');
}

let cachedProvinces: DpaOption[] | null = null;

export function getEcuadorProvinces(): DpaOption[] {
  if (cachedProvinces) return cachedProvinces;

  cachedProvinces = getProvincias()
    .map((prov) => ({
      code: prov.codigo,
      name: PROVINCES_ECUADOR[prov.codigo] || toSpanishTitleCase(prov.nombre),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));

  return cachedProvinces;
}

function findProvinceOption(provinceName: string | null | undefined): DpaOption | undefined {
  const target = normalizeGeoKey(provinceName);
  if (!target) return undefined;
  return getEcuadorProvinces().find((p) => normalizeGeoKey(p.name) === target);
}

export function getCantonsByProvince(provinceName: string | null | undefined): DpaOption[] {
  const province = findProvinceOption(provinceName);
  if (!province) return [];

  const seen = new Set<string>();
  const options: DpaOption[] = [];

  for (const canton of getCantones(province.code)) {
    const key = normalizeGeoKey(canton.nombre);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    options.push({
      code: canton.codigo,
      name: toSpanishTitleCase(canton.nombre),
    });
  }

  return options.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export function getParishesByCanton(
  provinceName: string | null | undefined,
  cantonName: string | null | undefined,
): DpaOption[] {
  const province = findProvinceOption(provinceName);
  if (!province) return [];

  const targetCanton = normalizeGeoKey(cantonName);
  if (!targetCanton) return [];

  const canton = getCantonsByProvince(province.name).find(
    (c) => normalizeGeoKey(c.name) === targetCanton,
  );
  if (!canton) return [];

  const seen = new Set<string>();
  const options: DpaOption[] = [];

  for (const parish of getParroquias(province.code, canton.code)) {
    const key = normalizeGeoKey(parish.nombre);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    options.push({
      code: parish.codigo,
      name: toSpanishTitleCase(parish.nombre),
    });
  }

  return options.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export function findCanonicalProvince(raw: string | null | undefined): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  return findProvinceOption(trimmed)?.name || trimmed;
}

export function findCanonicalCanton(
  provinceName: string | null | undefined,
  raw: string | null | undefined,
): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const target = normalizeGeoKey(trimmed);
  const match = getCantonsByProvince(provinceName).find(
    (c) => normalizeGeoKey(c.name) === target,
  );
  return match?.name || trimmed;
}

export function findCanonicalParish(
  provinceName: string | null | undefined,
  cantonName: string | null | undefined,
  raw: string | null | undefined,
): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const target = normalizeGeoKey(trimmed);
  const match = getParishesByCanton(provinceName, cantonName).find(
    (p) => normalizeGeoKey(p.name) === target,
  );
  return match?.name || trimmed;
}
