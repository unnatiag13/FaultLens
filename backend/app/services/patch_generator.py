import difflib
import re
from typing import Dict, Any, List, Tuple, Optional

from app.models.remediation import RemediationResponse, SuggestedPatch, ReviewRecord
from app.services.rca_engine import generate_root_cause_analysis
from app.services.store import store_instance
from app.services.ai_enrichment import enrich_patch_with_ai


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "_", value.strip().lower()).strip("_")
    return slug or "service"


def _camel_case(value: str) -> str:
    parts = [p for p in re.split(r"[^a-zA-Z0-9]+", value.strip()) if p]
    if not parts:
        return "Service"
    return "".join(p.capitalize() for p in parts)


def _detect_language(runtime: str) -> str:
    rt = (runtime or "").lower()
    if any(tok in rt for tok in ("node", "javascript", "typescript", "express", "nest", "next")):
        return "javascript"
    if any(tok in rt for tok in ("go", "golang", "envoy", "gin", "fiber")):
        return "go"
    return "python"


def _classify_fault(fault_type: str, target_service_type: str, custom_category: Optional[str] = None) -> str:
    if custom_category:
        cc = custom_category.lower()
        if any(tok in cc for tok in ("database", "db", "pool")):
            return "database_failure"
        if any(tok in cc for tok in ("http", "503", "api", "code")):
            return "http_api_failure"
        if any(tok in cc for tok in ("process", "termination", "kill")):
            return "service_failure"
        return "high_latency"

    ft = (fault_type or "").lower()
    st = (target_service_type or "").lower()
    if any(tok in ft for tok in ("database", "db", "postgres", "mysql", "mongo", "redis", "pool")) or (
        "database" in st and "latency" not in ft
    ):
        return "database_failure"
    if any(tok in ft for tok in ("latency", "delay", "slow", "timeout", "packet", "cpu", "memory")):
        return "high_latency"
    if any(tok in ft for tok in ("http", "503", "502", "500", "504", "api", "gateway")):
        return "http_api_failure"
    return "service_failure"


def _build_unified_patch(target_file: str, before_code: str, after_code: str) -> str:
    before_lines = before_code.splitlines(keepends=True)
    after_lines = after_code.splitlines(keepends=True)
    diff = difflib.unified_diff(
        before_lines,
        after_lines,
        fromfile=f"a/{target_file}",
        tofile=f"b/{target_file}",
        lineterm="\n",
    )
    return "".join(diff)


