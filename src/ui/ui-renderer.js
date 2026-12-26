import { highlightAA, highlightAAWithRange, findLongestORF } from '../core/dna-utils.js';
import { generateSixFrames } from '../core/translator.js';

let lastSixFrameResults = [];

export function getLastResults() {
    return lastSixFrameResults;
}

export function setWorkflowStage(stage) {
    const steps = Array.from(document.querySelectorAll('.workflow-step'));
    steps.forEach((step, index) => {
        step.classList.toggle('active', index + 1 === stage);
        step.classList.toggle('completed', index + 1 < stage);
    });
    document.querySelectorAll('.step-connector').forEach((connector, index) => {
        connector.classList.toggle('completed', index + 1 < stage);
    });
}

export function updateStats(aaLength, dnaLength) {
    const statNumbers = document.querySelectorAll('.guide-stat-num');
    if (statNumbers[0]) {
        statNumbers[0].textContent = aaLength.toLocaleString();
    }
    if (statNumbers[1]) {
        statNumbers[1].textContent = dnaLength.toLocaleString();
    }
    const sequenceMeta = document.getElementById('sequenceMeta');
    if (sequenceMeta) {
        sequenceMeta.textContent = dnaLength
            ? `${dnaLength.toLocaleString()} bp · ${aaLength.toLocaleString()} aa（最长框）`
            : '尚未输入序列';
    }

    const statusRight = document.querySelector('.statusbar span:last-child');
    if (statusRight) {
        if (dnaLength === 0) {
            statusRight.textContent = '⚪ 等待输入 DNA 序列';
        } else {
            statusRight.textContent = `✅ 6框翻译完成 · 最长框氨基酸数：${aaLength.toLocaleString()}`;
        }
    }
}

export function updateCurrentFragment(text) {
    const el = document.getElementById('currentFragmentInfo');
    if (el) {
        el.textContent = `📍 当前片段：${text}`;
    }
}

export function updateStatusLeft(text) {
    const statusLeft = document.querySelector('.statusbar span:first-child');
    if (statusLeft) {
        statusLeft.textContent = text;
    }
}

/**
 * 截取氨基酸序列前 N 个字符作为预览
 * @param {string} aaSeq - 完整氨基酸序列
 * @param {number} len - 预览长度
 * @returns {string}
 */
function getPreview(aaSeq, len = 80) {
    if (aaSeq.length <= len) {
        return aaSeq;
    }
    return aaSeq.slice(0, len) + '…';
}

/**
 * 为单个翻译框创建 DOM 行，带折叠/展开功能
 */
