# Vercel Deployment Setup

## Required Environment Variables

Set these in your Vercel project dashboard under **Settings → Environment Variables**:

| Variable | Value |
|---|---|
| `GEMINI_API_KEY` | *(your Gemini API key — from Google AI Studio)* |
| `QDRANT_URL` | `https://73a8cdbe-7763-44e4-8abd-6e8bbc800a8a.sa-east-1-0.aws.cloud.qdrant.io` |
| `QDRANT_API_KEY` | *(your Qdrant API key — from cloud.qdrant.io)* |
| `NODE_ENV` | `production` |

## Steps

1. Push code to GitHub (repo: `harrypeter07/rag-bot-me`)
2. Go to [vercel.com](https://vercel.com) → **New Project** → Import `rag-bot-me`
3. Add all env vars above under **Environment Variables** before deploying
4. Click **Deploy**
5. After deploy, go to the admin panel and re-upload your documents (Qdrant is a fresh cluster)

## Default Login Credentials

- **Email**: `admin@company.com`
- **Password**: `admin123`

## Notes

- The Qdrant cluster is fresh — all previous embeddings are gone. Re-upload your documents after deploy.
- Function timeouts are configured in `vercel.json` (60s for upload, 30s for ask).
