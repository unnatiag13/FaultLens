# FaultLens

### Microservice Fault Injection, Blast-Radius Visualization & Automated Root-Cause Analysis

FaultLens is a **Chaos Engineering and AIOps platform** that helps developers test microservice resilience by simulating failures, visualizing cascading impacts, identifying root causes, and generating actionable remediation patches.

## Key Features

- **Service Discovery:** Import Docker Compose files and automatically map service dependencies.
- **Interactive Dependency Graph:** Visualize microservices, their connections, and health status.
- **Fault Injection:** Simulate service failures, latency, HTTP errors, packet loss, and database issues.
- **Blast-Radius Analysis:** Identify affected services and visualize cascading failures.
- **Automated RCA:** Detect root causes using explainable confidence scoring.
- **AI-Assisted Remediation:** Generate code patches with optional Google Gemini integration and developer approval.
- **Experiment History:** Track experiments, RCA reports, and remediation decisions.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS, React Flow |
| Backend | Python, FastAPI, Pydantic |
| Visualization | @xyflow/react |
| Containerization | Docker, Docker Compose |
| AI Integration | Google Gemini API (Optional) |
| Storage | JSON-based persistence |

## Project Structure

```text
FaultLens/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── models/
│   │   ├── services/
│   │   └── main.py
│   ├── tests/
│   └── requirements.txt
├── src/
│   ├── components/
│   ├── pages/
│   ├── services/
│   └── utils/
├── faultlens-demo-compose.yml
├── demo_backend.py
└── package.json
```

## Getting Started

**Prerequisites:** Python 3.10+, Node.js 18+, npm. Docker is optional.

**1. Clone the repository**
```bash
git clone <repository-url>
cd FaultLens
```

**2. Start Backend**
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**3. Start Frontend** (new terminal, project root)
```bash
npm install
npm run dev
```

Frontend: `http://localhost:5173`

API Documentation: `http://localhost:8000/docs`

**Optional Docker Demo**
```bash
docker compose -p faultlens-demo -f faultlens-demo-compose.yml up -d
```

## Verification

```bash
python -m unittest discover backend/tests
npm run build
```

## Team

**3rd Year Mini Project**

- Unnati Agarwal — Product Lead & Backend Development
- Nivedita Sharma — AI & Resilience Engineering
- Aditya Garg — Frontend Development

---

**FaultLens — Understand failures. Trace their impact. Build resilient systems.**