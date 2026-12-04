from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1.applications import router as applications_router
from app.api.v1.experiments import router as experiments_router
from app.api.v1.docker_faults import router as docker_faults_router
from app.api.v1.analysis import router as analysis_router, alias_router as analysis_alias_router
from app.api.v1.remediation import router as remediation_router, alias_router as remediation_alias_router
from app.api.v1.ai import router as ai_router

app = FastAPI(
    title="FaultLens Backend API",
    description="Microservice Resilience Testing & Automated Root-Cause Analysis Platform API",
    version="1.0.0",
)

# Enable CORS for frontend development server
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "https://faultlens-nine.vercel.app",
        "https://faultlens.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API Routers
app.include_router(applications_router)
app.include_router(applications_router, prefix="/api")  # Alias for /api/applications
app.include_router(experiments_router)
app.include_router(docker_faults_router)
app.include_router(analysis_router)
app.include_router(analysis_alias_router)
app.include_router(remediation_router)
app.include_router(remediation_alias_router)
app.include_router(ai_router)

@app.get("/")
async def root():
    return {
        "status": "online",
        "service": "FaultLens API",
        "version": "1.0.0",
        "docs": "/docs"
    }

@app.get("/health")
async def health():
    return {"status": "healthy"}
