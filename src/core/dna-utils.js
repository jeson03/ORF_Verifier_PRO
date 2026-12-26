export function cleanSequence(input) {
    return input.toUpperCase().replace(/[^ATCG]/g, '');
}

export function cleanAASequence(input) {
    return input.toUpperCase().replace(/[^A-Z\*]/g, '');
}

function getComplement(seq) {
    const map = { A: 'T', T: 'A', C: 'G', G: 'C' };
    return seq
        .split('')
        .map((base) => map[base] || base)
        .join('');
}

export function reverseComplement(seq) {
    return getComplement(seq).split('').reverse().join('');
}

export function highlightAA(aaSeq) {
    return aaSeq
        .replace(/M/g, '<span class="aa-M">M</span>')
        .replace(/\*/g, '<span class="aa-stop">*</span>');
}

/**
 * 高亮氨基酸序列，并可选对指定匹配区间包裹 <mark class="match-highlight">
 * @param {string} aaSeq - 完整氨基酸序列
 * @param {number} [matchStart=-1] - 匹配起始位置（0-based）
 * @param {number} [matchLength=0] - 匹配长度
 * @returns {string} HTML 字符串
 */
export function highlightAAWithRange(aaSeq, matchStart = -1, matchLength = 0) {
    if (matchStart < 0 || matchLength <= 0 || matchStart >= aaSeq.length) {
        return highlightAA(aaSeq);
    }
    const end = Math.min(aaSeq.length, matchStart + matchLength);
    const before = highlightAA(aaSeq.slice(0, matchStart));
    const matched = highlightAA(aaSeq.slice(matchStart, end));
    const after = highlightAA(aaSeq.slice(end));
    return `${before}<mark class="match-highlight">${matched}</mark>${after}`;
}

/**
 * 查找氨基酸序列中最长的完整 ORF（从 M 到下一个 *，或到序列末尾的未封闭 ORF）
 * @param {string} aaSeq - 氨基酸序列
 * @returns {{ start: number, end: number, length: number, hasStop: boolean } | null}
 */
export function findLongestORF(aaSeq) {
    let best = null;
    let i = 0;
    while (i < aaSeq.length) {
        const start = aaSeq.indexOf('M', i);
        if (start === -1) {
            break;
        }
        const stop = aaSeq.indexOf('*', start + 1);
        if (stop === -1) {
            const length = aaSeq.length - start;
            if (!best || length > best.length) {
                best = { start, end: aaSeq.length, length, hasStop: false };
            }
            break;
        }
        const length = stop - start;
        if (!best || length > best.length) {
            best = { start, end: stop + 1, length, hasStop: true };
        }
        i = stop + 1;
    }
    return best;
}

/**
 * 转义 HTML 特殊字符，防止 XSS
 * @param {string} str
 * @returns {string}
 */
export function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
