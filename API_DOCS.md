# RAG Bot API Documentation

## Overview

The RAG Bot API provides endpoints for authentication and document question-answering.

---

## Authentication Endpoints

### POST `/api/auth/login`

Authenticate with email and password.

**Request:**

```json
{
	"email": "admin@company.com",
	"password": "admin123"
}
```

**Response (Success):**

```json
{
	"success": true,
	"message": "Login successful"
}
```

**Response (Error):**

```json
{
	"success": false,
	"error": "Invalid email or password"
}
```

**Status Codes:**

- `200` - Login successful
- `400` - Missing credentials
- `401` - Invalid credentials

**Cookies:**

- `auth-token` - HTTP-only cookie containing auth token

---

### POST `/api/auth/logout`

Logout and invalidate session.

**Response:**

```json
{
	"success": true,
	"message": "Logout successful"
}
```

**Status Code:** `200`

---

## Question Answering Endpoints

### POST `/api/ask`

Ask a question and get an answer based on company documents.

#### Request

```json
{
	"question": "What is the company remote work policy?"
}
```

**Headers:**

```
Content-Type: application/json
```

#### Response (Success)

```json
{
	"success": true,
	"answer": "Based on our company documents, the remote work policy allows employees to work from home 2 days per week...",
	"sources": [
		{
			"text": "Remote Work Policy: Employees are allowed to work from home up to 2 days per week.",
			"score": 0.95
		},
		{
			"text": "All meetings should be scheduled between 10 AM and 4 PM to accommodate remote workers.",
			"score": 0.88
		}
	]
}
```

#### Response (Error)

```json
{
	"success": false,
	"error": "OPENAI_API_KEY not configured"
}
```

#### Status Codes

- `200` - Successfully processed question
- `400` - Invalid request (empty question, missing field)
- `500` - Server error (missing API keys, network error)

#### Query Parameters

None

#### Request Parameters

| Parameter  | Type   | Required | Description                               |
| ---------- | ------ | -------- | ----------------------------------------- |
| `question` | string | Yes      | The question to ask (max 2000 characters) |

#### Response Fields

| Field     | Type    | Description                       |
| --------- | ------- | --------------------------------- |
| `success` | boolean | Request success status            |
| `answer`  | string  | The generated answer              |
| `sources` | array   | Top 3 source documents (optional) |
| `error`   | string  | Error message (if failed)         |

#### Source Object

```typescript
{
  "text": string,      // The document chunk text
  "score": number      // Relevance score (0-1)
}
```

#### Flow Diagram

```
User Question
     ↓
Generate Embedding (OpenAI)
     ↓
Search Qdrant (top 5 vectors)
     ↓
Extract Context Chunks
     ↓
Send to GPT-3.5-turbo with Context
     ↓
Return Answer + Sources
```

---

## Error Handling

All errors return structured JSON responses:

```json
{
	"success": false,
	"error": "Description of what went wrong"
}
```

### Common Errors

| Error                           | Status | Cause                     | Solution                             |
| ------------------------------- | ------ | ------------------------- | ------------------------------------ |
| `OPENAI_API_KEY not configured` | 500    | Missing API key           | Set `OPENAI_API_KEY` in `.env.local` |
| `QDRANT_URL not configured`     | 500    | Missing Qdrant URL        | Set `QDRANT_URL` in `.env.local`     |
| `Invalid JSON in request body`  | 400    | Malformed JSON            | Check JSON syntax                    |
| `Question is required`          | 400    | Empty question            | Provide non-empty question           |
| `Failed to generate embedding`  | 500    | OpenAI API error          | Check API key validity               |
| `Collection not found`          | 500    | Qdrant collection missing | Create collection first              |

---

## Rate Limiting

Currently, no rate limiting is implemented. For production:

1. Implement per-user rate limiting
2. Use Redis for distributed rate limiting
3. Suggested limits: 10 req/min per user

---

## Authentication

Currently using HTTP-only cookies for session management.

### Improve for Production:

1. Use JWT tokens with expiration
2. Implement refresh token rotation
3. Add CSRF protection
4. Use HTTPS for all endpoints

---

## Data Validation

### Question Validation

- **Type:** string
- **Min length:** 1 character
- **Max length:** 2000 characters
- **Trimmed:** Yes (whitespace removed)
- **Pattern:** No specific pattern required

---

## Performance Metrics

### Typical Response Times

| Operation          | Time       |
| ------------------ | ---------- |
| Generate Embedding | ~100-200ms |
| Qdrant Search      | ~50-100ms  |
| GPT Response       | ~1-3s      |
| **Total**          | **~1-3s**  |

### Optimization Tips

1. Cache popular questions
2. Use vector index for faster searches
3. Reduce context window size
4. Enable client-side request debouncing

---

## Code Examples

### JavaScript/TypeScript (Browser)

```typescript
async function askQuestion(question: string) {
	const response = await fetch("/api/ask", {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
		},
		body: JSON.stringify({ question }),
	});

	if (!response.ok) {
		throw new Error(`HTTP ${response.status}`);
	}

	const data = await response.json();

	if (!data.success) {
		throw new Error(data.error);
	}

	console.log("Answer:", data.answer);
	console.log("Sources:", data.sources);
}

askQuestion("What is the company policy on vacation?");
```

### cURL

```bash
curl -X POST http://localhost:3000/api/ask \
  -H "Content-Type: application/json" \
  -d '{
    "question": "What is the company remote work policy?"
  }'
```

### Python

```python
import requests
import json

url = "http://localhost:3000/api/ask"
payload = {
    "question": "What is the company remote work policy?"
}

response = requests.post(
    url,
    headers={"Content-Type": "application/json"},
    json=payload
)

data = response.json()
print(f"Answer: {data['answer']}")
print(f"Sources: {data['sources']}")
```

---

## Best Practices

1. **Error Handling**: Always check `success` field before using `answer`
2. **Question Crafting**: Ask specific questions for better results
3. **Caching**: Cache responses for identical questions
4. **Logging**: Log questions and responses for analytics
5. **Monitoring**: Track response times and error rates

---

## Versioning

Current API Version: **1.0.0**

No breaking changes planned for v1.x

---

## Support

For API issues:

1. Check this documentation
2. Review error messages
3. Check OpenAI and Qdrant status pages
4. Review environment configuration

---

**Last Updated**: 2024
**Maintainer**: RAG Bot Team
