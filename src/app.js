import { renderSixFrame, updateCurrentFragment, updateStatusLeft } from './ui/ui-renderer.js';
import {
    parseFAI,
    parseCoordinate,
    extractSequence,
    countMainChromosomes,
} from './services/fasta-loader.js';
import { fetchGeneCDS } from './services/gene-fetcher.js';
import { fetchGeneSequence, checkEnsemblStatus, REMOTE_EXAMPLES } from './services/api-examples.js';
import { saveHistory, getHistory, deleteHistory, clearHistory } from './services/history.js';
import {
    runComparison,
    resetComparison,
    markComparisonStale,
    exportComparisonText,
    exportComparisonImage,
} from './core/aligner.js';
import { escapeHtml } from './core/dna-utils.js';
import { toast } from './ui/toast.js';

let faiIndex = null;
let faFile = null;

// ---- 通用加载状态切换 ----
function setLoading(btn, loading, originalHTML) {
    if (loading) {
        btn.disabled = true;
        btn.dataset.originalHTML = btn.innerHTML;
        btn.innerHTML = '<span class="spinner"></span> ' + (originalHTML || '处理中...');
    } else {
        btn.disabled = false;
        if (btn.dataset.originalHTML) {
            btn.innerHTML = btn.dataset.originalHTML;
            delete btn.dataset.originalHTML;
        }
    }
}

// ---- 示例序列库 ----
const TP53_DEMO_PEPTIDE = 'MEEPQSDPSVEPPLSQETFSDLWKLLPENNVL';

