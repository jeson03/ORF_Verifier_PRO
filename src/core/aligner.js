import { cleanAASequence, cleanSequence, escapeHtml } from './dna-utils.js';
import {
    getLastResults,
    flashMatchingFrame,
    clearMatchHighlights,
    setWorkflowStage,
} from '../ui/ui-renderer.js';
import { toast } from '../ui/toast.js';

const HTML2CANVAS_CDN =
    'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';

let html2canvasPromise = null;

function loadHtml2Canvas() {
    if (typeof window.html2canvas === 'function') {
        return Promise.resolve(window.html2canvas);
    }
    if (html2canvasPromise) {
        return html2canvasPromise;
    }
    html2canvasPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = HTML2CANVAS_CDN;
        script.async = true;
        script.onload = () => {
            if (typeof window.html2canvas === 'function') {
                resolve(window.html2canvas);
            } else {
                html2canvasPromise = null;
                reject(new Error('html2canvas 加载异常'));
            }
        };
        script.onerror = () => {
            html2canvasPromise = null;
            reject(new Error('截图组件加载失败，请检查网络连接'));
        };
        document.head.appendChild(script);
    });
    return html2canvasPromise;
}

window.lastComparison = null;

export function findBestSubstringMatch(shortSeq, longSeq) {
    const shortLen = shortSeq.length;
    const longLen = longSeq.length;
    if (shortLen === 0 || longLen === 0) {
        return { start: 0, matches: 0, alignment: [] };
    }
    if (shortLen >= longLen) {
        const alignment = [];
        let matches = 0;
        for (let i = 0; i < longLen; i++) {
            const aaShort = shortSeq[i] || '';
            const aaLong = longSeq[i] || '';
            const isMatch = aaShort === aaLong;
            if (isMatch) {
                matches++;
            }
            alignment.push({ pos: i + 1, target: aaShort, query: aaLong, match: isMatch });
        }
        for (let i = longLen; i < shortLen; i++) {
            alignment.push({ pos: i + 1, target: shortSeq[i], query: '', match: false });
        }
        return { start: 0, matches, alignment };
    }
    let bestStart = 0;
    let bestMatches = -1;
    let bestAlignment = [];
    const maxStart = longLen - shortLen;
    for (let start = 0; start <= maxStart; start++) {
        let matches = 0;
        const currentAlignment = [];
        for (let i = 0; i < shortLen; i++) {
            const aaShort = shortSeq[i];
            const aaLong = longSeq[start + i];
            const isMatch = aaShort === aaLong;
            if (isMatch) {
                matches++;
            }
            currentAlignment.push({ pos: i + 1, target: aaShort, query: aaLong, match: isMatch });
        }
        if (matches > bestMatches) {
            bestMatches = matches;
            bestStart = start;
            bestAlignment = currentAlignment;
        }
    }
    return { start: bestStart, matches: bestMatches, alignment: bestAlignment };
}

function buildAlignedSequence(alignment, type, plainText = false) {
    let html = plainText ? '' : '<span class="aligned-seq">';
    alignment.forEach((item) => {
        const raw = type === 'target' ? item.target : item.query;
        const aa = raw || '-';
        if (plainText) {
            html += aa;
        } else if (item.match) {
            html += escapeHtml(aa);
        } else {
            html += `<span class="diff-highlight">${escapeHtml(aa)}</span>`;
        }
    });
    if (!plainText) {
        html += '</span>';
    }
    return html;
}

/**
 * 重置比对结果框与高亮状态
 */
export function resetComparison() {
    window.lastComparison = null;
    clearMatchHighlights();
    const resultBox = document.querySelector('.result-box');
    if (!resultBox) {
        return;
    }
    resultBox.classList.remove('is-stale');
    const jumpButton = document.getElementById('jumpToMatch');
    if (jumpButton) {
        jumpButton.disabled = true;
    }
    setWorkflowStage(getLastResults().length ? 2 : 1);
    resultBox.innerHTML = `
        <div class="result-summary result-placeholder">等待 DNA 与氨基酸序列</div>
        <div class="result-hint">匹配结果会显示阅读框、链方向、位置和差异。</div>
    `;
}

