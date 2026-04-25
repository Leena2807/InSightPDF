from flask import Blueprint, request, jsonify, session
import os
import tempfile
import uuid

from backend.models.document import Document
from backend.models.mindmap import MindMap
from backend.database import db

from backend.utils.helpers import login_required
from backend.services.pdf_detector import detect_pdf_type
from backend.services.pdf_extractor import extract_text
from backend.services.chunker import chunk_text
from backend.services.embeddings import prepare_embeddings
from backend.services.vector_store import VectorStore
from backend.utils.text_cleaner import clean_text
from backend.services.gemini_client import (
    generate_response,
    generate_mindmap as generate_mindmap_service,
    generate_summary as get_summary_service
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

UPLOAD_DIR = os.path.join(BASE_DIR, "..", "storage", "uploads")
UPLOAD_DIR = os.path.abspath(UPLOAD_DIR)

pdf_bp = Blueprint("pdf", __name__)

documents = {}
# UPLOAD_DIR = "backend/storage/uploads"
vector_stores = {}

@pdf_bp.route("/detect-pdf-type", methods=["POST"])
@login_required
def detect_pdf_type_route():
    file = request.files.get("pdf")
    if not file: return jsonify({"error": "No PDF file provided"}), 400
    with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as tmp:
        file.save(tmp.name)
        pdf_path = tmp.name
    try:
        pdf_type = detect_pdf_type(pdf_path)
        return jsonify({"pdf_type": pdf_type})
    finally:
        os.remove(pdf_path)

@pdf_bp.route("/upload-pdf" , methods=["POST"])
@login_required
def upload_pdf():
    file = request.files.get("pdf")
    if not file : return jsonify({"error":"No PDF file provided"}) ,400
    
    user_id = session["user_id"]
    
    # ✅ REPLACED: Use UUID instead of timestamp-based ID
    document_id = str(uuid.uuid4())
    
    os.makedirs(UPLOAD_DIR, exist_ok=True)

    filename = file.filename
    save_path = os.path.join(UPLOAD_DIR, f"{document_id}_{filename}")

    file.save(save_path)

    # ✅ ADDED: Save document to database with UUID
    doc = Document(
        id=document_id,
        user_id=user_id,
        filename=filename,
        status="uploaded"
    )

    db.session.add(doc)
    db.session.commit()

    documents[document_id] = {
        "filename": filename,
        "path": save_path,
        "uploaded_by": user_id
    }

    return jsonify({
        "document_id": document_id,
        "filename": filename
    }), 201

@pdf_bp.route("/process-pdf", methods=["POST"])
@login_required
def process_pdf():
    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    document_id = data.get("document_id")

    # ✅ GET FROM DB (NOT MEMORY)
    doc = Document.query.get(document_id)
    if not doc:
        return jsonify({"error": "Invalid document ID"}), 400

    # ✅ FIXED SYNTAX ERROR HERE
    if doc.user_id != session["user_id"]:
        return jsonify({"error": "Unauthorized"}), 403

    # ⚠️ YOU STILL NEED FILE PATH (TEMP FIX: keep using memory for now)
    if document_id not in documents:
        return jsonify({"error": "File path not found (re-upload required)"}), 400

    doc_path = documents[document_id]["path"]

    doc.status = "processing"
    db.session.commit()

    doc_type = detect_pdf_type(doc_path)

    # IMAGE PDF
    if doc_type == "IMAGE_BASED":
        doc.content = "OCR_PENDING"
        doc.status = "ready"
        db.session.commit()

        return jsonify({
            "document_id": document_id,
            "pdf_type": doc_type,
            "total_chunks": 0
        }), 200

    # TEXT PDF
    raw_text = extract_text(doc_path, doc_type)
    cleaned_text = clean_text(raw_text)
    cleaned_text = cleaned_text.replace('\x00', '')

    # ✅ SAVE TO DB (THIS WAS YOUR MAIN FIX)
    doc.content = cleaned_text
    doc.status = "ready"
    db.session.commit()

    # ⚠️ TEMP: still using memory for embeddings
    documents[document_id]["text"] = cleaned_text

    raw_chunks = chunk_text(cleaned_text)

    structured_chunks = [
        {"chunk_id": idx + 1, "document_id": document_id, "text": chunk}
        for idx, chunk in enumerate(raw_chunks)
    ]

    prepared_chunks = prepare_embeddings(structured_chunks)

    store = VectorStore()
    dim = len(prepared_chunks[0]["embedding"])
    store.create_index(dim)
    store.add_embeddings(prepared_chunks)

    vector_stores[document_id] = store

    return jsonify({
        "document_id": document_id,
        "pdf_type": doc_type,
        "total_chunks": len(prepared_chunks)
    }), 200

from backend.models.summary import Summary

@pdf_bp.route("/summary", methods=["POST"])
@login_required
def generate_summary():
    data = request.get_json()
    document_id = data.get("document_id")

    doc = Document.query.get(document_id)
    if not doc:
        return jsonify({"error": "Invalid document ID"}), 400

    if doc.user_id != session["user_id"]:
        return jsonify({"error": "Unauthorized"}), 403

    # ✅ CHECK CACHE FIRST
    existing = Summary.query.filter_by(document_id=document_id).first()
    if existing:
        return jsonify({
            "document_id": document_id,
            "summary": existing.content,
            "cached": True
        }), 200

    text = doc.content
    if not text or text == "OCR_PENDING":
        return jsonify({"error": "Text not available"}), 400

    # ✅ GENERATE NEW
    summary = get_summary_service(text)

    # ✅ SAVE TO DB
    record = Summary(
        document_id=document_id,
        content=summary
    )
    db.session.add(record)
    db.session.commit()

    return jsonify({
        "document_id": document_id,
        "summary": summary,
        "cached": False
    }), 200
@pdf_bp.route("/mindmap", methods=["POST"])
@login_required
def generate_mindmap():
    data = request.get_json()
    document_id = data.get("document_id")

    # if not document_id or document_id not in documents:
    #     return jsonify({"error": "Invalid document ID"}), 400

    # doc = documents[document_id]

    # if doc.get("uploaded_by") != session["user_id"]:
    #     return jsonify({"error": "Unauthorized"}), 403
    doc = Document.query.get(document_id)

    if not doc:
        return jsonify({"error": "Invalid document ID"}), 400

    if doc.user_id != session["user_id"]:
         return jsonify({"error": "Unauthorized"}), 403

    # 1️⃣ CHECK DB CACHE
    existing = MindMap.query.filter_by(document_id=document_id).first()
    if existing:
        return jsonify({
            "document_id": document_id,
            "mindmap": existing.data,
            "cached": True
        }), 200

    # 2️⃣ GENERATE NEW MIND MAP
    # text = doc.get("text")
    text = doc.content

    if not text or text == "OCR_PENDING":
        return jsonify({"error": "Text not available"}), 400

    # ✅ CRITICAL FIX: Use the JSON service to return structured data for the graph
    try:
        mindmap_data = generate_mindmap_service(text)
    except Exception as e:
        print(f"Mindmap route error: {e}")
        return jsonify({"error": "Failed to generate mindmap"}), 500

    # 3️⃣ SAVE TO DB
    record = MindMap(
        document_id=document_id,
        data=mindmap_data
    )
    db.session.add(record)
    db.session.commit()

    return jsonify({
        "document_id": document_id,
        "mindmap": mindmap_data,
        "cached": False
    }), 200

@pdf_bp.route("/pdfs", methods=["GET"])
@login_required
def list_pdfs():
    user_id = session["user_id"]

    docs = Document.query.filter_by(user_id=user_id).all()

    return jsonify([
        {
            "id": str(d.id),
            "filename": d.filename,
            "status": d.status
        }
        for d in docs
    ]), 200

@pdf_bp.route("/pdfs/<document_id>", methods=["DELETE"])
@login_required
def delete_pdf(document_id):

    doc = Document.query.get(document_id)

    if not doc:
        return jsonify({"error": "Document not found"}), 404

    if doc.user_id != session["user_id"]:
        return jsonify({"error": "Unauthorized"}), 403

    # delete file from disk (optional)
    try:
        file_path = os.path.join(UPLOAD_DIR, f"{document_id}_{doc.filename}")
        if os.path.exists(file_path):
            os.remove(file_path)
    except Exception as e:
        print("File delete error:", e)

    # delete DB record
    db.session.delete(doc)
    db.session.commit()

    return jsonify({
        "message": "Document deleted successfully",
        "document_id": document_id
    }), 200

@pdf_bp.route("/file/<document_id>", methods=["GET"])
@login_required
def get_pdf(document_id):
    doc = Document.query.get(document_id)

    if not doc:
        return jsonify({"error": "Not found"}), 404

    if doc.user_id != session["user_id"]:
        return jsonify({"error": "Unauthorized"}), 403

    # ✅ USE SAME UPLOAD_DIR (THIS WAS YOUR MAIN MISTAKE)
    file_path = os.path.join(UPLOAD_DIR, f"{document_id}_{doc.filename}")

    # ✅ DEBUG FIRST (before return)
    print("DOC FILENAME FROM DB:", doc.filename)
    print("FINAL PATH:", file_path)
    print("EXISTS:", os.path.exists(file_path))
    print("FILES IN DIR:", os.listdir(UPLOAD_DIR))

    if not os.path.exists(file_path):
        return jsonify({"error": "File not found on server"}), 404

    from flask import send_file
    return send_file(file_path)