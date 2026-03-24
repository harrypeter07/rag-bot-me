# RAG Chatbot - Quick Start Guide

Get your RAG chatbot running in 5 minutes!

---

## ⚡ 5-Minute Setup

### Step 1: Install Dependencies

```bash
npm install
```

### Step 2: Configure Environment

Copy the example and update with your keys:

```bash
cp .env.local.example .env.local
```

Edit `.env.local`:

```env
OPENAI_API_KEY=sk-...your-key...
QDRANT_URL=http://localhost:6333
```

### Step 3: Start Qdrant (Docker)

```bash
docker run -p 6333:6333 qdrant/qdrant:latest
```

Then create the collection:

```bash
curl -X PUT http://localhost:6333/collections/company_documents \
  -H "Content-Type: application/json" \
  -d '{
    "vectors": {
      "size": 1536,
      "distance": "Cosine"
    }
  }'
```

### Step 4: Add Sample Documents

Create a `documents/` directory:

```bash
mkdir documents
```

Create `documents/sample.txt`:

```
Our company remote work policy allows employees to work from home 
2 days per week. All meetings should be scheduled between 10 AM 
and 4 PM to ensure remote workers can participate.

Vacation policy: Employees receive 20 days of paid vacation per year,
which can be carried over up to 10 days into the next year.

Health insurance is provided to all full-time employees and includes
medical, dental, and vision coverage.
```

### Step 5: Upload Documents

```bash
npm run upload-docs
```

### Step 6: Start Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## 📝 Login

Default credentials:
- **Email**: `admin@company.com`
- **Password**: `admin123`

---

## 💬 Chat

1. Navigate to Dashboard (already logged in)
2. Type a question: "What is the remote work policy?"
3. Hit Send
4. Get answers from your documents!

---

## 🔧 Troubleshooting

### Docker not found?

Install Docker Desktop from [docker.com](https://www.docker.com)

### Qdrant connection refused?

Make sure Docker container is running:

```bash
docker ps | grep qdrant
```

If not running, restart it:

```bash
docker run -p 6333:6333 qdrant/qdrant:latest
```

### "Collection not found" error?

Create the collection:

```bash
curl -X PUT http://localhost:6333/collections/company_documents \
  -H "Content-Type: application/json" \
  -d '{"vectors":{"size":1536,"distance":"Cosine"}}'
```

### No answers from bot?

1. Check documents are in `documents/` folder
2. Run `npm run upload-docs`
3. Verify upload completed successfully
4. Check Qdrant dashboard: http://localhost:6333/dashboard

### API key errors?

1. Get OpenAI key from [platform.openai.com](https://platform.openai.com/api-keys)
2. Update `.env.local`
3. Restart dev server: `npm run dev`

---

## 📁 Project Structure

```
rag-bot/
├── app/
│   ├── api/
│   │   ├── auth/          # Login/logout endpoints
│   │   └── ask/           # Question answering ✨
│   ├── components/
│   │   └── ChatBox.tsx    # Chat UI ✨
│   ├── dashboard/
│   │   └── page.tsx       # Main dashboard
│   ├── lib/
│   │   └── rag-utils.ts   # Helper functions ✨
│   ├── scripts/
│   │   └── upload-documents.ts  # Document uploader ✨
│   └── types/
│       └── chat.ts        # TypeScript types ✨
├── documents/             # Your documents here 📄
├── .env.local            # Your config
└── package.json
```

✨ = New RAG system components

---

## 🚀 Key Features

- ✅ Chat UI (ChatGPT-like)
- ✅ Semantic search with Qdrant
- ✅ OpenAI embeddings & chat
- ✅ Source document display
- ✅ Error handling
- ✅ Responsive design
- ✅ Loading states
- ✅ Clear chat button

---

## 📚 Full Documentation

For detailed setup, see:
- [RAG_SETUP.md](./RAG_SETUP.md) - Complete setup guide
- [API_DOCS.md](./API_DOCS.md) - API reference
- [README.md](./README.md) - Project overview

---

## 🎯 Next Steps

After getting it working:

1. **Add more documents**: Dump PDFs/text files in `documents/`, run `npm run upload-docs`
2. **Customize prompt**: Edit `app/api/ask/route.ts` `SYSTEM_PROMPT`
3. **Change model**: Update `model: "gpt-3.5-turbo"` in `app/api/ask/route.ts`
4. **Save chat history**: Add database integration (PostgreSQL, etc.)
5. **Deploy**: Push to Vercel, AWS, or your hosting

---

## 💡 Tips

- 💰 Use `gpt-3.5-turbo` for cost-effective responses
- ⚡ Use `text-embedding-3-small` for fast embeddings
- 🔍 Ask specific questions for better results
- 📊 Check Qdrant dashboard for vector inspection
- 🧪 Test with sample questions before production

---

## 🆘 Support

Stuck? Check:

1. `.env.local` has `OPENAI_API_KEY` and `QDRANT_URL`
2. Qdrant is running: `curl http://localhost:6333/health`
3. Collection exists: `curl http://localhost:6333/collections`
4. Documents uploaded: Check Qdrant dashboard point count
5. Dev server running: Visit `http://localhost:3000`

---

**You're all set! Happy chatting! 🎉**

---

**Version**: 1.0.0  
**Last Updated**: 2024