function createOrfRow(frame, idx) {
    const highlighted = highlightAA(frame.aaSequence);
    const previewText = getPreview(frame.aaSequence);

    const rowDiv = document.createElement('div');
    rowDiv.className = `orf-row ${frame.cssClass}`;
    rowDiv.dataset.frameIdx = idx;

    // 单选按钮
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'orfSelect';
    radio.value = idx;
    radio.className = 'orf-radio';

    // 折叠/展开按钮
    const collapseBtn = document.createElement('button');
    collapseBtn.className = 'orf-collapse-btn';
    collapseBtn.title = '点击折叠/展开';
    collapseBtn.innerHTML = '▼';
    collapseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleSingleFrame(rowDiv, collapseBtn);
    });

    // 标签
    const labelSpan = document.createElement('span');
    labelSpan.className = 'orf-label';
    const isReverse = idx >= 3;
    const frameNumber = (idx % 3) + 1;
    labelSpan.textContent = isReverse ? '反链' : '正链';
    labelSpan.className = 'orf-label frame-strand';
    labelSpan.setAttribute('aria-label', `${isReverse ? '反链' : '正链'}阅读框 ${frameNumber}`);

    const directionSpan = document.createElement('span');
    directionSpan.className = `frame-direction ${isReverse ? 'reverse' : 'forward'}`;
    directionSpan.setAttribute('aria-hidden', 'true');
    directionSpan.innerHTML = isReverse
        ? '<svg viewBox="0 0 18 14"><path d="M15 7H3m4-4L3 7l4 4"/></svg>'
        : '<svg viewBox="0 0 18 14"><path d="M3 7h12m-4-4 4 4-4 4"/></svg>';

    const frameIndex = document.createElement('span');
    frameIndex.className = `frame-index ${isReverse ? 'reverse' : 'forward'}`;
    frameIndex.textContent = `${isReverse ? '−' : '+'}${frameNumber}`;

    // 点击标签也可以折叠/展开
    labelSpan.style.cursor = 'pointer';
    labelSpan.title = '点击折叠/展开';
    labelSpan.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleSingleFrame(rowDiv, collapseBtn);
    });

    // 折叠时的预览文本
    const previewSpan = document.createElement('span');
    previewSpan.className = 'orf-preview';
    previewSpan.textContent = previewText;

    // 序列包裹容器
    const seqWrap = document.createElement('span');
    seqWrap.className = 'orf-seq-wrap';

    const longestORF = findLongestORF(frame.aaSequence);
    if (longestORF && longestORF.length >= 10) {
        const metaSpan = document.createElement('span');
        metaSpan.className = 'orf-meta';
        const statusLabel = longestORF.hasStop ? '完整' : '开放';
        metaSpan.textContent = `最长${statusLabel} ORF: ${longestORF.length} aa (${longestORF.start + 1}-${longestORF.end})`;
        seqWrap.appendChild(metaSpan);
    }

    const seqSpan = document.createElement('span');
    seqSpan.className = 'orf-seq';
    seqSpan.innerHTML = highlighted;
    seqWrap.appendChild(seqSpan);

    const headerWrap = document.createElement('span');
    headerWrap.className = 'orf-row-header';
    headerWrap.appendChild(radio);
    headerWrap.appendChild(collapseBtn);
    headerWrap.appendChild(directionSpan);
    headerWrap.appendChild(labelSpan);
    headerWrap.appendChild(frameIndex);

    rowDiv.appendChild(headerWrap);
    rowDiv.appendChild(previewSpan);
    rowDiv.appendChild(seqWrap);

    return rowDiv;
}

function updateToggleAllButton(container) {
    const rows = container.querySelectorAll('.orf-row');
    const toggleAllBtn = container.querySelector('.orf-toggle-all');
    if (!toggleAllBtn || rows.length === 0) {
        return;
    }
    const hasExpanded = Array.from(rows).some((row) => !row.classList.contains('collapsed'));
    toggleAllBtn.textContent = hasExpanded ? '折叠全部' : '展开全部';
}

/**
 * 切换单个翻译框的折叠状态
 */
function toggleSingleFrame(rowDiv, collapseBtn) {
    const isCollapsed = rowDiv.classList.toggle('collapsed');
    collapseBtn.innerHTML = isCollapsed ? '▶' : '▼';
    collapseBtn.title = isCollapsed ? '点击展开' : '点击折叠';
    rowDiv.querySelector('.orf-label').title = isCollapsed ? '点击展开' : '点击折叠';
    const container = rowDiv.closest('.card');
    if (container) {
        updateToggleAllButton(container);
    }
}

/**
 * 切换全部翻译框的折叠状态
 */
function toggleAllFrames(container) {
    const rows = container.querySelectorAll('.orf-row');
    if (rows.length === 0) {
        return;
    }

    // 判断当前状态：如果存在展开的，则全部折叠；否则全部展开
    const hasExpanded = Array.from(rows).some((row) => !row.classList.contains('collapsed'));
    const targetCollapsed = hasExpanded; // 如果存在展开的，就全部折叠

    rows.forEach((row) => {
        if (targetCollapsed) {
            row.classList.add('collapsed');
        } else {
            row.classList.remove('collapsed');
        }
        const btn = row.querySelector('.orf-collapse-btn');
        if (btn) {
            btn.innerHTML = targetCollapsed ? '▶' : '▼';
            btn.title = targetCollapsed ? '点击展开' : '点击折叠';
        }
        const label = row.querySelector('.orf-label');
        if (label) {
            label.title = targetCollapsed ? '点击展开' : '点击折叠';
        }
    });

    // 更新全局按钮文字
    const toggleAllBtn = container.querySelector('.orf-toggle-all');
    if (toggleAllBtn) {
        toggleAllBtn.textContent = targetCollapsed ? '展开全部' : '折叠全部';
    }
}

