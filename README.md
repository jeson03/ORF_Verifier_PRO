<p align="center">
  <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ctext y='.9em' font-size='52'%3E🧬%3C/text%3E%3C/svg%3E" width="80" alt="ORF Verifier Pro Logo"/>
</p>

<h1 align="center">ORF Verifier Pro</h1>

<p align="center">
  <strong>DNA 片段定位工作台</strong><br/>
  从氨基酸片段回到阅读框、链方向与序列位置
</p>

<p align="center">
  <a href="https://jeson03.top">
    <img src="https://img.shields.io/badge/在线演示-jeson03.top-blue?style=flat-square&logo=github" alt="在线演示"/>
  </a>
  <a href="https://github.com/jeson03/ORF_Verifier_PRO">
    <img src="https://img.shields.io/badge/GitHub-仓库-black?style=flat-square&logo=github" alt="GitHub 仓库"/>
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/license-GPLv3-blue?style=flat-square&logo=gnu" alt="许可证"/>
  </a>
</p>

---

## 📖 简介

**ORF Verifier Pro** 是一个轻量的浏览器端序列核查工具。它的重点不是替代完整的基因组浏览器或序列比对软件，而是帮助用户把一段氨基酸序列定位回 DNA 的阅读框、链方向和位置。

它能够：
- 将任意 DNA 序列按 **六框翻译** 自动翻译为氨基酸序列，并高亮起始密码子（**M**）和终止密码子（**\***）
- 支持从本地 **.fa 参考基因组** 中按染色体坐标提取片段，也支持通过 **Ensembl REST API** 直接搜索基因名获取编码序列
- 提供 **片段定位**：粘贴氨基酸序列，在六个阅读框中执行无缺口逐位匹配，显示最佳位置与差异位点
- 提供 **TP53 配对示例**，可一次载入 DNA 与对应氨基酸片段，快速查看定位流程
- 显示匹配阅读框、链方向、氨基酸位置和清理后 DNA 的 1-based 碱基位置
- 内置 **示例库**（本地经典基因 + 在线下载）、**历史记录**、**复制/导出比对结果** 等实用功能

---

## 🌐 在线演示

你可以通过以下地址立即体验：

