// Ensembl REST API 示例序列下载模块

const ENSEMBL_API_BASE = 'https://rest.ensembl.org';

/**
 * 检测 Ensembl REST API 连通性
 * @returns {Promise<boolean>}
 */
export async function checkEnsemblStatus() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
        const response = await fetch(
            `${ENSEMBL_API_BASE}/info/ping?content-type=application/json`,
            {
                signal: controller.signal,
            },
        );
        if (!response.ok) {
            return false;
        }
        const data = await response.json();
        return data.ping === 1;
    } catch {
        return false;
    } finally {
        clearTimeout(timer);
    }
}

/**
 * 根据基因名查询基因及其编码转录本信息
 * @param {string} symbol - 基因名（如 TP53, BRCA1）
 * @returns {Promise<object>} { id, chrom, start, end, strand, transcriptId }
 */
export async function lookupGene(symbol) {
    const encoded = encodeURIComponent(symbol.trim());
    const url = `${ENSEMBL_API_BASE}/lookup/symbol/homo_sapiens/${encoded}?expand=1;content-type=application/json`;
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`基因 "${symbol}" 未找到`);
    }
    const data = await response.json();
    const transcripts = (data.Transcript || []).filter(
        (t) => t.biotype === 'protein_coding' && t.Translation,
    );
    if (transcripts.length === 0) {
        throw new Error(`基因 "${symbol}" 没有可用的蛋白质编码转录本`);
    }
    const canonical = transcripts.find((t) => t.is_canonical === 1);
    const selected =
        canonical ||
        transcripts.reduce((best, t) =>
            (t.Translation.length || 0) > (best.Translation.length || 0) ? t : best,
        );

    return {
        id: data.id,
        chrom: data.seq_region_name,
        start: data.start,
        end: data.end,
        strand: data.strand === 1 ? '+' : '-',
        transcriptId: selected.id,
    };
}

/**
 * 根据转录本 ID 获取剪接后的 CDS 序列
 * @param {string} transcriptId - Ensembl 转录本 ID（如 ENST00000269305）
 * @returns {Promise<string>} CDS DNA 序列
 */
async function getTranscriptCDS(transcriptId) {
    const url = `${ENSEMBL_API_BASE}/sequence/id/${encodeURIComponent(transcriptId)}?type=cds;content-type=text/plain`;
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error('CDS 序列获取失败');
    }
    return response.text();
}

/**
 * 根据基因名获取剪接后的编码序列（CDS）
 * 优先选择 Ensembl canonical 转录本，否则选取最长蛋白质编码转录本
 * @param {string} symbol - 基因名
 * @returns {Promise<object>} { symbol, sequence, transcriptId, chrom, start, end, strand }
 */
export async function fetchGeneSequence(symbol) {
    const gene = await lookupGene(symbol);
    const sequence = await getTranscriptCDS(gene.transcriptId);

    return {
        symbol: symbol.trim().toUpperCase(),
        sequence: sequence.replace(/[^ATCGatcg]/g, '').toUpperCase(),
        transcriptId: gene.transcriptId,
        chrom: gene.chrom,
        start: gene.start,
        end: gene.end,
        strand: gene.strand,
    };
}

/**
 * 预置可下载的经典基因列表
 */
export const REMOTE_EXAMPLES = [
    { symbol: 'TP53', name: '🧬 TP53', desc: '抑癌基因 p53，标准 CDS，反链' },
    { symbol: 'BRCA1', name: '🎀 BRCA1', desc: '乳腺癌易感基因1' },
    { symbol: 'BRCA2', name: '🎀 BRCA2', desc: '乳腺癌易感基因2' },
    { symbol: 'EGFR', name: '🎯 EGFR', desc: '表皮生长因子受体，肺癌靶点' },
    { symbol: 'KRAS', name: '🎯 KRAS', desc: 'RAS家族原癌基因，胰腺癌热点' },
    { symbol: 'ALK', name: '🧬 ALK', desc: '间变性淋巴瘤激酶' },
    { symbol: 'PTEN', name: '🛡️ PTEN', desc: '磷酸酶和张力蛋白同源物，抑癌基因' },
    { symbol: 'APC', name: '🛡️ APC', desc: '腺瘤性息肉病基因，结直肠癌相关' },
    { symbol: 'MYC', name: '🎯 MYC', desc: '原癌基因转录因子' },
    { symbol: 'RB1', name: '🛡️ RB1', desc: '视网膜母细胞瘤蛋白，首个发现的抑癌基因' },
];
