import crisisData from "./data/crisis_data.json";
import "./App.css";
import logo from "./assets/logo.png";
import { useState } from "react";


function getSuppliesNeeded(region) {
  const supplies = [];

  if (region.food_supply < 50) supplies.push("Food");
  if (region.water_supply < 50) supplies.push("Water");
  if (region.shelter_capacity < 50) supplies.push("Shelter");
  if (region.medical_need > 70) supplies.push("Medical Kits");

  return supplies.length > 0 ? supplies.join(", ") : "Stable";
}

function getRiskClass(risk) {
  if (risk === "Critical") return "critical";
  if (risk === "High") return "high";
  if (risk === "Medium") return "medium";
  return "low";
}

function calculateRiskScore(region) {
  let severity = 0;

  if (region.risk_level === "Critical") severity = 40;
  else if (region.risk_level === "High") severity = 30;
  else if (region.risk_level === "Medium") severity = 20;
  else severity = 10;

  const populationScore = Math.min(region.population_affected / 5000, 20);

  const shortageScore =
    ((100 - region.food_supply) +
      (100 - region.water_supply) +
      (100 - region.shelter_capacity)) / 15;

  const medicalScore = region.medical_need / 5;

  const total =
    severity +
    populationScore +
    shortageScore +
    medicalScore;

  return Math.min(Math.round(total), 100);
}

function classifyRisk(score) {
  if (score <= 30) return "Low";
  if (score <= 60) return "Medium";
  if (score <= 80) return "High";
  return "Critical";
}

function getResourceRecommendations(region) {
  const recommendations = [];

  if (region.water_supply < 50) {
    recommendations.push("Send water first");
  }

  if (region.food_supply < 50) {
    recommendations.push("Send food supplies");
  }

  if (region.medical_need > 70) {
    recommendations.push("Send medical kits");
  }

  if (region.shelter_capacity < 50) {
    recommendations.push("Send tents or housing support");
  }

  return recommendations.length > 0
    ? recommendations.join(", ")
    : "Supplies currently stable";
}

