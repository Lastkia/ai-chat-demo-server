# AI 文档问答（RAG）

基于 DeepSeek 的本地 RAG 文档问答：选 Markdown 文档 → 切块 → 向量化 → 检索 → 重排 → 让模型只根据资料回答，并附来源。

## 效果

- 同一份文档（40,256 字符）：整篇塞给模型要 **13,932 token**；检索后只送 3 块，约 **400 token**
- 评测集 4 题全过 **4/4**（口语化、跨文档、多轮指代）
- 块、向量、聊天记录都存 IndexedDB，刷新页面不用重新算

## 架构

```
上传 .md
   │ chunkMarkDown()   按 ##/### 和字段切块 → 150 块
   │ embedTexts()      每块 → 1024 维向量（BAAI/bge-m3）
   ▼
IndexedDB  块 + 向量 + 聊天记录
   │
提问 ─ rewriteQuery()   代词改写成完整问句
     ─ vectorRetrieve() 余弦相似度 → 召回 top 10
     ─ rerank()         模型看标题选 3 块
     ─ system prompt    资料进 system；历史只留最近 3 轮
     ─ streamChat()     SSE 流式回答 + usage
     ▼
   回答 + 参考来源（可展开原文）
```

## 怎么跑

后端 `ai-chat-server`：

```bash
cd ai-chat-server
npm install
# .env 里配 DEEPSEEK_API_KEY、SILICONFLOW_API_KEY
node server.js
```

前端 `ai-chat`：

```bash
cd ai-chat
npm install
npm run dev
```

打开 http://localhost:5173/chat

## 技术栈

- 前端：Vue 3 + TypeScript + Vite + Element Plus
- 后端：Node + Express（SSE 转发）
- LLM：DeepSeek `deepseek-flash`
- Embedding：硅基流动 `BAAI/bge-m3`

## 关键设计 & 踩过的坑

- **切块按文档结构走**：`##` / `###` 标题 + 字段行，不是按字数硬切；不然一个参数的定义会被切碎
- **代码块降权**：示例代码里的重复命中会把定义挤掉 → 代码块命中 ×0.2
- **`temperature: 0`**：检索链路（改写 / 重排）必须确定性，否则同一个问题两次结果不一样
- **Vue 的 Proxy 不能结构化克隆** → 存 IndexedDB 前 `JSON.parse(JSON.stringify(...))`
- **IndexedDB 的 `req.result` 必须在 `onsuccess` 里读**
- **embedding 模型不能混用** → 存了模型名，不一致就清空 + 警告
- **重复选同一个文件会重复追加** → 按 `doc` 名覆盖，保证幂等
- **API Key 不在前端**：浏览器 → 自己的 Node（SSE 转发）→ DeepSeek

## 目录

- `ai-chat/` 前端
- `ai-chat-server/` 后端
