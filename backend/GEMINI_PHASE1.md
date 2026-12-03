# Gemini Phase 1

## Configuration
Set GEMINI_API_KEY in backend/.env. Never commit this file or share its contents.
The .env.example file contains placeholders only.

## Models
Text generation: gemini-4-hydrogen
Embeddings: gemini-embedding-2

## Embedding input formats
Query: task: search result | query: {content}
Document: title: {title} | text: {content}

Gemini Embedding 2 uses task prefixes in the input text; do not pass task_type.

## Validation
Run mocked tests:
    .\.venv\Scripts\python.exe -m unittest discover -s tests -p "test_gemini_service.py" -v

Run the manual API connectivity test only when ready:
    .\.venv\Scripts\python.exe scripts\test_gemini_connection.py

The manual connectivity test makes a real Gemini API request.
