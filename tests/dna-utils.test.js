import { describe, it, expect } from 'vitest';
import {
    cleanSequence,
    cleanAASequence,
    reverseComplement,
    highlightAA,
    highlightAAWithRange,
    findLongestORF,
    escapeHtml,
} from '../src/core/dna-utils.js';

describe('dna-utils', () => {
    describe('cleanSequence', () => {
        it('should convert to uppercase and remove non-ATCG characters', () => {
            expect(cleanSequence('atcg')).toBe('ATCG');
        });

        it('should strip whitespace and numbers', () => {
            expect(cleanSequence('AT CG\n123')).toBe('ATCG');
        });

        it('should handle empty input', () => {
            expect(cleanSequence('')).toBe('');
        });

        it('should handle mixed case with special characters', () => {
            expect(cleanSequence('AtCg-Nn')).toBe('ATCG');
        });
    });

    describe('cleanAASequence', () => {
        it('should keep only uppercase letters and asterisk', () => {
            expect(cleanAASequence('MEEP*')).toBe('MEEP*');
        });

        it('should strip numbers and spaces', () => {
            expect(cleanAASequence('M E E P 123 *')).toBe('MEEP*');
        });
    });

    describe('reverseComplement', () => {
        it('should reverse complement a simple sequence', () => {
            // A↔T, C↔G
            expect(reverseComplement('ATCG')).toBe('CGAT');
        });

        it('should handle palindromic sequences', () => {
            // GAATTC → reverse complement → GAATTC (EcoRI site)
            expect(reverseComplement('GAATTC')).toBe('GAATTC');
        });

        it('should return empty for empty input', () => {
            expect(reverseComplement('')).toBe('');
        });

        it('should handle longer sequences correctly', () => {
            const seq = 'ATGGCC';
            // complement: TACCGG, reversed: GGCCAT
            expect(reverseComplement(seq)).toBe('GGCCAT');
        });
    });

    describe('highlightAA', () => {
        it('should wrap M in aa-M span', () => {
            expect(highlightAA('M')).toContain('class="aa-M"');
            expect(highlightAA('M')).toContain('>M</span>');
        });

        it('should wrap * in aa-stop span', () => {
            expect(highlightAA('*')).toContain('class="aa-stop"');
            expect(highlightAA('*')).toContain('>*</span>');
        });

        it('should leave other letters unchanged', () => {
            expect(highlightAA('ALG')).toBe('ALG');
        });
    });

    describe('highlightAAWithRange', () => {
        it('should wrap matched range in mark tag', () => {
            const html = highlightAAWithRange('AAMEEPZZ', 2, 4);
            expect(html).toContain('<mark class="match-highlight">');
            expect(html).toContain('EEP</mark>');
        });

        it('should fallback to highlightAA when range is invalid', () => {
            expect(highlightAAWithRange('MAT', -1, 0)).toBe(highlightAA('MAT'));
        });
    });

    describe('findLongestORF', () => {
        it('should detect longest closed ORF from M to *', () => {
            expect(findLongestORF('AAMAA*MGGGGG*')).toEqual({
                start: 6,
                end: 13,
                length: 6,
                hasStop: true,
            });
        });

        it('should handle open ORF without stop codon', () => {
            expect(findLongestORF('AAMGGGG')).toEqual({
                start: 2,
                end: 7,
                length: 5,
                hasStop: false,
            });
        });

        it('should return null when no M exists', () => {
            expect(findLongestORF('AAAGGG*')).toBeNull();
        });
    });

    describe('escapeHtml', () => {
        it('should escape HTML special characters', () => {
            expect(escapeHtml('<script>"x"</script>')).toBe(
                '&lt;script&gt;&quot;x&quot;&lt;/script&gt;',
            );
        });
    });
});
