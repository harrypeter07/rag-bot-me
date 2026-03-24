# Quick Start: Gemini RAG Bot

Complete setup in 10 minutes with Google Gemini.

---

## ⚡ 10-Minute Setup

### 1. Get Gemini API Key (2 min)

1. Visit [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Click "Create API Key"
3. Copy the key (starts with `AI...`)

### 2. Configure Environment (1 min)

```bash
# Edit .env.local
GEMINI_API_KEY=your-key-here
QDRANT_URL=http://localhost:6333
QDRANT_API_KEY=optional-for-cloud
```

### 3. Setup Qdrant (2 min)

```bash
# Start Qdrant with Docker
docker run -p 6333:6333 qdrant/qdrant:latest

# Create 768-dimensional vector collection
curl -X PUT http://localhost:6333/collections/company_documents \
  -H "Content-Type: application/json" \
  -d '{"vectors":{"size":768,"distance":"Cosine"}}'
```

### 4. Start Dev Server (1 min)

```bash
npm run dev
# Open http://localhost:3000
```

### 5. Login (1 min)

- Email: `admin@company.com`
- Password: `admin123`

### 6. Upload PDF & Chat (3 min)

1. On Dashboard, use "Upload PDF" card
2. Select a PDF document
3. Wait for upload (shows progress)
4. Ask questions about the PDF!

---

## 📄 Example PDFs to Test

### Option A: Use Sample Docs (Already Included)

- Remote Work Policy
- Benefits Guide

Upload these to test:

```bash
# Files are in ./documents/ folder
# BUT they need re-embedding for Gemini (768-dim)
# Just upload them via the UI
```

### Option B: Upload Your Own

1. Prepare a PDF document
2. Click "Upload PDF" on dashboard
3. Select your file
4. Chunks are automatically created, embedded, and indexed

### Option C: Create Test Document

Create `test.pdf` with sample content and upload.

---

## 🧪 Test the System

### Test 1: Upload PDF

```bash
# You should see on dashboard:
# ✓ File selected: document.pdf
# ✓ Upload button enabled
# Click "Upload PDF"
# Wait for success message
```

### Test 2: Ask a Question

```bash
# Type in chat: "Summarize the document"
# Bot should respond with document summary

# Type: "What is mentioned about [topic]?"
# Bot should answer based on document content
```

### Test 3: Verify Search Works

```bash
# Multiple questions should retrieve different chunks
# Questions not in document should say "Not found in documents"
```

---

## 🔑 Key Differences from OpenAI Version

| Feature         | OpenAI                 | Gemini              |
| --------------- | ---------------------- | ------------------- |
| Embedding Model | text-embedding-3-small | embedding-001       |
| Vector Size     | 1536                   | 768                 |
| LLM             | gpt-3.5-turbo          | gemini-1.5-flash    |
| PDF Upload      | No                     | **Yes!** ✨         |
| Speed           | Medium                 | **Fast** ✨         |
| Cost            | $0.02/1M tokens        | Free tier available |

---

## ⚙️ Key Configuration

```typescript
// Gemini Models (app/lib/gemini.ts)
embedding-001          // 768-dimensional vectors
gemini-1.5-flash       // Fast LLM, 1M context

// PDF Processing (app/lib/document-processor.ts)
Chunk Size: 500 chars
Overlap: 100 chars
Min Chunk: 50 chars

// Qdrant Collection
Size: 768 dimensions
Distance: Cosine similarity
Collection: "company_documents"

// Batch Processing
Embedding Batch: 5 at a time
Batch Delay: 100ms
Upload Batch: 100 at a time
```

---

## 🐛 Troubleshooting

### "PDF Upload Failed"

- Check file is valid PDF
- Check PDF is not password-protected
- Check file size < 50MB

### "Collection not found"

- Create collection with `curl` command above
- Vector size MUST be 768
- Collection name MUST be "company_documents"

### "No answers from bot"

- Upload a PDF first (using the PDF Uploader)
- Wait for "Upload success" message
- Try asking about specific content

### "Slow Responses"

- Gemini API might be busy
- Check internet connection
- Reduce chunk overlap in config

---

## 📊 API Endpoints

### POST `/api/upload`

Upload PDF and generate embeddings

### POST `/api/ask`

Ask question, get answer from documents

### GET `/api/upload`

Check upload endpoint status

---

## 🚀 What's Happening Behind the Scenes

### When You Upload a PDF:

1. PDF → Text extraction (pdf-parse)
2. Text → Chunks (500 chars, 100-char overlap)
3. Chunks → Embeddings (Gemini embedding-001)
4. Embeddings → Qdrant (768-dimensional vectors)
5. Ready for search!

### When You Ask a Question:

1. Question → Embedding (Gemini)
2. Embedding → Search Qdrant (768-dim)
3. Top 5 chunks → Context
4. Context + Question → Gemini LLM
5. Answer ← Return to chat

---

## 💡 Tips

1. **Better Answers**: Upload documents with clear structure
2. **Faster Processing**: Smaller PDFs upload faster
3. **Multiple Documents**: Upload multiple PDFs, all searchable
4. **Clear Questions**: Specific questions get better answers
5. **Check Sources**: View source chunks in chat

---

## 📚 Full Documentation

For detailed setup, see:

- `GEMINI_INTEGRATION.md` - Complete Gemini guide
- `RAG_SETUP.md` - Advanced setup
- `API_DOCS.md` - API reference

---

## ✅ Checklist

- [ ] Gemini API key obtained
- [ ] `.env.local` configured
- [ ] Qdrant running (docker)
- [ ] Collection created (768-dim)
- [ ] Dev server running (npm run dev)
- [ ] Logged in (admin@company.com)
- [ ] PDF uploaded successfully
- [ ] Asked a question
- [ ] Got an answer!

---

## 🎉 You're Ready!

Your Gemini-powered RAG chatbot is live. Start uploading documents and asking questions!

---

**Quick Links:**

- 🔑 [Get Gemini API Key](https://makersuite.google.com/app/apikey)
- 🐋 [Install Docker](https://docker.com)
- 📖 [Gemini Docs](https://ai.google.dev/docs)
- 🔍 [Qdrant Docs](https://qdrant.tech/documentation/)

---

**Version**: 2.0.0  
**Last Updated**: 2024
