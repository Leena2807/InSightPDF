def qa_prompt(question, chunks):
    context = "\n\n".join(
        [f"Chunk {i+1}: {c['text']}" for i, c in enumerate(chunks)]
    )

    return f"""
You are an AI assistant answering questions strictly from the given context.

Rules:
- Use ONLY the context
- If answer not found, say "Not found in document"
- Be concise and clear

Context:
{context}

Question:
{question}

Answer:
"""