export function renderSixFrame(rawInput) {
    const { dna, frames } = generateSixFrames(rawInput);
    lastSixFrameResults = frames;
    setWorkflowStage(frames.length ? 2 : 1);
    window.ORF = window.ORF || {};
    window.ORF.lastSixFrameResults = frames;

    const container = document.getElementById('translationCard');
    if (!container) {
        return;
    }

    // 保存并重建 card 内容
    const titleDiv = container.querySelector('.card-title');
    container.innerHTML = '';
    if (titleDiv) {
        // 移除旧的全局折叠按钮（防止重复）
        const oldBtn = titleDiv.querySelector('.orf-toggle-all');
        if (oldBtn) {
            oldBtn.remove();
        }

        // 在标题上追加全局折叠按钮
        const toggleAllBtn = document.createElement('button');
        toggleAllBtn.className = 'orf-toggle-all';
        toggleAllBtn.textContent = '折叠全部';
        toggleAllBtn.title = '折叠/展开全部翻译框';
        toggleAllBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleAllFrames(container);
        });
        titleDiv.appendChild(toggleAllBtn);
        container.appendChild(titleDiv);
    }

    if (frames.length === 0) {
        const toggleAllBtn = container.querySelector('.orf-toggle-all');
        if (toggleAllBtn) {
            toggleAllBtn.style.display = 'none';
        }
        const emptyHint = document.createElement('div');
        emptyHint.className = 'orf-empty-hint';
        emptyHint.textContent = '请在上方输入 DNA 序列、加载示例或搜索基因以查看六框翻译结果。';
        container.appendChild(emptyHint);
        updateStats(0, 0);
        return;
    }

    // 自动 / 手动选择行
    const selectRow = document.createElement('div');
    selectRow.className = 'orf-select-row';
    selectRow.innerHTML = `
        <label class="orf-radio-label">
            <input type="radio" name="orfSelect" value="" checked> 自动 · 搜索全部 6 框
        </label>
    `;
    container.appendChild(selectRow);

    // 创建六个翻译框行
    frames.forEach((frame, idx) => {
        const rowDiv = createOrfRow(frame, idx);
        container.appendChild(rowDiv);
    });

    updateStats(Math.max(...frames.map((frame) => frame.aaSequence.length)), dna.length);
}

/**
 * 清除所有翻译框中的匹配片段高亮
 */
export function clearMatchHighlights() {
    document.querySelectorAll('.orf-row').forEach((row) => {
        row.classList.remove('match-flash');
        const idx = parseInt(row.dataset.frameIdx, 10);
        const seqSpan = row.querySelector('.orf-seq');
        if (seqSpan && lastSixFrameResults[idx]) {
            seqSpan.innerHTML = highlightAA(lastSixFrameResults[idx].aaSequence);
        }
    });
}

/**
 * 比对成功后：展开匹配阅读框并持续标出匹配片段
 * @param {number} frameIdx - 匹配的框索引 (0-5)
 * @param {number} matchStart - 匹配在序列中的起始位置 (0-based)
 * @param {number} matchLength - 匹配片段长度
 */
export function flashMatchingFrame(frameIdx, matchStart, matchLength) {
    clearMatchHighlights();

    const row = document.querySelector(`.orf-row[data-frame-idx="${frameIdx}"]`);
    if (!row) {
        return;
    }

    // 1) 在序列内精准高亮匹配片段
    const frame = lastSixFrameResults[frameIdx];
    const seqSpan = row.querySelector('.orf-seq');
    if (frame && seqSpan) {
        seqSpan.innerHTML = highlightAAWithRange(frame.aaSequence, matchStart, matchLength);
    }

    // 2) 自动展开
    const wasCollapsed = row.classList.contains('collapsed');
    if (wasCollapsed) {
        row.classList.remove('collapsed');
        const btn = row.querySelector('.orf-collapse-btn');
        if (btn) {
            btn.innerHTML = '▼';
            btn.title = '点击折叠';
        }
        const label = row.querySelector('.orf-label');
        if (label) {
            label.title = '点击折叠';
        }
        const container = row.closest('.card');
        if (container) {
            updateToggleAllButton(container);
        }
    }

    // 保持结果卡片在视野内，用户可通过“查看翻译位置”主动跳转
    row.classList.add('match-flash');
}