def _generate_patch_template(
    fault_category: str,
    language: str,
    caller_name: str,
    caller_id: str,
    target_name: str,
    target_id: str,
    target_port: int,
) -> Tuple[str, str, str, str]:
    """
    Returns (target_file, patch_title, before_code, after_code) tailored to
    the fault category, runtime language, caller service, and root-cause target.
    """
    caller_slug = _slugify(caller_id.replace("-service", ""))
    target_slug = _slugify(target_id.replace("-service", ""))
    target_pascal = _camel_case(target_name.replace("Service", ""))
    env_var = f"{target_slug.upper()}_URL"

    if fault_category == "high_latency":
        patch_title = "Request Timeout Guards & Deadline Propagation"
        if language == "javascript":
            target_file = f"services/{caller_slug}/clients/{target_slug}Client.js"
            before_code = f"""const axios = require('axios');

async function call{target_pascal}Service(payload, requestId) {{
  // Unbounded synchronous wait: hangs event loop / worker queue on upstream delay
  const response = await axios.post(
    `${{process.env.{env_var}}}/v1/execute`,
    payload,
    {{ headers: {{ 'X-Request-Id': requestId }} }}
  );
  return response.data;
}}"""
            after_code = f"""const axios = require('axios');

const UPSTREAM_TIMEOUT_MS = 1200;

async function call{target_pascal}Service(payload, requestId, deadlineMs = UPSTREAM_TIMEOUT_MS) {{
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Math.min(deadlineMs, UPSTREAM_TIMEOUT_MS));

  try {{
    const response = await axios.post(
      `${{process.env.{env_var}}}/v1/execute`,
      payload,
      {{
        signal: controller.signal,
        timeout: UPSTREAM_TIMEOUT_MS,
        headers: {{
          'X-Request-Id': requestId,
          'X-Request-Deadline-Ms': String(deadlineMs),
        }},
      }}
    );
    return response.data;
  }} catch (err) {{
    if (err.name === 'CanceledError' || err.code === 'ECONNABORTED') {{
      return {{ status: 'degraded', cached: true, reason: '{target_name} deadline exceeded' }};
    }}
    throw err;
  }} finally {{
    clearTimeout(timeout);
  }}
}}"""
        elif language == "go":
            target_file = f"services/{caller_slug}/clients/{target_slug}_client.go"
            before_code = f"""package clients

import (
\t"bytes"
\t"net/http"
)

func Call{target_pascal}Service(endpoint string, body []byte) (*http.Response, error) {{
\t// Default http.Client has no timeout; sockets remain blocked indefinitely
\treturn http.Post(endpoint+"/v1/execute", "application/json", bytes.NewReader(body))
}}"""
            after_code = f"""package clients

import (
\t"bytes"
\t"context"
\t"net/http"
\t"time"
)

var {target_slug}Client = &http.Client{{Timeout: 1500 * time.Millisecond}}

func Call{target_pascal}Service(ctx context.Context, endpoint string, body []byte) (*http.Response, error) {{
\t// Enforce strict deadline propagation to prevent upstream latency cascade
\treqCtx, cancel := context.WithTimeout(ctx, 1200*time.Millisecond)
\tdefer cancel()

\treq, err := http.NewRequestWithContext(reqCtx, http.MethodPost, endpoint+"/v1/execute", bytes.NewReader(body))
\tif err != nil {{
\t\treturn nil, err
\t}}
\treq.Header.Set("Content-Type", "application/json")
\treq.Header.Set("X-Request-Deadline-Ms", "1200")
\treturn {target_slug}Client.Do(req)
}}"""
        else:
            target_file = f"services/{caller_slug}/{target_slug}_client.py"
            before_code = f"""import requests

def invoke_{target_slug}(payload: dict, request_id: str) -> dict:
    \"\"\"Blocking HTTP call with no timeout or deadline propagation.\"\"\"
    response = requests.post(
        f"{{{env_var}}}/v1/execute",
        json=payload,
        headers={{"X-Request-Id": request_id}},
    )
    return response.json()"""
            after_code = f"""import asyncio
import httpx

UPSTREAM_TIMEOUT_SEC = 1.2

async def invoke_{target_slug}(payload: dict, request_id: str, deadline_ms: int = 1200) -> dict:
    \"\"\"Async non-blocking call with strict timeout guard and deadline propagation.\"\"\"
    timeout = httpx.Timeout(connect=0.4, read=min(UPSTREAM_TIMEOUT_SEC, deadline_ms / 1000.0), write=0.5, pool=0.5)
    async with httpx.AsyncClient(timeout=timeout) as client:
        try:
            response = await client.post(
                f"{{{env_var}}}/v1/execute",
                json=payload,
                headers={{
                    "X-Request-Id": request_id,
                    "X-Request-Deadline-Ms": str(deadline_ms),
                }},
            )
            response.raise_for_status()
            return response.json()
        except httpx.TimeoutException:
            return {{"status": "degraded", "fallback": True, "reason": "{target_name} timeout guard triggered"}}"""
        return target_file, patch_title, before_code, after_code

    if fault_category == "database_failure":
        patch_title = "Connection Pool Sizing, Health Checks & Read-Replica Fallback"
        if language == "javascript":
            target_file = f"services/{caller_slug}/db/{target_slug}Pool.js"
            before_code = f"""const {{ Pool }} = require('pg');

const pool = new Pool({{
  connectionString: process.env.DATABASE_URL,
}});

async function query{target_pascal}Records(entityId) {{
  const res = await pool.query('SELECT * FROM records WHERE id = $1', [entityId]);
  return res.rows;
}}"""
            after_code = f"""const {{ Pool }} = require('pg');

const primaryPool = new Pool({{
  connectionString: process.env.DATABASE_URL,
  max: 25,
  idleTimeoutMillis: 15000,
  connectionTimeoutMillis: 1500,
  statement_timeout: 2000,
}});

const replicaPool = new Pool({{
  connectionString: process.env.READ_REPLICA_URL || process.env.DATABASE_URL,
  max: 15,
  connectionTimeoutMillis: 1000,
}});

async function query{target_pascal}Records(entityId, cache) {{
  try {{
    await primaryPool.query('SELECT 1');
    const res = await primaryPool.query('SELECT * FROM records WHERE id = $1', [entityId]);
    return res.rows;
  }} catch (err) {{
    try {{
      const replicaRes = await replicaPool.query('SELECT * FROM records WHERE id = $1', [entityId]);
      return replicaRes.rows;
    }} catch (_) {{
      return (await cache.get(`record:${{entityId}}`)) || [];
    }}
  }}
}}"""
        elif language == "go":
            target_file = f"services/{caller_slug}/db/{target_slug}_pool.go"
            before_code = f"""package db

import "database/sql"

func Query{target_pascal}Records(db *sql.DB, id string) (*sql.Rows, error) {{
\t// Unbounded pool connections and no health check or fallback
\treturn db.Query("SELECT id, status FROM records WHERE id = $1", id)
}}"""
            after_code = f"""package db

import (
\t"context"
\t"database/sql"
\t"time"
)

func ConfigurePool(db *sql.DB) {{
\tdb.SetMaxOpenConns(25)
\tdb.SetMaxIdleConns(10)
\tdb.SetConnMaxLifetime(5 * time.Minute)
}}

func Query{target_pascal}Records(ctx context.Context, primary *sql.DB, replica *sql.DB, id string) (*sql.Rows, error) {{
\thealthCtx, cancel := context.WithTimeout(ctx, 800*time.Millisecond)
\tdefer cancel()

\tif err := primary.PingContext(healthCtx); err != nil && replica != nil {{
\t\treturn replica.QueryContext(ctx, "SELECT id, status FROM records WHERE id = $1", id)
\t}}
\treturn primary.QueryContext(ctx, "SELECT id, status FROM records WHERE id = $1", id)
}}"""
        else:
            target_file = f"services/{caller_slug}/db/{target_slug}_repository.py"
            before_code = f"""from sqlalchemy import create_engine, text

engine = create_engine(DATABASE_URL)

def fetch_{target_slug}_record(record_id: str) -> dict | None:
    with engine.connect() as conn:
        row = conn.execute(text("SELECT * FROM records WHERE id = :id"), {{"id": record_id}}).first()
        return dict(row._mapping) if row else None"""
            after_code = f"""from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError

primary_engine = create_engine(
    DATABASE_URL,
    pool_size=20,
    max_overflow=10,
    pool_timeout=1.5,
    pool_pre_ping=True,
    pool_recycle=300,
)
replica_engine = create_engine(READ_REPLICA_URL, pool_size=15, pool_pre_ping=True)

def fetch_{target_slug}_record(record_id: str, cache_client=None) -> dict:
    try:
        with primary_engine.connect() as conn:
            row = conn.execute(text("SELECT * FROM records WHERE id = :id"), {{"id": record_id}}).first()
            return dict(row._mapping) if row else {{}}
    except SQLAlchemyError:
        try:
            with replica_engine.connect() as conn:
                row = conn.execute(text("SELECT * FROM records WHERE id = :id"), {{"id": record_id}}).first()
                return dict(row._mapping) if row else {{}}
        except SQLAlchemyError:
            cached = cache_client.get(f"record:{{record_id}}") if cache_client else None
            return cached or {{"status": "degraded_cache_miss", "record_id": record_id}}"""
        return target_file, patch_title, before_code, after_code

    if fault_category == "http_api_failure":
        patch_title = "Status-Code-Aware Retry Policy & Graceful Degradation"
        if language == "javascript":
            target_file = f"services/{caller_slug}/middleware/{target_slug}Retry.js"
            before_code = f"""const fetch = require('node-fetch');

async function forwardTo{target_pascal}(req) {{
  const res = await fetch(`${{process.env.{env_var}}}:${{req.path}}`, {{ method: req.method }});
  return res.json();
}}"""
            after_code = f"""const fetch = require('node-fetch');

const RETRYABLE_STATUSES = new Set([502, 503, 504]);

async function forwardTo{target_pascal}(req, maxAttempts = 3) {{
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {{
    const res = await fetch(`${{process.env.{env_var}}}:${{req.path}}`, {{ method: req.method }});
    if (res.ok) return res.json();
    if (!RETRYABLE_STATUSES.has(res.status) || attempt === maxAttempts) {{
      return {{ status: 'degraded', upstreamStatus: res.status, fallback: true }};
    }}
    await new Promise((r) => setTimeout(r, 150 * Math.pow(2, attempt - 1)));
  }}
}}"""
        elif language == "go":
            target_file = f"services/{caller_slug}/proxy/{target_slug}_retry.go"
            before_code = f"""package proxy

import "net/http"

func ForwardTo{target_pascal}(client *http.Client, req *http.Request) (*http.Response, error) {{
\t// No status-code retry or graceful degradation on 502/503/504
\treturn client.Do(req)
}}"""
            after_code = f"""package proxy

import (
\t"net/http"
\t"time"
)

func ForwardTo{target_pascal}(client *http.Client, req *http.Request) (*http.Response, error) {{
\tvar resp *http.Response
\tvar err error
\tfor attempt := 0; attempt < 3; attempt++ {{
\t\tresp, err = client.Do(req)
\t\tif err == nil && resp.StatusCode < 500 {{
\t\t\treturn resp, nil
\t\t}}
\t\tif resp != nil && resp.StatusCode != http.StatusBadGateway &&
\t\t\tresp.StatusCode != http.StatusServiceUnavailable &&
\t\t\tresp.StatusCode != http.StatusGatewayTimeout {{
\t\t\treturn resp, err
\t\t}}
\t\ttime.Sleep(time.Duration(150*(1<<attempt)) * time.Millisecond)
\t}}
\treturn resp, err
}}"""
        else:
            target_file = f"services/{caller_slug}/{target_slug}_http_client.py"
            before_code = f"""import requests

def call_{target_slug}_api(path: str, payload: dict) -> dict:
    response = requests.post(f"{{{env_var}}}{{path}}", json=payload)
    response.raise_for_status()
    return response.json()"""
            after_code = f"""import time
import requests

RETRYABLE_STATUS_CODES = {{502, 503, 504}}

def call_{target_slug}_api(path: str, payload: dict, max_attempts: int = 3) -> dict:
    for attempt in range(1, max_attempts + 1):
        try:
            response = requests.post(f"{{{env_var}}}{{path}}", json=payload, timeout=(0.5, 2.0))
            if response.status_code < 400:
                return response.json()
            if response.status_code not in RETRYABLE_STATUS_CODES or attempt == max_attempts:
                return {{
                    "status": "degraded",
                    "upstream_status": response.status_code,
                    "fallback": True,
                }}
        except requests.RequestException:
            if attempt == max_attempts:
                return {{"status": "degraded", "fallback": True, "reason": "{target_name} HTTP unavailable"}}
        time.sleep(0.2 * (2 ** (attempt - 1)))"""
        return target_file, patch_title, before_code, after_code

    # Default: service_failure (Circuit Breaker + Fallback + Exponential Backoff)
    patch_title = "Circuit Breaker & Exponential Backoff"
    if language == "javascript":
        target_file = f"services/{caller_slug}/clients/{target_slug}Client.js"
        before_code = f"""const axios = require('axios');

async function call{target_pascal}(payload, token) {{
  // Unprotected synchronous call; throws on {target_name} crash
  const res = await axios.post(
    `${{process.env.{env_var}}}/v1/process`,
    payload,
    {{ headers: {{ Authorization: `Bearer ${{token}}` }} }}
  );
  return res.data;
}}"""
        after_code = f"""const CircuitBreaker = require('opossum');
const axios = require('axios');

async function rawCall{target_pascal}(payload, token) {{
  const res = await axios.post(
    `${{process.env.{env_var}}}/v1/process`,
    payload,
    {{ timeout: 2000, headers: {{ Authorization: `Bearer ${{token}}` }} }}
  );
  return res.data;
}}

const breaker = new CircuitBreaker(rawCall{target_pascal}, {{
  timeout: 2500,
  errorThresholdPercentage: 50,
  resetTimeout: 30000,
}});

breaker.fallback((payload) => ({{
  status: 'queued_for_retry',
  fallback: true,
  service: '{target_name}',
  payload,
}}));

async function call{target_pascal}(payload, token) {{
  return breaker.fire(payload, token);
}}"""
    elif language == "go":
        target_file = f"services/{caller_slug}/clients/{target_slug}_breaker.go"
        before_code = f"""package clients

import (
\t"bytes"
\t"net/http"
)

func Call{target_pascal}(endpoint string, payload []byte) (*http.Response, error) {{
\treturn http.Post(endpoint+"/v1/process", "application/json", bytes.NewReader(payload))
}}"""
        after_code = f"""package clients

import (
\t"bytes"
\t"net/http"
\t"time"

\t"github.com/sony/gobreaker"
)

var {target_slug}Breaker = gobreaker.NewCircuitBreaker(gobreaker.Settings{{
\tName:        "{target_id}",
\tMaxRequests: 3,
\tTimeout:     30 * time.Second,
}})

func Call{target_pascal}(endpoint string, payload []byte) (interface{{}}, error) {{
\tclient := &http.Client{{Timeout: 2 * time.Second}}
\treturn {target_slug}Breaker.Execute(func() (interface{{}}, error) {{
\t\treturn client.Post(endpoint+"/v1/process", "application/json", bytes.NewReader(payload))
\t}})
}}"""
    else:
        target_file = f"services/{caller_slug}/{target_slug}_client.py"
        before_code = f"""import requests

def call_{target_slug}_service(request_id: str, payload: dict, user_token: str) -> dict:
    \"\"\"
    Direct synchronous call without resilience protection.
    Throws uncaught socket exceptions when {target_name} is unavailable.
    \"\"\"
    response = requests.post(
        f"{{{env_var}}}/v1/process",
        json={{"request_id": request_id, **payload}},
        headers={{"Authorization": f"Bearer {{user_token}}"}},
    )
    return response.json()"""
        after_code = f"""from circuitbreaker import circuit
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type
import requests

@circuit(failure_threshold=5, recovery_timeout=30, name="{target_slug}_breaker")
@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=0.5, min=0.5, max=2.0),
    retry=retry_if_exception_type((requests.Timeout, requests.ConnectionError)),
)
def call_{target_slug}_service(request_id: str, payload: dict, user_token: str) -> dict:
    try:
        response = requests.post(
            f"{{{env_var}}}/v1/process",
            json={{"request_id": request_id, **payload}},
            headers={{"Authorization": f"Bearer {{user_token}}"}},
            timeout=(1.0, 2.5),
        )
        response.raise_for_status()
        return response.json()
    except requests.RequestException:
        return {{
            "status": "queued_for_retry",
            "fallback": True,
            "target_service": "{target_name}",
            "request_id": request_id,
        }}"""
    return target_file, patch_title, before_code, after_code


