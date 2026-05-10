from fastapi import FastAPI
from pydantic import BaseModel
from dotenv import load_dotenv
import os
import requests

load_dotenv()

from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:5174"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

WATSONX_API_KEY = os.getenv("WATSONX_API_KEY")
WATSONX_PROJECT_ID = os.getenv("WATSONX_PROJECT_ID")
WATSONX_URL = os.getenv("WATSONX_URL", "https://ca-tor.ml.cloud.ibm.com")

MODEL_ID = "meta-llama/llama-3-3-70b-instruct"


class SummaryRequest(BaseModel):
    region: dict

class TextRequest(BaseModel):
    text: str

class ChatRequest(BaseModel):
    question: str
    regions: list

def get_token():
    response = requests.post(
        "https://iam.cloud.ibm.com/identity/token",
        data={
            "grant_type": "urn:ibm:params:oauth:grant-type:apikey",
            "apikey": WATSONX_API_KEY,
        },
        headers={
            "Content-Type": "application/x-www-form-urlencoded",
            "Accept": "application/json",
        },
    )

    print("API KEY LOADED:", WATSONX_API_KEY is not None)
    print("API KEY START:", str(WATSONX_API_KEY)[:10])
    print("IAM RESPONSE:", response.status_code, response.text)

    response.raise_for_status()
    return response.json()["access_token"]


@app.get("/")
def home():
    return {"message": "AtlasAI backend is running"}

class TextRequest(BaseModel):
    text: str

class ChatRequest(BaseModel):
    question: str
    regions: list

@app.post("/summary")
def summarize_crisis(request: SummaryRequest):
    token = get_token()
    region = request.region

    prompt = f"""
    You are AtlasAI.

    Write a short crisis dashboard summary in 2 concise sentences.

    Focus only on:
    - the current danger
    - the most important emergency response actions

    Keep it professional and easy to quickly read.
    Do not repeat ideas.
    Do not list statistics.
    Stop after 2 sentences.

    Crisis data:
    {region}
    """

    response = requests.post(
        f"{WATSONX_URL}/ml/v1/text/generation?version=2024-05-31",
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        json={
            "model_id": MODEL_ID,
            "project_id": WATSONX_PROJECT_ID,
            "input": prompt,
            "parameters": {
                "max_new_tokens": 80,
                "temperature": 0.3,
            },
        },
    )

    print("WATSONX RESPONSE:", response.status_code, response.text)

    response.raise_for_status()
    result = response.json()

    return {
        "summary": result["results"][0]["generated_text"]
    }

@app.post("/recommendations")
def recommend_actions(request: SummaryRequest):
    token = get_token()
    region = request.region

    prompt = f"""
    You are AtlasAI.

    Give exactly 3 recommended next steps for this crisis.

    Format:
    1. [Action] - [short reason]
    2. [Action] - [short reason]
    3. [Action] - [short reason]

    Rules:
    - Keep each point under 15 words.
    - Do not use headings.
    - Do not explain after the list.
    - Do not use markdown bold.
    - Stop after 3 points.

    Crisis data:
    {region}
    """

    response = requests.post(
        f"{WATSONX_URL}/ml/v1/text/generation?version=2024-05-31",
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        json={
            "model_id": MODEL_ID,
            "project_id": WATSONX_PROJECT_ID,
            "input": prompt,
            "parameters": {
                "max_new_tokens": 120,
                "temperature": 0.3,
            },
        },
    )

    print("RECOMMENDATIONS RESPONSE:", response.status_code, response.text)

    response.raise_for_status()
    result = response.json()

    return {
        "recommendations": result["results"][0]["generated_text"]
    }

@app.post("/misinformation")
def check_misinformation(request: TextRequest):
    token = get_token()

    prompt = f"""
    You are AtlasAI, a crisis misinformation detector.

    Analyze the emergency message below.

    Return ONLY this format:

    Risk Level: Safe / Suspicious / High Risk
    Reason: one short sentence
    Safer Action: one short sentence

    Rules:
    - Do not repeat the emergency message.
    - Do not ask or answer follow-up questions.
    - Do not mention Charity Navigator or outside websites.
    - Do not use markdown.
    - Keep the full response under 60 words.
    - Stop after Safer Action.

    Emergency message:
    {request.text}
    """

    response = requests.post(
        f"{WATSONX_URL}/ml/v1/text/generation?version=2024-05-31",
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        json={
            "model_id": MODEL_ID,
            "project_id": WATSONX_PROJECT_ID,
            "input": prompt,
            "parameters": {
            "max_new_tokens": 90,
            "temperature": 0.2,
            "stop_sequences": ["\n\n", "Is the analysis correct?"],
        },
        },
    )

    print("MISINFORMATION RESPONSE:", response.status_code, response.text)

    response.raise_for_status()
    result = response.json()

    return {
        "analysis": result["results"][0]["generated_text"]
    }

@app.post("/chat")
def chat_with_atlas(request: ChatRequest):
    token = get_token()

    prompt = f"""
You are AtlasAI, a humanitarian crisis assistant.

Use the crisis data below to answer the user's question.
Be clear, helpful, and practical.
Do not make up regions that are not in the data.

Crisis data:
{request.regions}

User question:
{request.question}
"""

    response = requests.post(
        f"{WATSONX_URL}/ml/v1/text/generation?version=2024-05-31",
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        json={
            "model_id": MODEL_ID,
            "project_id": WATSONX_PROJECT_ID,
            "input": prompt,
            "parameters": {
                "max_new_tokens": 500,
                "temperature": 0.3,
            },
        },
    )

    print("CHAT RESPONSE:", response.status_code, response.text)

    response.raise_for_status()
    result = response.json()

    return {
        "answer": result["results"][0]["generated_text"]
    }

@app.get("/models")
def list_models():
    token = get_token()

    response = requests.get(
        f"{WATSONX_URL}/ml/v1/foundation_model_specs?version=2024-05-01",
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
    )

    response.raise_for_status()
    return response.json()