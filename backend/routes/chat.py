from flask import Blueprint, request, jsonify, session
from flask_cors import cross_origin

from backend.models.chat import Chat
from backend.models.document import Document
from backend.database import db

from backend.services.gemini_client import generate_response
from backend.services.chunker import chunk_text
from backend.services.embeddings import prepare_embeddings
from backend.services.vector_store import VectorStore
from backend.routes.pdf import vector_stores
from backend.utils.helpers import login_required

chat_bp = Blueprint("chat", __name__)


@chat_bp.route("/chat", methods=["POST", "OPTIONS"])
@login_required
@cross_origin(supports_credentials=True)
def chat():
    if request.method == "OPTIONS":
        return jsonify({}), 200

    data = request.get_json()
    document_id = data.get("document_id")
    query = data.get("query")

    if not document_id or not query:
        return jsonify({"error": "document_id and query required"}), 400

    doc = Document.query.get(document_id)

    if not doc:
        return jsonify({"error": "Invalid document"}), 404

    if doc.user_id != session["user_id"]:
        return jsonify({"error": "Unauthorized"}), 403

    if not doc.content:
        return jsonify({"error": "Document not processed"}), 400

    # # 🔥 rebuild chunks
    # raw_chunks = chunk_text(doc.content)

    # structured_chunks = [
    #     {"chunk_id": i + 1, "document_id": document_id, "text": c}
    #     for i, c in enumerate(raw_chunks)
    # ]

    # prepared_chunks = prepare_embeddings(structured_chunks)

    # # 🔥 build vector store
    # store = VectorStore()
    # dim = len(prepared_chunks[0]["embedding"])
    # store.create_index(dim)
    # store.add_embeddings(prepared_chunks)

    from backend.routes.pdf import vector_stores

# ✅ Use cached vector store if exists
    if document_id not in vector_stores:
        raw_chunks = chunk_text(doc.content)

        structured_chunks = [
        {"chunk_id": i + 1, "document_id": document_id, "text": c}
        for i, c in enumerate(raw_chunks)
    ]

        prepared_chunks = prepare_embeddings(structured_chunks)

        store = VectorStore()
        dim = len(prepared_chunks[0]["embedding"])
        store.create_index(dim)
        store.add_embeddings(prepared_chunks)

        vector_stores[document_id] = store
    else:
        store = vector_stores[document_id]

    clean_query = query.lower()
    # ✅ SEMANTIC SEARCH (REAL FIX)
    query_embedding = prepare_embeddings([{
         "chunk_id": 0,
         "document_id": document_id,
          "text": clean_query
    }])[0]["embedding"]

    top_chunks = store.search(query_embedding, k=10)

    context = "\n".join(c["text"] for c in top_chunks)
    
    # 🔥 use top chunks
    # context = "\n".join(c["text"] for c in prepared_chunks[:4])

    prompt = f"""
# You are answering STRICTLY from the document below.
# If the answer is not present, say: "Not found in the document."
Answer the question using the context below.

If the answer is partially present, answer as much as possible.


Document:
{context}

Question:
{query}
Answer clearly:
"""

    user_msg = Chat(document_id=document_id, role="user", message=query)
    db.session.add(user_msg)

    answer = generate_response(prompt)

    ai_msg = Chat(document_id=document_id, role="assistant", message=answer)
    db.session.add(ai_msg)

    db.session.commit()

    return jsonify({
        "document_id": document_id,
        "answer": answer
    }), 200
@chat_bp.route("/history/<document_id>", methods=["GET"])
@login_required
def get_chat_history(document_id):
    doc = Document.query.get(document_id)

    if not doc:
        return jsonify({"error": "Invalid document"}), 404

    if doc.user_id != session["user_id"]:
        return jsonify({"error": "Unauthorized"}), 403

    chats = Chat.query.filter_by(document_id=document_id)\
                      .order_by(Chat.created_at.asc())\
                      .all()

    messages = [
        {
            "role": c.role,
            "text": c.message
        }
        for c in chats
    ]

    # ✅ THIS IS THE FIX
    return jsonify({
        "messages": messages
    }), 200