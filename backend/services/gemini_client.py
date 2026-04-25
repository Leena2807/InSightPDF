import os
import json
import re
from dotenv import load_dotenv
import google.generativeai as genai

load_dotenv()

API_KEY = os.getenv("GEMINI_API_KEY")
if not API_KEY:
    raise RuntimeError("GEMINI_API_KEY not found in environment")

genai.configure(api_key=API_KEY)

MODEL_NAME = "models/gemini-3-flash-preview"
model = genai.GenerativeModel(MODEL_NAME)

def clean_text(text: str) -> str:
    # remove bold markdown (**text** → text)
    text = re.sub(r"\*\*(.*?)\*\*", r"\1", text)
    
    # optional: clean weird bullets
    text = text.replace("*   ", "- ")
    
    return text.strip()



def generate_response(prompt: str) -> str:
    try:
        response = model.generate_content(prompt)
        return clean_text(response.text)
    except Exception as e:
        print("Gemini error:", e)
        return "⚠️ AI service temporarily unavailable. Please try again later."


def generate_summary(text: str) -> str:
    prompt = f"""
    Summarize the following document in 5-7 bullet points.
    Be concise and factual.

    Document:
    {text[:6000]}
    """
    response = model.generate_content(prompt)
    return clean_text(response.text)


def generate_mindmap(text: str) -> dict:
    prompt = f"""
    Convert the following document into a strictly hierarchical JSON mind map.
    Use ONLY "title" and "children" keys.
    JSON only. No markdown, no emojis.

    Document:
    {text[:6000]}
    """
    response = model.generate_content(prompt)
    return json.loads(response.text)
