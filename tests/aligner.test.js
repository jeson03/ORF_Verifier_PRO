import { describe, it, expect } from 'vitest';
import { cleanAASequence } from '../src/core/dna-utils.js';
import { findBestSubstringMatch } from '../src/core/aligner.js';

describe('aligner - findBestSubstringMatch', () => {
    it('should return empty result for empty inputs', () => {
        const result = findBestSubstringMatch('', 'ABC');
        expect(result.matches).toBe(0);
        expect(result.alignment).toEqual([]);
    });

    it('should find exact match at position 0', () => {
        const result = findBestSubstringMatch('MEEP', 'MEEPQSDPS');
        expect(result.start).toBe(0);
        expect(result.matches).toBe(4);
    });

    it('should find best match with offset', () => {
        // Target:     MEEP
        // Long seq:   XXMEEPXX
        const result = findBestSubstringMatch('MEEP', 'XXMEEPXX');
        expect(result.start).toBe(2);
        expect(result.matches).toBe(4);
    });

    it('should handle partial matches', () => {
        // Target:  MEEP
        // Long:    MEAP (one mismatch)
        const result = findBestSubstringMatch('MEEP', 'MEAP');
        expect(result.matches).toBe(3);
        const mismatches = result.alignment.filter((a) => !a.match);
        expect(mismatches).toHaveLength(1);
        expect(mismatches[0].pos).toBe(3);
    });

    it('should find best match among multiple candidates', () => {
        // Target: MEEP
        // Long:   XXMEAP...MEEPZZ
        // The best match should be at the exact MEEP position
        const result = findBestSubstringMatch('MEEP', 'XXMEAPXXXMEEPZZ');
        expect(result.matches).toBe(4);
        expect(result.start).toBe(9); // position of exact MEEP
    });

    it('should handle target longer than search space', () => {
        const result = findBestSubstringMatch('MEEPQSD', 'MEEP');
        // When short >= long, it aligns from start with gaps
        expect(result.start).toBe(0);
        expect(result.alignment.length).toBe(7);
    });

    it('should return correct alignment objects', () => {
        const result = findBestSubstringMatch('MA', 'MA');
        expect(result.alignment).toEqual([
            { pos: 1, target: 'M', query: 'M', match: true },
            { pos: 2, target: 'A', query: 'A', match: true },
        ]);
    });
});

describe('dna-utils - cleanAASequence', () => {
    it('should clean amino acid sequences', () => {
        expect(cleanAASequence('MEEP*')).toBe('MEEP*');
    });

    it('should handle lowercase and spaces', () => {
        expect(cleanAASequence('me ep *')).toBe('MEEP*');
    });

    it('should strip numbers', () => {
        expect(cleanAASequence('M1E2E3P')).toBe('MEEP');
    });
});