/**
 * 当输入 DNA 序列变化时，标记现有比对结果为已过期
 */
export function markComparisonStale() {
    clearMatchHighlights();
    if (!window.lastComparison) {
        return;
    }
    window.lastComparison = null;
    const resultBox = document.querySelector('.result-box');
    if (!resultBox) {
        return;
    }
    resultBox.classList.add('is-stale');
    const jumpButton = document.getElementById('jumpToMatch');
    if (jumpButton) {
        jumpButton.disabled = true;
    }
    const summary = resultBox.querySelector('.result-summary');
    if (summary) {
        summary.textContent = '⚠️ 序列已变更，请重新点击「开始比对」';
    }
}

function getInputSequenceRange(frameIdx, aaStart, aaLength) {
    const dnaInput = document.getElementById('dnaInput');
    const dnaLength = dnaInput ? cleanSequence(dnaInput.value).length : 0;
    const frameOffset = frameIdx % 3;
    const firstBaseOnTranslatedStrand = frameOffset + aaStart * 3;
    const nucleotideLength = aaLength * 3;

    if (frameIdx < 3) {
        return {
            start: firstBaseOnTranslatedStrand + 1,
            end: Math.min(dnaLength, firstBaseOnTranslatedStrand + nucleotideLength),
        };
    }

    return {
        start: Math.max(1, dnaLength - firstBaseOnTranslatedStrand - nucleotideLength + 1),
        end: dnaLength - firstBaseOnTranslatedStrand,
    };
}

