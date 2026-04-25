from flask import Flask
from flask_cors import CORS
from dotenv import load_dotenv
import os

from backend.database import db
from backend.routes.auth import auth_bp
from backend.routes.pdf import pdf_bp
from backend.routes.chat import chat_bp
from backend.routes.status import status_bp
from backend.models.summary import Summary

# force model imports so tables register
from backend.models.user import User
from backend.models.document import Document
from backend.models.mindmap import MindMap
from backend.models.chat import Chat

load_dotenv()

app = Flask(__name__)
app.secret_key = "dev-secret-key"

app.config["SQLALCHEMY_DATABASE_URI"] = (
    "postgresql://pdf_user:pdf_password@localhost:5432/pdf_summarizer"
)
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

app.config.update(
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=False,
)

CORS(
    app,
    supports_credentials=True,
    origins=["http://localhost:5173"],
)

db.init_app(app)

app.register_blueprint(auth_bp, url_prefix="/auth")
app.register_blueprint(pdf_bp, url_prefix="/pdf")
app.register_blueprint(chat_bp, url_prefix="/chat")
app.register_blueprint(status_bp, url_prefix="/status")

if __name__ == "__main__":
    app.run(debug=True, port=5000)