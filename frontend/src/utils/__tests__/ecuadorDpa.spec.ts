import { describe, it, expect } from 'vitest';
import {
  getEcuadorProvinces,
  getCantonsByProvince,
  getParishesByCanton,
  findCanonicalProvince,
  findCanonicalCanton,
  findCanonicalParish,
} from '../ecuadorDpa';

describe('ecuadorDpa official INEC catalog', () => {
  it('returns all 24 official provinces of Ecuador sorted alphabetically with proper accents', () => {
    const provinces = getEcuadorProvinces();
    expect(provinces).toHaveLength(24);
    expect(provinces.map((p) => p.name)).toContain('Bolívar');
    expect(provinces.map((p) => p.name)).toContain('Pichincha');
    expect(provinces.map((p) => p.name)).toContain('Guayas');
    expect(provinces.map((p) => p.name)).toContain('Galápagos');
  });

  it('returns cantons for a province matching accent- and case-insensitively', () => {
    const cantons = getCantonsByProvince('BOLIVAR');
    expect(cantons.length).toBeGreaterThanOrEqual(7);
    expect(cantons.map((c) => c.name)).toContain('Guaranda');
    expect(cantons.map((c) => c.name)).toContain('San Miguel');
    expect(cantons.map((c) => c.name)).toContain('Echeandía');
  });

  it('returns deduplicated official parishes for Guaranda including Guanujo once', () => {
    const parishes = getParishesByCanton('Bolívar', 'Guaranda');
    expect(parishes.length).toBeGreaterThan(5);
    const guanujoMatches = parishes.filter((p) => p.name === 'Guanujo');
    expect(guanujoMatches).toHaveLength(1);
    expect(parishes.map((p) => p.name)).toContain('Salinas');
  });

  it('returns empty arrays when parent selection is empty or unknown', () => {
    expect(getCantonsByProvince('')).toEqual([]);
    expect(getParishesByCanton('Bolívar', '')).toEqual([]);
    expect(getParishesByCanton('', 'Guaranda')).toEqual([]);
  });

  it('resolves legacy DB strings with different casing/accents to canonical catalog names', () => {
    expect(findCanonicalProvince('bolivar')).toBe('Bolívar');
    expect(findCanonicalProvince('BOLÍVAR')).toBe('Bolívar');
    expect(findCanonicalCanton('Bolívar', 'GUARANDA')).toBe('Guaranda');
    expect(findCanonicalParish('Bolívar', 'Guaranda', 'guanujo')).toBe('Guanujo');
  });
});
