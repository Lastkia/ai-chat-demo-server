import 'dotenv/config'
import compression from 'compression'
import express from 'express'
import cors from 'cors'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const app = express()

const PORT = process.env.PORT || 3001
const here = path.dirname(fileURLToPath(import.meta.url))
const dist = path.join(here, '../ai-chat/dist')

app.use(compression({
  filter: (req, res) => {
    if (req.path.startsWith('/api')) return false   // API / SSE 不压
    return compression.filter(req, res)
  },
}))
app.use(express.static(dist))
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api')) return next()
  res.sendFile(path.join(dist, 'index.html'))
})

app.use(cors())
 // 正式上线
// app.use(cors({ origin: 'https://你的域名' }))
app.use(express.json({ limit: '5mb' }))

const KEY = process.env.DEEPSEEK_API_KEY
if (!KEY) throw new Error('缺少 DEEPSEEK_API_KEY，检查 .env')

app.post('/api/chat', async (req, res) => {
  console.log(`[${new Date().toLocaleTimeString()}] ${req.body.messages.length} 条消息`)

  const upstream = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      Authorization: `Bearer ${KEY}`,
    },
    body: JSON.stringify(req.body),
  })

  res.status(upstream.status)
  res.setHeader('Content-Type', upstream.headers.get('content-type') || 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('X-Accel-Buffering', 'no')

  if (!upstream.body) return res.end()

  // 关键：边收边转，不要 await 整个响应体，否则流式就没了
  for await (const chunk of upstream.body) {
    res.write(chunk)
  }
  res.end()
})

app.post('/api/embed', async (req, res) => {
  const upstream = await fetch('https://api.siliconflow.cn/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.SILICONFLOW_API_KEY}`,
    },
    body: JSON.stringify(req.body),
  })
  res.status(upstream.status).json(await upstream.json())
})

app.listen(PORT, () => console.log(`http://localhost:${PORT}`))