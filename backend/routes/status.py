from flask import Blueprint, jsonify, session
from flask_cors import cross_origin
from backend.utils.helpers import login_required
from backend.models.document import Document

status_bp = Blueprint("status", __name__)

@status_bp.route("/status/<document_id>", methods=["GET"])
@cross_origin(supports_credentials=True)
@login_required
def get_status(document_id):

    doc = Document.query.get(document_id)

    if not doc:
        return jsonify({"error": "Document not found"}), 404

    if doc.user_id != session["user_id"]:
        return jsonify({"error": "Unauthorized"}), 403

    return jsonify({
        "document_id": document_id,
        "status": doc.status
    }), 200