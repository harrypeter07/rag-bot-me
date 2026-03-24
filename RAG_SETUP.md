# RAG Chatbot System Setup Guide

## Overview

This is a complete **Retrieval Augmented Generation (RAG)** chatbot system built with Next.js, TypeScript, and Tailwind CSS.

### System Components

1. **Frontend**: Chat UI with message history and sources display
2. **Backend**: RAG API for processing questions and retrieving answers
3. **Vector Database**: Qdrant for semantic search
4. **LLM**: OpenAI GPT for embeddings and answer generation

---

## Prerequisites

- Node.js 18+ 
- OpenAI API Key
- Qdrant instance (local or cloud)
- Basic knowledge of Next.js and TypeScript

---

## Installation

### 1. Install Dependencies

```bash
npm install
```

Already installed packages:
- `openai` - OpenAI API client
- `@qdrant/js-client-rest` - Qdrant vector database client

### 2. Environment Configuration

Create/update `.env.local`:

```env
# OpenAI Configuration
OPENAI_API_KEY=sk-...your-openai-api-key...

# Qdrant Configuration
QDRANT_URL=http://localhost:6333
QDRANT_API_KEY=your-qdrant-api-key-if-required
```

---

## Setup Qdrant

### Option 1: Local Docker Setup (Recommended for Development)

```bash
# Pull and run Qdrant container
docker run -p 6333:6333 qdrant/qdrant:latest
```

The Qdrant dashboard will be available at `http://localhost:6333/dashboard`

### Option 2: Qdrant Cloud

