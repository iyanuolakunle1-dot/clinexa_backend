import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import { v2 as cloudinary } from 'cloudinary'

const app = express()
const PORT = process.env.PORT || 8080

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
})

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }))
app.use(express.json())

// Basic rate limiting so the signature endpoint can't be hammered
app.use(
  '/api/',
  rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false })
)

app.get('/health', (_req, res) => res.json({ ok: true, service: 'clinexa-server' }))

/**
 * Returns a short-lived Cloudinary upload signature.
 * The client uses this to upload directly to Cloudinary without ever
 * seeing CLOUDINARY_API_SECRET.
 */
app.post('/api/cloudinary/signature', (req, res) => {
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    return res.status(500).json({ error: 'Cloudinary is not configured on the server. Fill in server/.env.' })
  }

  const folder = (req.body?.folder || 'clinexa/documents').replace(/[^a-zA-Z0-9/_-]/g, '')
  const timestamp = Math.round(Date.now() / 1000)

  const signature = cloudinary.utils.api_sign_request({ timestamp, folder }, process.env.CLOUDINARY_API_SECRET)

  res.json({
    signature,
    timestamp,
    apiKey: process.env.CLOUDINARY_API_KEY,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    folder
  })
})

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Clinexa server listening on http://localhost:${PORT}`)
})
