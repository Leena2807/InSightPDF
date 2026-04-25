# 🧠 InSightPDF (PDF-Summarizer)

InSightPDF is an advanced, AI-powered full-stack application that transforms static documents into interactive learning and analysis experiences. By leveraging Retrieval-Augmented Generation (RAG), it enables users to chat with their PDFs, visualize concepts through dynamic mind maps, and generate meaningful summaries from document content.

---

## ✨ Key Features

💬 Conversational RAG Interface  
Chat directly with your documents using semantic search. Uses FAISS vector search and Sentence-Transformers embeddings to retrieve relevant context and generate responses.

🕸️ Dynamic Mind Mapping  
Automatically extracts hierarchical concepts from documents and renders them as an interactive, zoomable graph interface.

📄 Smart PDF Processing  
Handles text-based PDFs with structured processing including text extraction, chunking, and metadata generation for efficient context retrieval.

🧠 AI-Based Summarization  
Generates concise and structured summaries from processed document content.

🔒 Secure Authentication  
User signup, login, and session management using PostgreSQL.

---

## 🛠️ Technology Stack

### Frontend
- React 18 + Vite  
- Tailwind CSS & Framer Motion  
- Lucide React  
- React Flow  

### Backend
- Python 3 & Flask (REST API)  
- PostgreSQL & Flask-SQLAlchemy  
- FAISS (Vector Database)  
- Sentence-Transformers (Embeddings)  
- PdfPlumber (Document Parsing)  

---

## 🚀 Getting Started

### 1. Prerequisites
- Node.js (v18+)  
- Python (3.9+)  
- PostgreSQL installed and running  

---

### 2. Database Setup

sql id="d2b7s1" CREATE DATABASE pdf_summarizer; CREATE USER pdf_user WITH ENCRYPTED PASSWORD 'pdf_password'; GRANT ALL PRIVILEGES ON DATABASE pdf_summarizer TO pdf_user; 

---

### 3. Backend Setup

bash id="f3n92k" cd backend python -m venv venv  # Activate environment source venv/bin/activate      # Mac/Linux venv\Scripts\activate         # Windows  pip install -r requirements.txt python app.py 

Backend runs on:  
http://localhost:5000

---

### 4. Frontend Setup

bash id="p8x3mj" cd frontend npm install npm run dev 

Frontend runs on:  
http://localhost:5173

---

## 📂 Project Structure

📦 InSightPDF  ┣ 📂 backend  ┃ ┣ 📂 db  ┃ ┣ 📂 models  ┃ ┣ 📂 routes  ┃ ┣ 📂 services  ┃ ┣ 📂 storage  ┃ ┣ 📂 static  ┃ ┗ 📜 app.py  ┗ 📂 frontend    ┣ 📂 src    ┃ ┣ 📂 components    ┃ ┣ 📂 pages    ┃ ┣ 📂 utils    ┃ ┣ 📜 App.jsx    ┃ ┗ 📜 index.css    ┗ 📜 package.json

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome.

---

## 📝 License

This project is licensed under the MIT License.

---

## 👥 Credits

Developed as part of a collaborative project.  
This version is implemented and extended by *Leena Ghuge