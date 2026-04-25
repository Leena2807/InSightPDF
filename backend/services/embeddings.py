from sentence_transformers import SentenceTransformer

# Load once (important for performance)
_model = SentenceTransformer("all-MiniLM-L6-v2")

def prepare_embeddings(chunks):
    """
    Takes structured chunks and adds real embeddings.
    """
    texts = [chunk["text"] for chunk in chunks]

    embeddings = _model.encode(texts).tolist()

    prepared_chunks = []
    for chunk, emb in zip(chunks, embeddings):
        prepared_chunks.append({
            "chunk_id": chunk["chunk_id"],
            "document_id": chunk["document_id"],
            "text": chunk["text"],
            "embedding": emb
        })

    return prepared_chunks