function App() {

  const [summaries, setSummaries] = useState({});
  const [selectedSummary, setSelectedSummary] = useState(null);
  const [selectedRecommendations, setSelectedRecommendations] = useState(null);
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState("");

  const [chatOpen, setChatOpen] = useState(false);
  const [chatQuestion, setChatQuestion] = useState("");
  const [chatAnswer, setChatAnswer] = useState("");

  const [misinfoOpen, setMisinfoOpen] = useState(false);
  const [misinfoText, setMisinfoText] = useState("");
  const [misinfoResult, setMisinfoResult] = useState("");



  async function getSummary(region) {
  <p>{loadingText}</p>
  setIsLoading(true);

  const response = await fetch("http://localhost:8000/summary", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ region }),
  });

  const data = await response.json();

  setIsLoading(false);
  setSelectedRegion(region.name);
  setSelectedSummary(data.summary);
}

  async function getRecommendations(region) {
  setLoadingText("Generating recommended next steps...");
  setIsLoading(true);

  const response = await fetch("http://localhost:8000/recommendations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ region }),
  });

  const data = await response.json();

  setIsLoading(false);
  setSelectedRegion(region.name);
  setSelectedRecommendations(data.recommendations);
}
async function askChatbot() {
  if (!chatQuestion.trim()) return;

  setLoadingText("AtlasAI is thinking...");
  setIsLoading(true);

  const response = await fetch("http://localhost:8000/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      question: chatQuestion,
      regions: crisisData,
    }),
  });

  const data = await response.json();

  setChatAnswer(data.answer);
  setIsLoading(false);
}
async function checkMisinformation() {
  if (!misinfoText.trim()) return;

  setLoadingText("Analyzing misinformation risk...");
  setIsLoading(true);

  const response = await fetch("http://localhost:8000/misinformation", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text: misinfoText,
    }),
  });

  const data = await response.json();

  setMisinfoResult(data.analysis);
  setIsLoading(false);
}

  return (
    <div className="dashboard">
      <header>
  <img src={logo} alt="AtlasAI Logo" className="logo" />

  <div className="header-content">
    <p className="tagline">Humanitarian Crisis Response Platform</p>

    <h1>AtlasAI Crisis Dashboard</h1>

    <p className="subtitle">
      Monitor affected regions, shortages, shelter status, and medical needs.
    </p>
  </div>
</header>

      <div className="stats">
        <div>
          <h2>{crisisData.length}</h2>
          <p>Regions Tracked</p>
        </div>
        <div>
          <h2>
            {crisisData.reduce((sum, r) => sum + r.population_affected, 0).toLocaleString()}
          </h2>
          <p>People Affected</p>
        </div>
        <div>
          <h2>{crisisData.filter((r) => r.risk_level === "Critical").length}</h2>
          <p>Critical Regions</p>
        </div>
      </div>

      <section className="cards">
        {[...crisisData].sort((a, b) =>
            calculateRiskScore(b) - calculateRiskScore(a)
        ).map((region) => {

          const riskScore = calculateRiskScore(region);
          const calculatedRisk = classifyRisk(riskScore);
          const resourceRecommendations = getResourceRecommendations(region);

          return (

            <div className="card" key={region.id}>
            <div className="card-top">
              <div>
                <h2>{region.name}</h2>
                <p>{region.disaster_type}</p>
              </div>
              <span className={`risk ${getRiskClass(region.risk_level)}`}>
                {region.risk_level}
              </span>
            </div>

            <div className="info">
              <p><strong>Risk Score:</strong> {riskScore}/100</p>
              <p><strong>Calculated Risk:</strong> {calculatedRisk}</p>
              <p><strong>Send First:</strong> {resourceRecommendations}</p>

              <p><strong>Population:</strong> {region.population_affected.toLocaleString()}</p>
              <p><strong>Supplies Needed:</strong> {getSuppliesNeeded(region)}</p>
              <p><strong>Shelter Capacity:</strong> {region.shelter_capacity}%</p>
              <p><strong>Medical Need:</strong> {region.medical_need}%</p>
            </div>

            <div className="bars">
              <label>Food Supply</label>
              <div className="bar"><span style={{ width: `${region.food_supply}%` }}></span></div>

              <label>Water Supply</label>
              <div className="bar"><span style={{ width: `${region.water_supply}%` }}></span></div>
            </div>

            <div className="alerts">
              <h3>Recent Alerts</h3>
              {region.recent_alerts.map((alert, index) => (
                <p key={index}>⚠️ {alert}</p>
              ))}
            </div>
            <button className="ai-button" onClick={() => getSummary(region)}>
              Generate AI Summary
            </button>
            <button className="ai-button secondary-button" onClick={() => getRecommendations(region)}>
              Recommended Next Steps
            </button>


            
          </div>
            );
      })}
      </section>
            {isLoading && (
              <div className="modal-overlay">
                <div className="loading-modal">
                  <div className="spinner"></div>
                  <p>{loadingText}</p>
                </div>
              </div>
            )}
          {selectedSummary && (
      <div className="modal-overlay">
        <div className="modal">
          <button className="close-button" onClick={() => setSelectedSummary(null)}>
            ×
          </button>

          <h2>AI Summary - {selectedRegion}</h2>
          <p>{selectedSummary}</p>
        </div>
      </div>
    )}
    {selectedRecommendations && (
  <div className="modal-overlay">
    <div className="modal">
      <button className="close-button" onClick={() => setSelectedRecommendations(null)}>
        ×
      </button>

      <h2>Recommended Next Steps - {selectedRegion}</h2>
      <p>{selectedRecommendations}</p>
    </div>
  </div>
)}
<button className="misinfo-button" onClick={() => setMisinfoOpen(true)}>
  Check Misinformation
</button>
<button className="chatbot-button" onClick={() => setChatOpen(true)}>
  Chat with AtlasAI
</button>
{chatOpen && (
  <div className="modal-overlay loading-overlay">
    <div className="modal chatbot-modal">
      <button className="close-button" onClick={() => setChatOpen(false)}>
        ×
      </button>

      <h2>Ask AtlasAI</h2>

      <textarea
        className="chat-input"
        placeholder="Ask something like: Which region needs help first?"
        value={chatQuestion}
        onChange={(e) => setChatQuestion(e.target.value)}
      />


      <button className="ai-button" onClick={askChatbot}>
        Ask
      </button>


      {chatAnswer && (
            <div className="chat-answer">
              <h3>AtlasAI Response</h3>
              <p>{chatAnswer}</p>
            </div>
          )}
        </div>
      </div>
    )}

    {misinfoOpen && (
  <div className="modal-overlay">
    <div className="modal chatbot-modal">
      <button className="close-button" onClick={() => setMisinfoOpen(false)}>
        ×
      </button>

      <h2>Misinformation Analysis</h2>

      <textarea
        className="chat-input"
        placeholder="Paste a suspicious emergency message, social media post, or donation request..."
        value={misinfoText}
        onChange={(e) => setMisinfoText(e.target.value)}
      />

      <button className="ai-button" onClick={checkMisinformation}>
        Analyze Risk
      </button>

      {misinfoResult && (
              <div className="chat-answer">
                <h3>AtlasAI Analysis</h3>
                <p>{misinfoResult}</p>
              </div>
            )}
          </div>
        </div>
      )}
      {isLoading && (
  <div className="modal-overlay loading-overlay">
    <div className="loading-modal">
      <div className="spinner"></div>
      <p>{loadingText}</p>
    </div>
  </div>
)}

    </div>
  );
}

export default App;