def _build_narrative(
    fault_category: str,
    target_name: str,
    caller_names: List[str],
    language: str,
) -> Tuple[str, str]:
    callers_label = ", ".join(caller_names) if caller_names else "upstream callers"
    if fault_category == "high_latency":
        recommended = (
            f"Enforce strict request timeout guards, async non-blocking I/O, and deadline propagation "
            f"on {callers_label} when invoking {target_name}."
        )
        rationale = (
            f"{callers_label} currently wait on {target_name} without bounded socket deadlines. "
            f"Under high-latency injection, worker threads/goroutines accumulate until ingress queues saturate. "
            f"Adding {language} timeout guards and deadline propagation caps tail latency and triggers graceful degradation."
        )
    elif fault_category == "database_failure":
        recommended = (
            f"Configure bounded connection pooling, pre-ping health checks, and read-replica/cache fallback "
            f"for {target_name} consumers ({callers_label})."
        )
        rationale = (
            f"When {target_name} experiences connection exhaustion or primary unavailability, "
            f"{callers_label} block waiting for pool slots. Adding bounded pool timeouts, liveness checks, "
            f"and read-replica/cache fallback isolates the database outage."
        )
    elif fault_category == "http_api_failure":
        recommended = (
            f"Add a status-code-aware retry policy (502/503/504) with exponential backoff and graceful "
            f"degradation responses on {callers_label} calling {target_name}."
        )
        rationale = (
            f"HTTP 5xx bursts from {target_name} propagate directly to end users when {callers_label} "
            f"fail fast without retrying transient 502/503/504 responses or returning degraded payloads."
        )
    else:
        recommended = (
            f"Introduce circuit-breaker protection, exponential-backoff retries, and a graceful fallback "
            f"handler in {callers_label} around calls to {target_name}."
        )
        rationale = (
            f"{callers_label} invoke {target_name} synchronously without circuit-breaker isolation. "
            f"When {target_name} crashes or stops listening, caller worker pools exhaust waiting on TCP timeouts, "
            f"cascading the outage upstream. A {language} circuit breaker trips fast and routes requests to a safe fallback."
        )
    return recommended, rationale