export function runComparison() {
    const targetInput = document.querySelector('.compare-input');
    if (!targetInput) {
        return;
    }
    const targetSeq = cleanAASequence(targetInput.value);
    if (targetSeq.length === 0) {
        toast.warning('请在比对框中输入有效的氨基酸序列');
        return;
    }
    const frames = getLastResults();
    if (!frames || frames.length === 0) {
        toast.warning('请先在左侧输入 DNA 序列并完成翻译');
        return;
    }

    let selectedFrames = frames;
    let manualLabel = null;
    const selectedRadio = document.querySelector('input[name="orfSelect"]:checked');
    if (selectedRadio && selectedRadio.value !== '') {
        const idx = parseInt(selectedRadio.value, 10);
        if (idx >= 0 && idx < frames.length) {
            selectedFrames = [frames[idx]];
            manualLabel = frames[idx].label;
        }
    }

    let bestResult = null;
    let bestFrame = null;
    let bestFrameIdx = -1;
    let bestMatches = -1;
    let bestSubStart = 0;
    const tiedFrames = [];

    selectedFrames.forEach((frame) => {
        const { start, matches, alignment } = findBestSubstringMatch(targetSeq, frame.aaSequence);
        const matchPercent =
            targetSeq.length > 0 ? ((matches / targetSeq.length) * 100).toFixed(1) : '0.0';
        if (matches > bestMatches) {
            bestMatches = matches;
            bestResult = {
                alignment,
                matchCount: matches,
                total: targetSeq.length,
                percentage: matchPercent,
            };
            bestFrame = frame;
            bestFrameIdx = frames.indexOf(frame);
            bestSubStart = start;
            tiedFrames.length = 0;
        } else if (matches === bestMatches && matches > 0) {
            tiedFrames.push(frame.label);
        }
    });

    if (!bestFrame || !bestResult) {
        return;
    }

    const resultBox = document.querySelector('.result-box');
    if (!resultBox) {
        return;
    }
    resultBox.classList.remove('is-stale');

    const modeText = manualLabel ? `【手动：${manualLabel}】` : '【自动扫描】';
    const matchEnd = bestSubStart + Math.min(targetSeq.length, bestFrame.aaSequence.length);
    const tieText =
        tiedFrames.length > 0
            ? `（另有 ${tiedFrames.length} 个框得分相同：${tiedFrames.join('、')}）`
            : '';

    const matchedLength = Math.min(targetSeq.length, bestFrame.aaSequence.length);
    const dnaRange = getInputSequenceRange(bestFrameIdx, bestSubStart, matchedLength);
    const summaryText = `最佳匹配 ${modeText}：${bestFrame.label}，氨基酸 ${bestSubStart + 1}-${matchEnd} aa，输入序列 ${dnaRange.start}-${dnaRange.end} bp，匹配 ${bestResult.matchCount}/${bestResult.total} (${bestResult.percentage}%)${tieText}`;
    const isExact = parseFloat(bestResult.percentage) >= 100;
    const summaryIcon = isExact ? '✅' : '🔎';

    let alignmentHTML = '<div class="alignment-block">';
    alignmentHTML += `<strong>目标片段</strong> (长度 ${targetSeq.length} aa)：<br>`;
    alignmentHTML += buildAlignedSequence(bestResult.alignment, 'target');
    alignmentHTML += `<br><strong>参考区域</strong> (${escapeHtml(bestFrame.label)}，位点 ${bestSubStart + 1}-${matchEnd})：<br>`;
    alignmentHTML += buildAlignedSequence(bestResult.alignment, 'query');
    alignmentHTML += '</div>';

    resultBox.innerHTML = `
        <div class="match-result-heading">
            <span class="match-state ${isExact ? 'exact' : 'review'}">${isExact ? '完全匹配' : '需复核'}</span>
            <div class="result-summary">${summaryIcon} 连续片段匹配 ${escapeHtml(modeText)}${tieText ? ` ${escapeHtml(tieText)}` : ''}</div>
        </div>
        <div class="result-metrics">
            <div><span>阅读框</span><strong>${escapeHtml(bestFrame.label)}</strong></div>
            <div><span>氨基酸位置</span><strong>${bestSubStart + 1}–${matchEnd} aa</strong></div>
            <div><span>输入序列位置</span><strong>${dnaRange.start}–${dnaRange.end} bp</strong></div>
            <div><span>一致率</span><strong>${bestResult.percentage}%</strong></div>
        </div>
        <div class="result-hint coordinate-hint">碱基位置按清理后的输入序列计数（1-based）</div>
        ${alignmentHTML}
    `;
    setWorkflowStage(3);
    const jumpButton = document.getElementById('jumpToMatch');
    if (jumpButton) {
        jumpButton.disabled = false;
    }

    // 展开并标记匹配阅读框，保留结果卡片在当前视野
    if (bestFrameIdx >= 0) {
        flashMatchingFrame(bestFrameIdx, bestSubStart, targetSeq.length);
    }

    window.lastComparison = {
        summary: summaryText,
        targetLabel: `目标片段 (长度 ${targetSeq.length} aa)`,
        queryLabel: `参考区域 (${bestFrame.label}，位点 ${bestSubStart + 1}-${matchEnd})`,
        targetText: buildAlignedSequence(bestResult.alignment, 'target', true),
        queryText: buildAlignedSequence(bestResult.alignment, 'query', true),
        resultBoxRef: resultBox,
    };
}

export function exportComparisonText() {
    const comp = window.lastComparison;
    if (!comp) {
        toast.warning('请先进行比对');
        return;
    }
    const text = `${comp.summary}\n\n${comp.targetLabel}:\n${comp.targetText}\n\n${comp.queryLabel}:\n${comp.queryText}`;
    navigator.clipboard
        .writeText(text)
        .then(() => {
            toast.success('比对报告已复制到剪贴板');
        })
        .catch(() => {
            const textarea = document.createElement('textarea');
            textarea.value = text;
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
            toast.success('比对报告已复制到剪贴板');
        });
}

export async function exportComparisonImage() {
    const comp = window.lastComparison;
    if (!comp || !comp.resultBoxRef) {
        toast.warning('请先进行比对');
        return;
    }
    try {
        const html2canvasFn = await loadHtml2Canvas();
        const canvas = await html2canvasFn(comp.resultBoxRef, {
            backgroundColor: '#f1f5f9',
            scale: 2,
        });
        canvas.toBlob((blob) => {
            if (!blob) {
                toast.error('截图生成失败');
                return;
            }
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `比对结果_${new Date().toISOString().slice(0, 10)}.png`;
            a.click();
            URL.revokeObjectURL(url);
            toast.success('截图已导出');
        });
    } catch (err) {
        toast.error('截图失败：' + err.message);
    }
}