const EXAMPLES = {
    tp53: {
        label: 'TP53 编码区',
        seq: 'ATGGAGGAGCCGCAGTCAGATCCTAGCGTCGAGCCCCCTCTGAGTCAGGAAACATTTTCAGACCTATGGAAACTACTTCCTGAAAACAACGTTCTGTCCCCCTTGCCGTCCCAAGCAATGGATGATTTGATGCTGTCCCCGGACGATATTGAACAATGGTTCACTGAAGACCCAGGTCCAGATGAAGCTCCCAGAATGCCAGAGGCTGCTCCCCGCGTGGCCCCTGCACCAGCAGCTCCTACACCGGCGGCCCCTGCACCAGCCCCCTCCTGGCCCCTGTCATCTTCTGTCCCTTCCCAGAAAACCTACCAGGGCAGCTACGGTTTCCGTCTGGGCTTCTTGCATTCTGGGACAGCCAAGTCTGTGACTTGCACGTACTCCCCTGCCCTCAACAAGATGTTTTGCCAACTGGCCAAGACCTGCCCTGTGCAGCTGTGGGTTGATTCCACACCCCCGCCCGGCACCCGCGTCCGCGCCATGGCCATCTACAAGCAGTCACAGCACATGACGGAGGTTGTGAGGCGCTGCCCCCACCATGAGCGCTGCTCAGATAGCGATGGTCTGGCCCCTCCTCAGCATCTTATCCGAGTGGAAGGAAATTTGCGTGTGGAGTATTTGGATGACAGAAACACTTTTCGACATAGTGTGGTGGTGCCCTATGAGCCGCCTGAGGTTGGCTCTGACTGTACCACCATCCACTACAACTACATGTGTAACAGTTCCTGCATGGGCGGCATGAACCGGAGGCCCATCCTCACCATCATCACACTGGAAGACTCCAGTGGTAATCTACTGGGACGGAACAGCTTTGAGGTGCGTGTTTGTGCCTGTCCTGGGAGAGACCGGCGCACAGAGGAAGAGAATCTCCGCAAGAAAGGGGAGCCTCACCACGAGCTGCCCCCAGGGAGCACTAAGCGAGCACTGCCCAACAACACCAGCTCCTCTCCCCAGCCAAAGAAGAAACCACTGGATGGAGAATATTTCACCCTTCAGATCCGTGGGCGTGAGCGCTTCGAGATGTTCCGAGAGCTGAATGAGGCCTTGGAACTCAAGGATGCCCAGGCTGGGAAGGAGCCAGGGGGGAGCAGGGCTCACTCCAGCCACCTGAAGTCCAAAAAGGGTCAGTCTACCTCCCGCCATAAAAAACTCATGTTCAAGACAGAAGGGCCTGACTCAGACTGAC',
    },
    'dusp22-his': {
        label: 'DUSP22 (带His标签)',
        seq: 'ATGGGCCATCATCATCATCATCACAGCAGCGGCCGCGGTGCGATGAGCAACGGCTGCATGAACAAGATCCTACCCATCCTGGGCTCCAACCGCTCCGTGCACCGCGAGGACTTCGAGGACGACTACGACGACGACGACGACGACGACGACGACTACGACGACGACGACGACTACGACGACGACGACTAAGTAA',
    },
    'brca1-fragment': {
        label: 'BRCA1 外显子11片段',
        seq: 'ATGGATTTATCTGCTCTTCGCGTTGAAGAAGTACAAAATGTCATTAATGCTATGCAGAAAATCTTAGAGTGTCCCATCTGTCTGGAGTTGATCAAGGAACCTGTCTCCACAAAGTGTGACCACATATTTTGCAAATTTTGCATGCTGAAACTTCTCAACCAGAAGAAAGGGCCTTCACAGTGTCCTTTATGTAAGAATGATATAACCAAAAGGAGCCTACAAGAAAGTACGAGATTTAGTCAACTTGTTGAAGAGCTATTGAAAATCATTTGTGCTTTTCAGCTTGACACAGGTTTGGAGTATGCAAACAGCTATAATTTTGCAAAAAAGGAAAATAACTCTCCTGAACATCTAAAAGATGAAGTTTCTATCATCCAAAGTATGGGCTACAGAAACCGTGCCAAAAGACTTCTACAGAGTGAACCCGAAAATCCTTCCTTGCAGGAAACCAGTCTCAGTGTCCAACTCTCTAACCTTGGAACTGTGAGAACTCTGAGGACAAAGCAGCGGATACAACCTCAAAAGACGTCTGGCTACATTGAAGTTGGGAGCTGAG',
    },
    'egfr-kinase': {
        label: 'EGFR 激酶域',
        seq: 'ATGCGACCCTCCGGGACGGCCGGGGCAGCGCTCCTGGCGCTGCTGGCTGCGCTCTGCCCGGCGAGTCGGGCTCTGGAGGAAAAGAAAGTTTGCCAAGGCACGAGTAACAAGCTCACGCAGTTGGGCACTTTTGAAGATCATTTTCTCAGCCTCCAGAGGATGTTCAATAACTGTGAGGTGGTCCTTGGGAATTTGGAAATTACCTATGTGCAGAGGAATTATGATCTTTCCTTCTTAAAGACCATCCAGGAGGTGGCTGGTTATGTCCTCATTGCCCTCAACACAGTGGAGCGAATTCCTTTGGAAAACCTGCAGATCATCAGAGGAAATATGTACTACGAAAATTCCTATGCCTTAGCAGTCTTATCTAACTATGATGCAAATAAAACCGGACTGAAGGAGCTGCCCATGAGAAATTTACAGGAAATCCTGCATGGCGCCGTGCGGTTCAGCAACAACCCTGCCCTGTGCAACGTGGAGAGCATCCAGTGGCGGGACATAGTCAGCAGTGACTTTCTCAGCAACATGTCGATGGACTTCCAGAACCACCTGGGCAGCTGCCAAAAGTGTGATCCAAGCTGTCCCAATGGGAGCTGCTGGGGTGCAGGAGAGGAGAACTGCCAGAAACTGACCAAAATCATCTGTGCCCAGCAGTGCTCCGGGCGCTGCCGTGGCAAGTCCCCCAGTGACTGCTGC',
    },
};