1. Go to [Qdrant Cloud](https://cloud.qdrant.io)
2. Create a cluster
3. Get your API URL and API key
4. Update `.env.local`:

```env
QDRANT_URL=https://your-cluster-url.qdrant.io
QDRANT_API_KEY=your-api-key
```

### Option 3: Self-Hosted Qdrant

Install and run Qdrant on your own server following [official docs](https://qdrant.tech/documentation/guides/installation/)

---

## Create Vector Collection in Qdrant

Before using the RAG system, you need to create a collection and populate it with document embeddings.

### Using Qdrant API directly:

```bash
# Create collection
curl -X PUT http://localhost:6333/collections/company_documents \
  -H "Content-Type: application/json" \
  -d '{
    "vectors": {
      "size": 1536,
      "distance": "Cosine"
    }
  }'
```

**Note:** Vector size `1536` is for OpenAI's `text-embedding-3-small` model.

### Populate with Documents

You'll need a script to:
1. Read PDF files
2. Split into chunks
3. Generate embeddings using OpenAI
4. Upload to Qdrant

Example workflow:

```typescript
import { OpenAI } from "openai";
import { QdrantClient } from "@qdrant/js-client-rest";

const openai = new OpenAI();
const qdrant = new QdrantClient({url: "http://localhost:6333"});

async function uploadDocument(text: string) {
  // 1. Create embedding
  const embedding = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: text,
  });

  // 2. Upload to Qdrant
  await qdrant.upsert("company_documents", {
    points: [{
      id: Date.now(),
      vector: embedding.data[0].embedding,
      payload: { text }
    }]
  });
}
```

---

## Get OpenAI API Key

1. Go to [OpenAI Platform](https://platform.openai.com)
2. Sign up or log in
3. Navigate to API Keys
4. Click "Create new secret key"
5. Copy and paste into `.env.local`

**Pricing**: Text-embedding-3-small costs ~$0.02 per 1M tokens

---

## Project Structure

```
app/
├── api/
│   ├── auth/
│   │   ├── login/
│   │   └── logout/
│   └── ask/
│       └── route.ts          # RAG API endpoint
├── components/
│   ├── ChatBox.tsx           # Chat UI component
│   └── LoginForm.tsx
├── dashboard/
│   └── page.tsx              # Dashboard with chat
├── lib/
│   └── rag-utils.ts          # Utility functions
├── types/
│   ├── auth.ts
│   └── chat.ts               # Chat-related types
└── globals.css
```

---

## API Endpoints

### POST `/api/ask`

Send a question and get an answer based on company documents.

**Request:**
```json
{
  "question": "What is the company policy on remote work?"
}
```

**Response:**
```json
{
  "success": true,
  "answer": "Based on our documents...",
  "sources": [
    {
      "text": "Relevant document chunk...",
      "score": 0.95
    }
  ]
}
```

**Error Response:**
```json
{
  "success": false,
  "error": "OpenAI API key not configured"
}
```

---

## Features

### ✅ Implemented

- [x] Chat UI with message history
- [x] Left-aligned bot messages, right-aligned user messages
- [x] Real-time typing indicator ("Thinking...")
- [x] Auto-scroll to latest message
- [x] Show source documents inline
- [x] Integration with OpenAI for embeddings & chat
- [x] Integration with Qdrant for semantic search
- [x] Error handling and fallback messages
- [x] Modern Tailwind CSS styling
- [x] Rounded chat bubbles
- [x] Smooth animations
- [x] Clear chat button
- [x] Responsive design

### Configuration Details

**System Prompt:**
```
You are a helpful company assistant. Answer questions ONLY based on 
the provided context from company documents.

Rules:
1. Only answer based on the provided context
2. If the answer is not available, say "I couldn't find this information..."
3. Be concise and professional
4. Organize information clearly if multiple references exist
```

**Embedding Model:** `text-embedding-3-small`
- Fast and efficient
- 1536-dimensional vectors
- Good performance for semantic search

**Chat Model:** `gpt-3.5-turbo`
- Fast inference
- Cost-effective
- Good quality responses

---

## Usage

### 1. Start Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### 2. Login

- Email: `admin@company.com`
- Password: `admin123`

### 3. Chat

- Type your question in the input box
- Click "Send" or press Enter
- The system will:
  1. Convert your question to an embedding
  2. Search Qdrant for similar documents
  3. Get context from top 5 results
  4. Generate an answer using GPT with the context
  5. Display the answer with source references

---

## Troubleshooting

### "OPENAI_API_KEY not configured"

- Check `.env.local` has `OPENAI_API_KEY`
- Restart dev server after updating env vars
- Make sure the key is valid and has API access

### "Qdrant URL not configured"

- Check `.env.local` has `QDRANT_URL`
- Verify Qdrant is running: `curl http://localhost:6333/health`
- Check network connectivity

### "Collection not found"

- Create the collection using the endpoint above
- Verify collection exists: `curl http://localhost:6333/collections`

### Slow responses

- Check Qdrant memory usage
- Reduce vector dimension if using larger model
- Consider using batching for bulk uploads

---

## Performance Tips

1. **Use `text-embedding-3-small`** - Fast and sufficient for most use cases
2. **Limit Qdrant search to top 5** - Reduces context window
3. **Set reasonable max_tokens** - Current set to 500
4. **Enable caching** - For repeated questions
5. **Monitor Qdrant metrics** - Check memory and CPU usage

---

## Security Considerations

1. **API Keys**: Never commit `.env.local` to git
2. **Authentication**: Implement proper auth for production
3. **Rate Limiting**: Add rate limits to `/api/ask`
4. **Input Validation**: Questions are validated for length
5. **Error Messages**: Don't expose sensitive details in errors

---

## Production Deployment

### Environment Variables

Set these in your deployment platform (Vercel, AWS, etc.):

```
OPENAI_API_KEY=sk-...
QDRANT_URL=https://your-qdrant-instance
QDRANT_API_KEY=your-key
NODE_ENV=production
```

### Build Command

```bash
npm run build
```

### Start Command

```bash
npm start
```

---

## Further Improvements

1. **Chat History**: Persist conversations to database
2. **Multi-turn Conversations**: Maintain context across messages
3. **Document Upload**: PDF processing pipeline
4. **Admin Dashboard**: Manage documents and monitor usage
5. **Analytics**: Track popular questions and success rates
6. **Caching**: Redis for frequent questions
7. **Webhooks**: Notify when documents are updated
8. **Custom Models**: Support for other LLM providers

---

## Support

For issues or questions:
1. Check the troubleshooting section
2. Review OpenAI and Qdrant documentation
3. Check Next.js docs for framework-specific issues

---

**Last Updated**: 2024
**Version**: 1.0.0