| 地址 | 说明 |
|:---|:---|
| **[https://jeson03.top](https://jeson03.top)** | 主站（自定义域名） |
| **[https://www.jeson03.top](https://www.jeson03.top)** | 备用域名 |
| **[https://jeson03.github.io](https://jeson03.github.io)** | GitHub Pages 源站 |

---

## 🚀 功能特性

### 核心分析
- **六框翻译引擎**：正链 3 框 + 反链 3 框同时翻译，自动标注起始密码子（**M**，绿色）和终止密码子（**\***，红色）
- **蛋白片段定位**：粘贴氨基酸序列，自动扫描六个阅读框并输出最佳匹配位置，差异位点红色高亮
- **连续片段匹配**：允许查询片段出现在参考翻译框的中间位置；当前算法不处理插入/缺失（gap）
- **手动选择阅读框**：可指定只比对一个特定阅读框，提升比对速度和精度
- **定位反馈**：匹配区间在翻译序列中高亮，可从结果跳转到对应阅读框

### 数据加载
- **本地 .fa 基因组**：上传参考基因组文件（`.fa`）和索引文件（`.fai`），按染色体坐标提取任意片段
- **基因名搜索**：通过 Ensembl REST API 输入基因名（如 `TP53`、`BRCA1`），自动获取最长蛋白质编码转录本的 CDS 序列
- **坐标提取**：直接输入 `chr17:7668421-7687490` 格式的坐标，精准提取序列

### 辅助功能
- **示例库**：内置 TP53、DUSP22-His、BRCA1 与 EGFR 示例，同时支持在线获取 CDS
- **历史记录**：自动保存每次加载的序列，可一键回溯、重新加载或删除
- **复制 / 导出**：比对结果可复制为纯文本报告，或导出为 PNG 图片
- **实时统计**：翻译后即时显示碱基数、氨基酸总数
- **加载状态**：基因搜索和坐标提取时显示加载动画，防止重复点击

---

## 🧰 技术栈

| 分类 | 技术 |
|:---|:---|
| **前端架构** | 原生 JavaScript (ES6 Modules) |
| **样式方案** | CSS3（深海蓝工作台主题、响应式布局、减少动态效果支持） |
| **字体** | IBM Plex Sans 与 IBM Plex Mono（Google Fonts；离线时回退到系统字体） |
| **生物信息** | 自建标准密码子表、六框翻译算法、反向互补处理 |
| **外部 API** | [Ensembl REST API](https://rest.ensembl.org)（基因查询与序列获取） |
| **截图导出** | [html2canvas](https://html2canvas.hertzen.com/)（按需加载） |
| **数据持久化** | localStorage（历史记录管理） |
| **部署方案** | GitHub Pages + 自定义域名 `jeson03.top` + HTTPS |

---

## 🛠️ 本地运行

### 前提条件
- Node.js 18 或更新版本
- 现代浏览器（Chrome / Firefox / Edge / Safari）

### 运行步骤

```bash
# 1. 克隆仓库
git clone https://github.com/jeson03/ORF_Verifier_PRO.git

# 2. 进入项目目录
cd ORF_Verifier_PRO

# 3. 安装依赖并启动开发服务器
npm install
npm run dev
```

Vite 会显示本地访问地址，默认通常为 `http://localhost:5173/`。如果需要使用 3000 端口，可运行 `npm run dev -- --port 3000`。

生产构建可运行 `npm run build`，本地预览构建结果可运行 `npm run preview`。项目使用 ES Modules，需通过开发服务器或静态服务器访问，不能直接双击 `index.html`。

运行现有单元测试可使用 `npm test`。

---

## 📖 使用说明

### 基本操作

1. **输入序列**：粘贴 DNA、载入示例、点击“试用示例”载入配对的 TP53 DNA 与蛋白片段、按基因名在线获取 CDS，或展开本地基因组工具按坐标提取
2. **查看翻译**：六框翻译结果自动更新，M 为起始密码子（绿色），\* 为终止密码子（红色）
3. **本地坐标提取（可选）**：展开“本地基因组 / 坐标”，依次选择 FASTA 和 `.fai` 索引，再输入坐标

### 高级功能

1. **坐标提取**：输入 `chr17:7668421-7687490` 格式，点击"🎯 提取序列"
2. **基因搜索**：输入基因名（如 `TP53`），点击"🔍 搜索基因"
3. **片段定位**：在“定位蛋白片段”中粘贴氨基酸序列，点击“定位片段”
4. **手动选择框**：点击六框左侧的单选按钮，可指定只比对某一个阅读框
5. **导出结果**：比对完成后，点击"📋 复制结果"或"📸 导出截图"

定位结果的位置以清理后的输入 DNA 为准，采用从 1 开始计数的碱基坐标；六框翻译行可点击选择并限制搜索范围。

---

## 📁 项目结构
```text
.
├── index.html
├── src/
│   ├── app.js
│   ├── core/        # 翻译、比对和 DNA 工具
│   ├── services/    # FASTA、Ensembl 与历史记录
│   ├── ui/          # 页面渲染与提示
│   └── style.css
├── tests/
├── package.json
└── README.md
```
---

## 🗺️ 开发路线图

- [x] 六框翻译与可视化
- [x] 氨基酸片段定位（连续子串匹配 + 手动选择阅读框）
- [x] 本地 .fa 基因组加载与坐标提取
- [x] Ensembl API 基因搜索
- [x] 示例库（本地 + 在线下载）
- [x] 历史记录（localStorage 持久化）
- [x] 复制 / 导出比对结果（文本 + PNG 图片）
- [x] 加载动画与状态反馈
- [x] GitHub Pages 部署 + 自定义域名 + HTTPS
- [x] 基础响应式布局
- [x] Toast 通知替代原生 `alert`
- [x] TP53 DNA 与蛋白片段配对示例
- [x] 匹配阅读框高亮与结果跳转
- [ ] 键盘快捷键（`Ctrl+Enter` 比对等）
- [ ] 多转录本选择
- [ ] 集成 NCBI E-utilities

---

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

如果你想增加新功能或改进现有代码，请遵循以下步骤：

1. Fork 本仓库
2. 创建特性分支：`git checkout -b feature/AmazingFeature`
3. 提交你的修改：`git commit -m 'Add some AmazingFeature'`
4. 推送到分支：`git push origin feature/AmazingFeature`
5. 打开一个 Pull Request

---

## 📄 许可证

本项目基于 **GPLv3 许可证** 开源。详见 [LICENSE](./LICENSE) 文件。

---

## 💡 致谢

- 感谢[DeepSeek](https://deepseek.com)提供全程的技术服务，项目90%文件由DeepSeek完成。
- 感谢 [Ensembl](https://www.ensembl.org) 提供开放的 REST API，让基因查询与序列获取变得简单
- 感谢 [html2canvas](https://html2canvas.hertzen.com/) 让浏览器端截图导出成为可能
- 感谢 [GitHub Pages](https://pages.github.com) 提供免费的静态网站托管服务

---

<p align="center">
  <sub>DNA → protein · sequence review workspace</sub>
</p>
