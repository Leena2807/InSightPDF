from flask import Blueprint, jsonify, session
from backend.routes.pdf import documents
from flask_cors import cross_origin
from backend.utils.helpers import login_required

status_bp = Blueprint("status", __name__)

@status_bp.route("/status/<document_id>", methods=["GET"])
@cross_origin(supports_credentials=True)
@login_required
def get_status(document_id):
    if document_id not in documents:
        return jsonify({"error": "Document not found"}), 404

    return jsonify({
        "document_id": document_id,
        "status": documents[document_id].get("status", "unknown")
    }), 200