def generate_code_patch(experiment_id: str) -> RemediationResponse:
    rca = generate_root_cause_analysis(experiment_id)

    services = store_instance.get_services(rca.applicationId)
    service_map: Dict[str, Dict[str, Any]] = {s.get("id"): s for s in services}

    # Pick primary direct caller (level 1 downstream symptom) to patch, or fall back to target service
    direct_callers = [s for s in rca.downstreamSymptoms if s.level == 1]
    all_caller_names = [s.name for s in rca.downstreamSymptoms]
    primary_caller_id = direct_callers[0].id if direct_callers else rca.targetServiceId
    primary_caller_name = direct_callers[0].name if direct_callers else rca.targetServiceName

    caller_svc = service_map.get(primary_caller_id, {})
    runtime = caller_svc.get("runtime") or rca.rootCauseService.runtime or "Python 3.11 / FastAPI"
    language = _detect_language(runtime)
    exp_rec = store_instance.get_experiment_by_id(rca.experimentId)
    custom_cat = None
    if exp_rec and exp_rec.get("customFault"):
        custom_cat = exp_rec["customFault"].get("category") or exp_rec.get("customCategory")

    fault_category = _classify_fault(rca.faultType, rca.rootCauseService.type, custom_category=custom_cat)

    target_file, patch_title, before_code, after_code = _generate_patch_template(
        fault_category=fault_category,
        language=language,
        caller_name=primary_caller_name,
        caller_id=primary_caller_id,
        target_name=rca.targetServiceName,
        target_id=rca.targetServiceId,
        target_port=rca.rootCauseService.port,
    )
    recommended_action, rationale = _build_narrative(
        fault_category=fault_category,
        target_name=rca.targetServiceName,
        caller_names=all_caller_names,
        language=language,
    )

    # Optional Gemini upgrade of the hardened code + narrative insights.
    # Falls back to the deterministic template whenever Gemini is not
    # configured or the model response is unusable.
    ai_result = enrich_patch_with_ai(
        fault_category=fault_category,
        language=language,
        caller_name=primary_caller_name,
        caller_id=primary_caller_id,
        target_name=rca.targetServiceName,
        target_id=rca.targetServiceId,
        target_file=target_file,
        before_code=before_code,
        template_after_code=after_code,
        recommended_action=recommended_action,
        severity=rca.severity,
        affected_callers=all_caller_names,
    )
    after_code = ai_result["afterCode"]
    ai_insights = ai_result["aiInsights"]
    patch_source = ai_result["patchSource"]

    unified_patch = _build_unified_patch(target_file, before_code, after_code)

    priority = "HIGH" if rca.severity.lower() in ("high", "critical") else "MEDIUM"
    confidence = f"{rca.confidence} ({rca.confidenceLevel})"
    target_label = (
        f"{rca.targetServiceName} (Invoked by {primary_caller_name})"
        if primary_caller_id != rca.targetServiceId
        else rca.targetServiceName
    )

    # When Gemini produced insights, prefer its narrative for the action and
    # rationale; otherwise the deterministic narrative stands unchanged.
    if ai_insights and ai_result.get("aiEnhanced"):
        if ai_insights.get("rationale"):
            rationale = ai_insights["rationale"]
        if patch_source == "gemini":
            recommended_action = (
                f"{recommended_action} (AI-hardened patch generated by Gemini.)"
            )
        if patch_source == "gemini":
            patch_title = f"{patch_title} — Gemini"

    stored_review = store_instance.get_remediation_review(rca.experimentId)
    review_details = ReviewRecord(**stored_review) if stored_review else None
    review_status = review_details.status if review_details else "Pending Developer Review"

    return RemediationResponse(
        experimentId=rca.experimentId,
        applicationId=rca.applicationId,
        applicationName=rca.applicationName,
        rootCause=rca.probableRootCause,
        targetService=target_label,
        targetServiceId=rca.targetServiceId,
        faultType=rca.faultType,
        runtime=runtime,
        affectedCallers=all_caller_names,
        recommendedAction=recommended_action,
        priority=priority,
        confidence=confidence,
        rationale=rationale,
        suggestedPatch=SuggestedPatch(
            targetFile=target_file,
            language=language,
            patchTitle=patch_title,
            beforeCode=before_code,
            afterCode=after_code,
            unifiedPatch=unified_patch,
            patchSource=patch_source,
        ),
        reviewStatus=review_status,
        reviewDetails=review_details,
        aiEnhanced=bool(ai_result.get("aiEnhanced")),
        aiInsights=ai_insights,
    )