function getGenomeStatusPrefix() {
    if (faFile && faiIndex) {
        return `📂 当前基因组：${faFile.name} (${countMainChromosomes(faiIndex)} 条主染色体)`;
    }
    return '📂 当前基因组：未加载';
}

document.addEventListener('DOMContentLoaded', () => {
    const inputTextarea = document.getElementById('dnaInput');
    const clearBtn = document.getElementById('clearBtn');
    const exampleBtn = document.getElementById('exampleBtn');
    const exampleMenu = document.getElementById('exampleMenu');
    const compareBtn = document.getElementById('compareBtn');
    const dbDot = document.getElementById('dbDot');
    const dbStatusText = document.getElementById('dbStatusText');

    // ---- 真实检测 Ensembl API 状态 ----
    checkEnsemblStatus().then((online) => {
        if (!dbDot || !dbStatusText) {
            return;
        }
        dbDot.classList.remove('checking', 'offline');
        if (online) {
            dbStatusText.textContent = 'Ensembl API 在线';
        } else {
            dbDot.classList.add('offline');
            dbStatusText.textContent = 'Ensembl API 离线';
        }
    });

    function loadExample(key) {
        const example = EXAMPLES[key];
        if (!example) {
            toast.warning('该示例暂不可用');
            return false;
        }
        inputTextarea.value = example.seq;
        renderSixFrame(example.seq);
        markComparisonStale();
        updateCurrentFragment(`${example.label}（本地示例）`);
        updateStatusLeft(`${getGenomeStatusPrefix()} | 📍 示例：${example.label}`);
        saveHistory(`示例 ${example.label}`, example.seq, Math.floor(example.seq.length / 3));
        return true;
    }

    const loadPairExampleBtn = document.getElementById('loadPairExample');
    loadPairExampleBtn.addEventListener('click', () => {
        if (!loadExample('tp53')) {
            return;
        }
        document.querySelector('.compare-input').value = TP53_DEMO_PEPTIDE;
        toast.info('已载入 TP53 DNA 与对应氨基酸片段，点击「定位片段」查看结果');
    });

    // ---- 翻译功能 ----
    let translateTimer;
    inputTextarea.addEventListener('input', () => {
        clearTimeout(translateTimer);
        translateTimer = setTimeout(() => {
            const val = inputTextarea.value;
            renderSixFrame(val);
            markComparisonStale();
            if (val.trim() === '') {
                updateCurrentFragment('尚未载入序列');
                updateStatusLeft(`${getGenomeStatusPrefix()} | 📍 无定位`);
            } else {
                updateCurrentFragment('手动输入序列');
                updateStatusLeft(`${getGenomeStatusPrefix()} | 📍 手动输入`);
            }
        }, 300);
    });

    clearBtn.addEventListener('click', () => {
        inputTextarea.value = '';
        renderSixFrame('');
        resetComparison();
        updateCurrentFragment('尚未载入序列');
        updateStatusLeft(`${getGenomeStatusPrefix()} | 📍 无定位`);
    });

    // ---- 示例库下拉菜单 ----
    exampleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        exampleMenu.classList.toggle('show');
    });

    // ========== 导航栏：示例库模态框 + 在线下载 ==========
    const navExamples = document.getElementById('navExamples');
    const exampleModal = document.getElementById('exampleModal');
    const closeExampleModal = document.getElementById('closeExampleModal');

    navExamples.addEventListener('click', (e) => {
        e.preventDefault();
        exampleModal.classList.add('show');
    });

    closeExampleModal.addEventListener('click', () => {
        exampleModal.classList.remove('show');
    });

    exampleModal.addEventListener('click', (e) => {
        if (e.target === exampleModal) {
            exampleModal.classList.remove('show');
        }
    });

    // 本地示例卡片点击
    exampleModal.querySelectorAll('.example-card').forEach((card) => {
        card.addEventListener('click', () => {
            const key = card.dataset.example;
            if (loadExample(key)) {
                exampleModal.classList.remove('show');
            }
        });
    });

    // 在线基因下载
    const remoteGeneGrid = document.getElementById('remoteGeneGrid');
    const fetchRemoteBtn = document.getElementById('fetchRemoteBtn');
    const remoteGeneInput = document.getElementById('remoteGeneInput');
    const remoteStatus = document.getElementById('remoteStatus');

    async function loadRemoteGene(symbol) {
        remoteStatus.textContent = `⏳ 正在从 Ensembl 获取 ${symbol} 的 CDS...`;
        remoteStatus.style.color = '#d97706';
        fetchRemoteBtn.disabled = true;
        try {
            const result = await fetchGeneSequence(symbol);
            inputTextarea.value = result.sequence;
            renderSixFrame(result.sequence);
            markComparisonStale();
            updateCurrentFragment(`${result.symbol} CDS (${result.transcriptId})`);
            saveHistory(
                `在线 CDS ${result.symbol} (${result.transcriptId})`,
                result.sequence,
                Math.floor(result.sequence.length / 3),
            );
            updateStatusLeft(
                `📂 Ensembl CDS | 📍 ${result.symbol} (${result.transcriptId}, chr${result.chrom}:${result.start}-${result.end}, ${result.strand}链) | ${result.sequence.length.toLocaleString()} bp`,
            );
            remoteStatus.textContent = `✅ 已加载 ${result.symbol} CDS（${result.transcriptId}，${result.sequence.length.toLocaleString()} bp）`;
            remoteStatus.style.color = '#059669';
            toast.success(
                `已加载 ${result.symbol} CDS（${result.sequence.length.toLocaleString()} bp）`,
            );
            return true;
        } catch (err) {
            remoteStatus.textContent = '❌ ' + err.message;
            remoteStatus.style.color = '#dc2626';
            toast.error('获取失败：' + err.message);
            return false;
        } finally {
            fetchRemoteBtn.disabled = false;
        }
    }

    // 动态生成预置基因列表
    if (Array.isArray(REMOTE_EXAMPLES)) {
        REMOTE_EXAMPLES.forEach((gene) => {
            const chip = document.createElement('div');
            chip.className = 'remote-gene-chip';
            chip.innerHTML = `<div class="chip-symbol">${escapeHtml(gene.name)}</div><div class="chip-desc">${escapeHtml(gene.desc)}</div>`;
            chip.addEventListener('click', async () => {
                const ok = await loadRemoteGene(gene.symbol);
                if (ok) {
                    exampleModal.classList.remove('show');
                }
            });
            remoteGeneGrid.appendChild(chip);
        });
    }

    fetchRemoteBtn.addEventListener('click', async () => {
        const symbol = remoteGeneInput.value.trim().toUpperCase();
        if (!symbol) {
            toast.warning('请输入基因名');
            return;
        }
        const ok = await loadRemoteGene(symbol);
        if (ok) {
            exampleModal.classList.remove('show');
        }
    });

    remoteGeneInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            fetchRemoteBtn.click();
        }
    });

    // ========== 导航栏：帮助模态框 ==========
    const navHelp = document.getElementById('navHelp');
    const helpModal = document.getElementById('helpModal');
    const closeHelpModal = document.getElementById('closeHelpModal');

    navHelp.addEventListener('click', (e) => {
        e.preventDefault();
        helpModal.classList.add('show');
    });

    closeHelpModal.addEventListener('click', () => {
        helpModal.classList.remove('show');
    });

    helpModal.addEventListener('click', (e) => {
        if (e.target === helpModal) {
            helpModal.classList.remove('show');
        }
    });

    document.addEventListener('click', (e) => {
        if (!exampleBtn.contains(e.target) && !exampleMenu.contains(e.target)) {
            exampleMenu.classList.remove('show');
        }
    });

    // 事件委托：下拉示例菜单
    exampleMenu.addEventListener('click', (e) => {
        const item = e.target.closest('.dropdown-item');
        if (!item) {
            return;
        }
        const key = item.dataset.example;
        loadExample(key);
        exampleMenu.classList.remove('show');
    });

    if (compareBtn) {
        compareBtn.addEventListener('click', runComparison);
    }

    // ========== 导航栏：历史记录模态框 ==========
    const navHistory = document.getElementById('navHistory');
    const historyModal = document.getElementById('historyModal');
    const closeHistoryModal = document.getElementById('closeHistoryModal');
    const historyList = document.getElementById('historyList');
    const historyCount = document.getElementById('historyCount');
    const clearHistoryBtn = document.getElementById('clearHistoryBtn');
    let confirmClearTimer = null;

    function resetClearHistoryConfirm() {
        clearTimeout(confirmClearTimer);
        confirmClearTimer = null;
        delete clearHistoryBtn.dataset.confirming;
        clearHistoryBtn.textContent = '🗑️ 清空全部';
        clearHistoryBtn.classList.remove('btn-danger-confirm');
    }

    function renderHistoryList() {
        const history = getHistory();
        historyList.innerHTML = '';
        historyCount.textContent = `共 ${history.length} 条记录`;

        if (history.length === 0) {
            historyList.innerHTML =
                '<div style="color:#64748b; text-align:center; padding:40px;">暂无历史记录</div>';
            return;
        }

        history.forEach((item) => {
            const div = document.createElement('div');
            div.className = 'history-item';
            div.innerHTML = `
            <div class="history-info">
                <div class="history-source">${escapeHtml(item.source)}</div>
                <div class="history-meta">
                    <span>📅 ${escapeHtml(item.timestamp)}</span>
                    <span>🧬 ${escapeHtml(item.dnaLength)} bp</span>
                    <span>🔤 ${escapeHtml(item.aaLength)} aa</span>
                </div>
            </div>
            <div class="history-actions">
                <button class="btn load-btn" data-id="${escapeHtml(item.id)}">📂 加载</button>
                <button class="btn delete-btn" data-id="${escapeHtml(item.id)}" aria-label="删除记录">🗑️</button>
            </div>
        `;
            historyList.appendChild(div);
        });

        // 加载按钮事件
        historyList.querySelectorAll('.load-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const id = parseInt(btn.dataset.id, 10);
                const record = getHistory().find((r) => r.id === id);
                if (record) {
                    inputTextarea.value = record.sequence;
                    renderSixFrame(record.sequence);
                    markComparisonStale();
                    updateCurrentFragment(record.source);
                    updateStatusLeft(`${getGenomeStatusPrefix()} | 📍 历史记录：${record.source}`);
                }
                historyModal.classList.remove('show');
            });
        });

        // 删除按钮事件
        historyList.querySelectorAll('.delete-btn').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = parseInt(btn.dataset.id, 10);
                deleteHistory(id);
                renderHistoryList();
            });
        });
    }

    navHistory.addEventListener('click', (e) => {
        e.preventDefault();
        resetClearHistoryConfirm();
        renderHistoryList();
        historyModal.classList.add('show');
    });

    closeHistoryModal.addEventListener('click', () => {
        resetClearHistoryConfirm();
        historyModal.classList.remove('show');
    });

    historyModal.addEventListener('click', (e) => {
        if (e.target === historyModal) {
            resetClearHistoryConfirm();
            historyModal.classList.remove('show');
        }
    });

    clearHistoryBtn.addEventListener('click', () => {
        if (getHistory().length === 0) {
            toast.info('当前没有历史记录');
            return;
        }
        if (clearHistoryBtn.dataset.confirming === 'true') {
            clearHistory();
            resetClearHistoryConfirm();
            renderHistoryList();
            toast.success('历史记录已清空');
        } else {
            clearHistoryBtn.dataset.confirming = 'true';
            clearHistoryBtn.textContent = '⚠️ 再次点击确认清空';
            clearHistoryBtn.classList.add('btn-danger-confirm');
            confirmClearTimer = setTimeout(resetClearHistoryConfirm, 4000);
        }
    });

    // ---- 全局 Esc 关闭模态框 ----
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            exampleModal.classList.remove('show');
            helpModal.classList.remove('show');
            historyModal.classList.remove('show');
            exampleMenu.classList.remove('show');
            resetClearHistoryConfirm();
        }
    });

    // ---- 清空比对结果 ----
    const clearCompareBtn = document.getElementById('clearCompareBtn');
    if (clearCompareBtn) {
        clearCompareBtn.addEventListener('click', () => {
            const compareInput = document.querySelector('.compare-input');
            if (compareInput) {
                compareInput.value = '';
            }
            resetComparison();
        });
    }

    // ---- 在结果与六框位置之间导航 ----
    const jumpToMatchBtn = document.getElementById('jumpToMatch');
    jumpToMatchBtn.addEventListener('click', () => {
        const matchRow = document.querySelector('.orf-row.match-flash');
        if (matchRow) {
            matchRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    });

    // ---- 复制/导出比对结果 ----
    const copyCompareBtn = document.getElementById('copyCompareBtn');
    const exportImageBtn = document.getElementById('exportImageBtn');

    if (copyCompareBtn) {
        copyCompareBtn.addEventListener('click', exportComparisonText);
    }

    if (exportImageBtn) {
        exportImageBtn.addEventListener('click', exportComparisonImage);
    }

    // ---- FASTA 文件加载 ----
    const faFileInput = document.getElementById('faFileInput');
    const faiFileInput = document.getElementById('faiFileInput');
    const selectFaiBtn = document.getElementById('selectFaiBtn');
    const faStatus = document.getElementById('faStatus');

    faFileInput.addEventListener('change', () => {
        faFile = faFileInput.files[0];
        faiIndex = null;
        if (faFile) {
            selectFaiBtn.style.display = 'inline-flex';
            faStatus.textContent = `⏳ 已选 ${faFile.name}，请继续选择对应 .fai 索引`;
            faStatus.style.color = '#d97706';
            toast.info(`已选择 ${faFile.name}，请点击「选择 .fai」或继续选择索引文件`);
        } else {
            selectFaiBtn.style.display = 'none';
            faStatus.textContent = '未加载本地基因组';
            faStatus.style.color = '';
        }
    });

    selectFaiBtn.addEventListener('click', () => {
        faiFileInput.click();
    });

    faiFileInput.addEventListener('change', async () => {
        const faiFileObj = faiFileInput.files[0];
        if (!faiFileObj || !faFile) {
            return;
        }
        try {
            const faiText = await faiFileObj.text();
            faiIndex = parseFAI(faiText);
            selectFaiBtn.style.display = 'none';
            faStatus.textContent = `✅ ${faFile.name} (${countMainChromosomes(faiIndex)} 条主染色体)`;
            faStatus.style.color = '#059669';
            updateStatusLeft(`${getGenomeStatusPrefix()} | 📍 就绪`);
            toast.success(`基因组已加载：${faFile.name}`);
        } catch (err) {
            faStatus.textContent = '❌ 索引解析失败';
            faStatus.style.color = '#dc2626';
            toast.error('索引解析失败：' + err.message);
            console.error(err);
        }
    });

    // ---- 坐标提取 ----
    const extractBtn = document.getElementById('extractBtn');
    const coordInput = document.getElementById('coordInput');

    coordInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            extractBtn.click();
        }
    });

    extractBtn.addEventListener('click', async () => {
        if (!faFile || !faiIndex) {
            toast.warning('按坐标提取需先上传 .fa 参考基因组和 .fai 索引文件');
            return;
        }
        const coord = parseCoordinate(coordInput.value);
        if (!coord) {
            toast.warning('坐标格式错误，请使用格式：chr17:7668421-7687490');
            return;
        }
        setLoading(extractBtn, true, '提取中...');
        try {
            const seq = await extractSequence(
                faFile,
                faiIndex,
                coord.chrom,
                coord.start,
                coord.end,
            );
            inputTextarea.value = seq;
            renderSixFrame(seq);
            markComparisonStale();
            const label = `${coord.chrom}:${coord.start.toLocaleString()}-${coord.end.toLocaleString()}`;
            updateCurrentFragment(`坐标提取 ${label}`);
            saveHistory(
                `坐标提取 ${coord.chrom}:${coord.start}-${coord.end}`,
                seq,
                Math.floor(seq.length / 3),
            );
            updateStatusLeft(`${getGenomeStatusPrefix()} | 📍 ${label}`);
        } catch (err) {
            toast.error('提取失败：' + err.message);
        } finally {
            setLoading(extractBtn, false);
        }
    });

    // ---- 基因搜索（有本地 .fa 则提取本地 CDS，否则自动走 Ensembl 在线 CDS） ----
    const geneSearchBtn = document.getElementById('geneSearchBtn');
    const geneInput = document.getElementById('geneInput');
    const geneStatus = document.getElementById('geneStatus');

    geneInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            geneSearchBtn.click();
        }
    });

    geneSearchBtn.addEventListener('click', async () => {
        const symbol = geneInput.value.trim().toUpperCase();
        if (!symbol) {
            toast.warning('请输入基因名（如 TP53）');
            return;
        }

        const useLocalFasta = Boolean(faFile && faiIndex);
        geneStatus.textContent = useLocalFasta
            ? `⏳ 正在从本地基因组提取 ${symbol} CDS...`
            : `⏳ 未加载本地基因组，正在通过 Ensembl 在线获取 ${symbol} CDS...`;
        geneStatus.style.color = '#d97706';
        setLoading(geneSearchBtn, true, '搜索中...');

        try {
            if (useLocalFasta) {
                const result = await fetchGeneCDS(symbol, faFile, faiIndex, extractSequence);
                inputTextarea.value = result.sequence;
                renderSixFrame(result.sequence);
                markComparisonStale();
                updateCurrentFragment(`${symbol} CDS（本地 ${faFile.name}）`);
                saveHistory(
                    `本地基因 ${symbol}`,
                    result.sequence,
                    Math.floor(result.sequence.length / 3),
                );
                updateStatusLeft(
                    `${getGenomeStatusPrefix()} | 📍 ${symbol} (${result.chrom}:${result.start}-${result.end}, ${result.strand}链)`,
                );
                geneStatus.textContent = `✅ 已从本地提取 ${symbol} CDS（${result.sequence.length.toLocaleString()} bp）`;
            } else {
                const result = await fetchGeneSequence(symbol);
                inputTextarea.value = result.sequence;
                renderSixFrame(result.sequence);
                markComparisonStale();
                updateCurrentFragment(`${result.symbol} CDS (${result.transcriptId})`);
                saveHistory(
                    `在线 CDS ${result.symbol} (${result.transcriptId})`,
                    result.sequence,
                    Math.floor(result.sequence.length / 3),
                );
                updateStatusLeft(
                    `📂 Ensembl CDS | 📍 ${result.symbol} (${result.transcriptId}, chr${result.chrom}:${result.start}-${result.end}, ${result.strand}链) | ${result.sequence.length.toLocaleString()} bp`,
                );
                geneStatus.textContent = `✅ 已在线获取 ${result.symbol} CDS（${result.transcriptId}，${result.sequence.length.toLocaleString()} bp）`;
            }
            geneStatus.style.color = '#059669';
            toast.success(`已加载 ${symbol} CDS`);
        } catch (err) {
            geneStatus.textContent = '❌ ' + err.message;
            geneStatus.style.color = '#dc2626';
            toast.error('搜索失败：' + err.message);
        } finally {
            setLoading(geneSearchBtn, false);
        }
    });

    // 页面初始加载
    if (inputTextarea.value.trim() !== '') {
        renderSixFrame(inputTextarea.value);
        updateCurrentFragment('TP53 编码区（默认示例）');
        updateStatusLeft(`${getGenomeStatusPrefix()} | 📍 示例：TP53 编码区`);
    } else {
        updateCurrentFragment('尚未载入序列');
    }
});
