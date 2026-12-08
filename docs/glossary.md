---
id: doc-glossary
title: 术语表
status: active
updated: 2026-12-08
tags: [glossary, entry]
---

# 术语表

> 一条一句，按字母/拼音混排。**只解释本项目里这个词的意思**，不写百科定义。
> 遇到新词就加一行；改定义要连带检查引用它的地方。

| 术语 | 在本项目里的意思 |
|---|---|
| **A/B/C/D 归因** | badcase 的四种归类：A 没检索到 / B 检索到没排上来 / C 排上来但被截掉 / D 上下文对但答歪。修法各不相同 |
| **BM25** | 词频统计型检索。中文按 bigram 切、带停用词表；本项目 `k1=1.5, b=0.75` |
| **bigram** | 中文按相邻两字切词（“季度报告”→“季度/度报/报告”），无需分词词典的最简方案 |
| **BFF** | Backend for Frontend。这里特指那个约 30 行的边缘函数：只做无状态转发 + SSE 透传，解决 CORS 与 key 收拢；v1 不做缓存/审计 |
| **BYOK** | Bring Your Own Key。用户自己的 API key 只存 `sessionStorage`，浏览器直连 Provider |
| **chunk** | 切块，检索的最小单位。本项目默认 `maxTokens=320 / overlap=48` |
| **cross-encoder / rerank** | 精排模型，只对粗召回的 top50 打分。收益通常大于把 embedding 换大一号；**本项目 v1 不做，只保留 disabled 入口** |
| **egress** | 出网声明。`describeEgress(mode)` 回答“这个模式下什么数据会离开本机”。改模式前必须给用户看 |
| **入口占位** | v1 只保留 UI 入口、不实现的功能。必须 disabled + 标注“规划中”，不得持久化开启状态 |
| **faithfulness** | 评测指标：答案是否被检索到的上下文支持。本项目用启发式，非 LLM 判定 |
| **HNSW** | 分层近邻图。参数 `M`（每层邻居数）、`efConstruction`（建图搜索宽度）、`efSearch`（查询宽度） |
| **headingPath** | 段落所属的标题路径（`["第三章","3.2 收入结构"]`），切块时透传，供引用定位 |
| **IndexMeta** | 索引元信息。只有 `embeddingModelId / embeddingDim / chunkerVersion` 变了才需要全量重建 |
| **Long Task** | 主线程超过 50ms 的任务。流式渲染的性能红线（1 万 token 输出不得出现） |
| **MRR** | 评测指标：第一个正确结果的倒数名次 |
| **parent-child（父子块）** | 子块用于检索（小、准），父块用于喂模型（大、完整），靠 `parentId` 关联 |
| **Replay** | 生成端离线模式：播放预录的 jsonl token 流。**它不是真回答**；检索仍依赖本地索引/模型，首次加载可能需网络 |
| **recall@5** | 评测指标：正确 chunk 是否落在前 5 名 |
| **RRF** | Reciprocal Rank Fusion。`score = Σ 1/(k+rank)`，`k=60`。好处是不需要归一化两路分数 |
| **spike** | 先写 ≤30 行的探针，验证“能不能跑通”，通过后再全量实现。用于三个高风险任务 |
| **SSE** | Server-Sent Events。本项目用 `fetch` + `ReadableStream` 自己分帧，不用 `EventSource`（要 POST 和中断） |
| **TTFT** | Time To First Token。Inspector 耗时瀑布里单独一格 |
| **WebGPU / WASM** | embedding 推理的两个后端。WebGPU 快 3–5×，不可用时降级 WASM |
| **三段式报价** | 索引成本的说法：首次搭建 / 稳态边际 / 全量重建。报成一个数一定会被问“那以后呢” |
| **影子索引** | 换模型时的安全切流：双写 → 独立命名 → 离线评测 → 灰度 → 切别名 → 留 7 天回滚 |
| **粘滞/孤儿** | 向量还在、原文已删（或反之）。引用编号会整体错位且页面不报错，所以删除必须链式传播 |
