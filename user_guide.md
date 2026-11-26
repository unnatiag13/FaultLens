# FaultLens — Beginner-Friendly User Guide

Welcome to **FaultLens**, a Chaos Engineering and Microservice Observability platform. FaultLens helps engineering and operations teams understand how distributed microservices behave during failures, pinpoint root causes automatically, and apply resilience code fixes before outages impact real users.

This guide walks you through every feature of the application step-by-step.

---

## Table of Contents
1. [Getting Started (Sign Up & Login)](#1-getting-started-sign-up--login)
2. [Platform Dashboard](#2-platform-dashboard)
3. [Connecting an Application (Docker Compose Import)](#3-connecting-an-application-docker-compose-import)
4. [Interactive Dependency Graph](#4-interactive-dependency-graph)
5. [Running Fault Injection Experiments](#5-running-fault-injection-experiments)
6. [Live Monitoring & Observability](#6-live-monitoring--observability)
7. [Impact Analysis & Blast Radius Assessment](#7-impact-analysis--blast-radius-assessment)
8. [Automated Root Cause Analysis (RCA)](#8-automated-root-cause-analysis-rca)
9. [AI-Assisted Code Remediation](#9-ai-assisted-code-remediation)
10. [History Audit Trail & Platform Settings](#10-history-audit-trail--platform-settings)
11. [Feature Availability & Simulation Notice](#11-feature-availability--simulation-notice)

---

## 1. Getting Started (Sign Up & Login)

### What It Does
Allows you to create an account or sign in to access the FaultLens workspace.

### Why It's Useful
Ensures that all experiments, resilience audits, and code patch sign-offs are tracked under your identity.

### Where to Click
- **Sign In page**: `http://localhost:5173/login`
- **Sign Up page**: `http://localhost:5173/register`
- Links to switch between Login and Register are located at the bottom of each form.

### Steps to Use It
#### Option A: Creating a New Account
1. Open `http://localhost:5173/register` in your web browser.
2. Enter your **Full Name** (e.g., `Alex Rivera`).
3. Enter your **Email Address** (e.g., `alex.rivera@engineering.org`).
4. Enter a **Password** (must be at least 6 characters; a visual password strength bar will indicate Weak, Fair, Good, or Strong).
5. Re-enter your password in the **Confirm Password** field.
6. Click the orange **Create Account** button.
7. You will see a success message and be automatically directed to the **Dashboard**.

#### Option B: Signing In with an Existing Account
1. Open `http://localhost:5173/login`.
2. Enter your registered email address and password.
3. Click **Sign In**.
4. You will be taken directly to the **Dashboard**.

### Expected Results
- A green notification banner confirms you have signed in.
- The top-right corner of the screen displays your user profile avatar and name.

> **Feature Status Note**: User authentication currently operates as a local session simulator saved in your browser storage. You can register any name or email address instantly to evaluate the application without needing an external corporate single sign-on server.

---

## 2. Platform Dashboard

### What It Does
The Dashboard is the central control room for FaultLens. It gives you an immediate summary of all registered microservices, active failure cascades, system health metrics, and recently executed chaos tests.

### Why It's Useful
Gives site reliability engineers and developers an instant answer to: *"Is my system healthy right now, and what happened during our latest resilience tests?"*

### Where to Click
- Click **Dashboard** in the left-hand navigation sidebar (or open `http://localhost:5173/dashboard`).

### Key Information Displayed on the Dashboard
1. **Dynamic Greeting & System Status**: Displays a greeting based on your local time (Morning/Afternoon/Evening) and confirms that sandbox isolation is active.
2. **Key Metric Summary Cards**:
   - **Applications**: Total number of registered microservice platforms.
   - **Services**: Total microservice containers discovered across clusters.
   - **Topological Edges**: Active communication channels mapped between services.
   - **Resilience Tests**: Total chaos experiments executed to date.
   - **Active Anomalies**: Number of currently degraded services or running chaos tests.
3. **Active Chaos Anomaly Banner**: If an experiment is actively running, a prominent alert banner appears with a direct link to investigate live root causes.
4. **Service Health Breakdown**: Real-time counter of **Healthy** (green), **Degraded** (amber), and **Critical** (red) services.
5. **Recent Resilience Tests Table**: A table listing the most recent chaos experiments, showing the target service, fault type, severity, elapsed time, and direct links to view the test report.

### Quick Actions You Can Take from the Dashboard
- Click the orange **+ Inject Fault** button in the top right to start a new experiment immediately.
- Click **Import Compose** to onboard a new microservice application.
- Click on any experiment row in the **Recent Resilience Tests** table to jump directly to its detailed live execution page.

---

## 3. Connecting an Application (Docker Compose Import)

### What It Does
Imports your multi-service architecture into FaultLens by reading a standard `docker-compose.yml` file. FaultLens automatically identifies each microservice container, extracts exposed network ports, and maps dependency connections (`depends_on`).

### Why It's Useful
You don't need to manually draw your architecture or configure service registries. FaultLens builds your interactive dependency map automatically in seconds.

### Where to Click
- Click **Applications** in the left sidebar, then click the **+ Connect Application** button in the top-right corner (or open `http://localhost:5173/applications/new`).

### Steps to Use It
1. **Enter Application Details**:
   - **Application Name**: Enter a name (e.g., `E-Commerce Storefront` or `Payment Processing Engine`).
   - **Description**: Add a brief summary (e.g., `Core checkout and payment processing services`).
   - **Connection Type**: Keep set to `Docker Compose (Primary MVP)`.
   - **Target Environment**: Choose `Testing / CI Sandbox`, `Development Sandbox`, or `Staging Replica`.
2. **Provide your Docker Compose Configuration**:
   - You can paste your own `docker-compose.yml` text directly into the large text area.
   - *Tip for First-Time Users*: The form comes pre-loaded with an 8-service e-commerce application template (including an API Gateway, Order Service, Payment Service, Inventory Service, and PostgreSQL database). You can use this pre-loaded template immediately without changing anything.
3. **Verify Environment Isolation**:
   - The green banner confirms that mandatory sandbox isolation is active.
4. **Submit Application**:
   - Click the orange **Connect Application** button at the bottom.
5. **Watch the Topology Scanner**:
   - FaultLens will cycle through 5 automated analysis stages:
     1. Connecting to isolated runtime harness.
     2. Validating configuration YAML.
     3. Discovering microservices and container ports.
     4. Building inter-service dependency relationships.
     5. Preparing application topology graph.
6. **Review Results**:
   - A success screen displays cards listing all **Discovered Services** and **Discovered Dependencies**.
   - Click **Review Dependency Graph →** to view your new interactive map.

### Expected Results
- Your application is permanently saved in the platform catalog.
- All services and directional connections appear cleanly arranged on the Dependency Graph.

> **Feature Status Note**: While the "Connection Type" dropdown lists Kubernetes and Application Endpoint options, the currently active and verified parser is **Docker Compose**.

---

## 4. Interactive Dependency Graph

### What It Does
Renders a visual, interactive diagram of your microservice architecture. It visually highlights which services call which, which containers are healthy, and how failure cascades travel downstream to client traffic.

### Why It's Useful
Microservice dependencies are often complex and hidden. When one service fails, this canvas shows you exactly which upstream services will suffer timeouts or crashes.

### Where to Click
- Click **Topology** in the left sidebar (or open `http://localhost:5173/applications/app-ecommerce/graph`).

### How to Navigate the Canvas
- **Move around (Pan)**: Click and drag on any empty space on the canvas.
- **Zoom In / Out**: Use your mouse scroll wheel, or use the **+** and **–** buttons in the bottom-left corner of the canvas.
- **Center Canvas**: Click the **Fit View** icon in the bottom-left corner controls.
- **Rearrange Services**: Click and drag any service box to move it wherever you prefer.
- **Mini-Map**: A small overview box in the bottom-right corner shows where you are located on large maps.

### Understanding Node Colors and Statuses
- **Green Border & Emerald Badge (Healthy)**: The service is operating normally with zero simulated latency or socket errors.
- **Amber Border & Pulsing Delay Flow (Degraded)**: The service is waiting on a slow or broken downstream dependency, suffering cascading socket timeouts.
- **Red Border & Pulsing Rose Ring (Fault Target / Failed)**: This is the service where the fault was injected; its listener has stopped or its connection pool is saturated.

### Using Filters and Search
- **Search Box**: Type a service name (e.g., `payment` or `order`) in the top filter bar. Matching services will be highlighted.
- **Health Filter Buttons**: Click **Healthy**, **Degraded**, or **Failed** to filter nodes on the canvas by their operational condition. Click **All** to clear.
- **Baseline vs. Active Chaos Toggle**: Click the **Active Chaos / Baseline** toggle button in the top right to switch between the clean steady-state topology and the failure blast radius view.

### Inspecting a Microservice (Details Drawer)
1. Click directly on any service node (e.g., `payment-service` or `order-service`).
2. A slide-out panel opens from the right side of the screen displaying:
   - **Service Name & Category** (e.g., `Microservice`, `Gateway`, `Database`).
   - **Internal Container ID, Exposed Port, and Network Protocol**.
   - **Live Response Time, Error Rate, and CPU Usage**.
   - **Calls (Dependencies)**: The downstream services this microservice relies upon.
   - **Called By (Dependents)**: The upstream services that will break if this container fails.
3. Click the orange **Inject Controlled Fault** button at the bottom of the drawer to launch an experiment directly targeted at this service.

---

## 5. Running Fault Injection Experiments

### What It Does
Allows you to deliberately inject controlled failure modes into specific services to evaluate whether your architecture gracefully falls back or catastrophically breaks.

### Why It's Useful
Proactively verifies circuit breakers, timeout limits, and fallback queues before incidents occur in production.

### Where to Click
- Click **Experiments** in the left navigation sidebar, then click **+ New Experiment** (or open `http://localhost:5173/experiments/new`).

### Steps to Configure an Experiment

#### Step 1: Select Scope and Target
1. **Application**: Select the application boundary (e.g., `E-Commerce Platform`).
2. **Target Service**: Select the exact container to target (e.g., `payment-service`, `inventory-service`, `auth-service`, or `postgres-db`).
   - *Duplicate Protection*: If the selected service is already running an active experiment, FaultLens will alert you and prevent overlapping chaos until the previous test completes.

#### Step 2: Choose a Fault Type
Choose one of the 5 available options from the **Fault Type** dropdown:

1. **Service Failure (SIGTERM Process Termination)**:
   - Simulates a sudden process crash or container termination. The service immediately stops responding on its TCP port.
2. **High Latency (1500ms Synthetic TCP Delay)**:
   - Simulates severe network delays or slow socket read responses, causing caller threads to hang.
3. **HTTP/API Failure (503 Service Unavailable Intermittent)**:
   - Simulates upstream API gateway errors and intermittent server failures.
4. **Database Failure (Connection Pool Saturation)**:
   - Simulates pool exhaustion where no new database leases can be acquired.
5. **Custom Fault Injection (Define your own)**:
   - Unlocks a specialized customization section allowing you to define any arbitrary failure mode:
     - **Fault Name**: Give it a clear name between 3 and 60 characters (e.g., `Slow Redis Write Buffer` or `Ingress Socket Drop`).
     - **Fault Category**: Choose from:
       - *Process Termination*: Select termination signal (`SIGTERM` or `SIGKILL`).
       - *Network Latency*: Enter delay in milliseconds (between 50 and 10,000 ms).
       - *Packet Loss*: Enter loss percentage (between 1% and 100%).
       - *HTTP Error*: Select status code (`400`, `404`, `429`, `500`, `502`, `503`, or `504`) and error injection rate (1% to 100%).
       - *Resource Exhaustion*: Select resource type (`CPU` or `Memory`) and intensity level (10% to 100%).
       - *Database Issues*: Select mode (`Connection Pool Saturation`, `Query Timeout`, or `Table Lock Contention`).
     - **Experiment Hypothesis**: Write at least 15 characters explaining your expected resilience outcome (e.g., `Verify that order service uses local cache when inventory service drops requests`).
     - **Sandbox Boundary Checkbox**: Check the mandatory box confirming this fault runs only inside sandbox isolation.

#### Step 3: Set Duration and Severity
1. **Duration**: Choose a duration (e.g., 30s, 60s, 90s, or 120s; custom faults allow any duration up to 600 seconds).
2. **Severity**: Select `Low`, `Medium`, `High`, or `Critical`.
3. Click the orange **Review Experiment** button at the bottom.

#### Step 4: Confirm and Launch
1. A confirmation popup displays all parameters: Application, Target, Fault Type, Category, Parameters, Duration, and Isolation Status.
2. Click the red **Run Experiment** button.

### What Happens During the Live Test (`/experiments/:id`)
1. **Countdown & Elapsed Clock**: A running digital clock counts down the remaining seconds of the experiment window alongside a multi-color progress bar.
2. **Live Graph Traversal**: The embedded dependency graph animates the failure in real time:
   - At **T+0s**, the target service turns red (`FAULT TARGET`).
   - At **T+1s**, Tier 1 caller services degrade to amber (`CASCADING DELAYS`), and connecting edges pulse red.
   - At **T+2s**, Tier 2 caller services degrade to amber, while non-dependent services stay completely green.
3. **Live Signal Timeline**: A streaming chronological event log records timestamps, health probe timeouts, and socket read errors as they cascade across microservices.
4. **Stop Experiment Button**: You can click the red **Stop Experiment** button in the top right at any time to immediately abort the chaos test and restore the target container.
5. **Post-Test Impact Preservation**: When the countdown reaches 0 or you stop the test, the container is recovered, but the visual blast radius **remains preserved** on the canvas so you can review what happened without losing context.
6. **Next Steps Banner**: Buttons appear directing you to **Impact Analysis** and **Root Cause Analysis**.

---

## 6. Live Monitoring & Observability

### What It Does
Provides telemetry graphs, error rate trends, active incident alerts, and streaming container logs.

### Why It's Useful
Allows operators to observe telemetry anomalies, error spikes, and log stack traces in one unified pane during an ongoing incident.

### Where to Click
- Click **Monitoring** in the left sidebar (or open `http://localhost:5173/monitoring`).

### Features on the Monitoring Page
1. **Target Service Dropdown**: Select `All Services (Cluster Aggregated)` or choose a specific microservice container (e.g., `payment-service`) to isolate its metrics.
2. **Time Window Selector**: Click buttons for `5m`, `15m`, `30m`, `1h`, `6h`, or `24h` to adjust the reporting window.
3. **Telemetry Metric Cards**:
   - **Cluster Error Rate**: Current percentage of failed HTTP requests compared against baseline (0.08%).
   - **P99 Response Time**: 99th percentile response latency in milliseconds compared against baseline (65ms).
   - **Aggregate Throughput**: Current request throughput per second (req/s).
   - **Container CPU Peak**: Maximum container CPU utilization percentage.
4. **Interactive Telemetry Trend Charts**:
   - **Error Rate Surge Chart**: Displays an error percentage graph with a red reference threshold line. Hover over any point on the line to see the exact timestamp and percentage.
   - **Response Time Chart**: Displays average response time in milliseconds over the test window.
5. **Active Incident Alerts**:
   - A list of active alerts generated from degraded and failed services. Alerts show the affected service name, severity badge, and error description (e.g., *Order Service Timeout - Warning*).
6. **Streaming Container Log Viewer**:
   - Displays real-time stdout and stderr log lines formatted with log level badges (`INFO`, `WARN`, `ERROR`, `CRITICAL`).
   - Use the **Search Logs** box at the top of the viewer to filter by keywords (e.g., `socket`, `timeout`, or `503`).

> **Feature Status Note**: The telemetry metrics and logs in the current release are dynamically synthesized from service health states and experiment profiles. Connection to external Prometheus and Grafana Loki daemons is part of the future enterprise roadmap.

---

## 7. Impact Analysis & Blast Radius Assessment

### What It Does
Calculates and quantifies the exact damage caused by an injected fault, tracing the step-by-step propagation path from the broken service all the way to customer checkout traffic.

### Why It's Useful
Helps answer: *"How many customer transactions failed because this single backend container broke, and what percentage of our overall cluster was degraded?"*

### Where to Click
- Click **Analysis** in the left sidebar and choose **Impact Analysis** (or click the **Impact Analysis** button on any Experiment Details page).

### Steps to Use It
1. **Select an Experiment**:
   - Use the **Select Experiment** dropdown at the top of the page to choose any past or active experiment.
2. **Review the Summary Banner**:
   - Displays the target service name, injected fault type, severity, and injection timestamp.
3. **Inspect the Visual Propagation Flow**:
   - A 4-step directional diagram illustrates how the fault cascaded:
     - **Step 1 (Origin / Injected Fault)**: The primary failure point (e.g., `Payment Service - 100% Unreachable`).
     - **Step 2 (Direct Consumer)**: Direct callers suffering worker thread saturation (e.g., `Order Service - 18.6% 503 errors`).
     - **Step 3 (Edge Ingress)**: Reverse proxies hitting timeout caps (e.g., `API Gateway - 12.4% 504 Gateway Timeouts`).
     - **Step 4 (Simulated User Traffic)**: The end-user impact (e.g., `348 checkout attempts failed`).
4. **Review Before vs. During SLA Metrics**:
   - A comparative metrics table quantifies the difference between normal baseline operation and the chaos window:
     - **Error Rate**: Baseline `0.08%` vs. Chaos `34.8%` (**+34.72% delta**).
     - **Response Time**: Baseline `42ms` vs. Chaos `1,480ms` (**+1,438ms delta**).
     - **Request Failures**: Baseline `0` vs. Chaos `348 failed requests`.
     - **Throughput**: Baseline `1,420 req/s` vs. Chaos `980 req/s` (**–31% drop**).
5. **Review Affected vs. Healthy Services Table**:
   - Shows every individual microservice in your application, its status tier (`Critical`, `Degraded`, or `Healthy`), and a plain-English explanation of why it was impacted or how it remained isolated.

---

## 8. Automated Root Cause Analysis (RCA)

### What It Does
Uses FaultLens's algorithmic correlation engine to automatically diagnose which microservice was the true origin of a failure. It filters out cascading downstream symptoms and scores its conclusion with an explainable confidence rating.

### Why It's Useful
During a major incident, multiple services turn red and flood logs with errors simultaneously. RCA saves hours of manual debugging by immediately identifying the true root cause.

### Where to Click
- Click **Analysis** in the left sidebar and choose **Root Cause Analysis** (or open `http://localhost:5173/analysis/root-cause`).

### Steps to Use It
1. **Choose an Experiment to Analyze**:
   - Use the **Select Experiment to Analyze** dropdown in the top bar to inspect any completed or active test.
2. **Review the Probable Root Cause Card**:
   - Displays the identified root cause container (e.g., `payment-service` or `postgres-db`).
   - Displays the **Explainable Confidence Score** (e.g., `94% Statistically High`).
3. **Inspect the Confidence Score Breakdown**:
   - Click the orange **Inspect Score Breakdown** button to open the diagnostic drawer.
   - FaultLens explains the exact mathematical weights behind its diagnosis:
     - **Fault Injection Verification (Max 25 pts)**: Confirmed controlled injection records.
     - **Topological Path Coherence (Max 25 pts)**: Verifies that callers belong to documented dependency paths.
     - **Temporal Sequencing Precedence (Max 20 pts)**: Confirms the root cause event (T+00s) occurred before caller degradation (T+01s+).
     - **Failure Mode & Telemetry Signature Alignment (Max 15 pts)**: Corroborates process signals against telemetry data.
     - **Control Group Isolation (Max 15 pts)**: Confirms that non-dependent peer services stayed healthy, proving the issue was not an infrastructure-wide crash.
4. **Read the Executive Summary & Diagnostic Explanation**:
   - Plain-English paragraphs explain:
     - Exactly what initiated the cascade.
     - Why downstream callers were affected.
     - The measured propagation lag (e.g., `2.1 seconds`).
5. **Verify the 6-Point Evidence Checklist**:
   - A checklist of verified evidence items confirms:
     1. Controlled fault injection confirmed.
     2. Topological dependency relationship verified.
     3. Temporal propagation sequence confirmed.
     4. Control group isolation confirmed.
     5. Telemetry and protocol signature match confirmed.
     6. Service health state transition verified.
6. **Review Downstream Symptoms vs. Control Group**:
   - A dedicated table separates the **Downstream Symptoms** (services that broke because of the target) from the **Unaffected Control Group** (services that stayed 100% operational).
7. **Review Actionable Recommendations**:
   - Displays prioritized engineering recommendations (P1 Critical, P2 High) detailing specific patterns to implement (e.g., circuit breaker trip thresholds or non-blocking async calls).
8. **Proceed to Fix the Issue**:
   - Click the orange **Review AI Remediation Patch →** button at the bottom of the page.

---

## 9. AI-Assisted Code Remediation

### What It Does
Generates contextual, production-ready code patches (e.g., Circuit Breaker and Exponential Retry decorators) tailored specifically to the failing microservice language and failure category. It also provides an engineering review and sign-off workflow.

### Why It's Useful
Bridges the gap between identifying a problem and fixing it. Developers can inspect an exact before-and-after code diff that hardens calling services against future dependency outages.

### Where to Click
- Click **Remediation** in the left sidebar (or click the **AI Remediation** button from any RCA page).

### Steps to Use It
1. **Select an Experiment**:
   - Use the **Select Experiment** dropdown at the top to choose which test's remediation patch you want to review.
2. **Review the Diagnostic Overview**:
   - Inspect the **Root Cause Target**, **Language Runtime** (e.g., Python / FastAPI or Node.js), **Priority Level** (`HIGH` / `CRITICAL`), and **Estimated Mean Time to Recovery (MTTR)**.
   - Read the **Recommended Architectural Resilience Action** explaining the pattern being applied.
3. **Inspect the Unified Code Diff Viewer**:
   - FaultLens displays the exact file path to be modified (e.g., `services/order/payment_client.py`).
   - The diff viewer highlights code changes clearly:
     - **Red lines (–)**: The existing unprotected code (e.g., raw blocking HTTP socket calls without timeout protection).
     - **Green lines (+)**: The hardened resilience code (e.g., wrapping requests with `@circuit(failure_threshold=5, recovery_timeout=30)` and `@retry(stop=stop_after_attempt(3))` decorators with graceful fallback responses).
4. **Read the Rationale & Configuration Notes**:
   - Plain-English bullet points explain why specific threshold numbers were chosen and what fallback behavior will occur when downstream containers fail.
5. **Submit a Developer Review (Sign-Off Workflow)**:
   - Click the orange **Review & Sign-Off** button in the top right.
   - In the modal dialog, select your review decision:
     - **Approve**: Authorize the patch for staging deployment.
     - **Modify**: Request code revisions or parameter adjustments.
     - **Reject**: Decline the patch.
   - Enter your **Reviewer Name** (e.g., `Alex Rivera (SRE)`).
   - Enter your **Review Notes** explaining your decision.
   - Click **Submit Decision**.

### Expected Results
- The review decision is permanently saved in the backend.
- The badge on the page updates to display **Approved for Staging Deployment**, **Revision Requested**, or **Rejected**.

> **Feature Status Note**: Automated creation of live GitHub Pull Requests via GitHub Personal Access Tokens is on the roadmap. The review sign-off workflow currently stores approval decisions and notes directly in the platform backend.

---

## 10. History Audit Trail & Platform Settings

### What It Does
Provides an immutable, searchable audit log of every chaos test executed in FaultLens, along with controls for switching active applications.

### Why It's Useful
Maintains full compliance and visibility across teams, allowing engineers to review historical incident outcomes, verify that past regressions were tested, and compare blast radii over time.

### Where to Click
- Click **History** in the left sidebar (or open `http://localhost:5173/history`).

### How to Search and Filter Historical Tests
1. **Search Bar**: Type any text in the search input to filter experiments by name, target service, or keywords.
2. **Application Filter**: Select a specific application or choose `All Applications`.
3. **Fault Type Filter**: Filter by `Service Failure`, `High Latency`, `HTTP/API Failure`, `Database Failure`, or `Custom Fault`.
4. **Severity Filter**: Filter by `Low`, `Medium`, `High`, or `Critical`.
5. **Reset Filters**: Click the **Reset Filters** button to clear all search parameters at once.

### Reviewing a Historical Test
- Click on any experiment row in the audit table to jump directly to its complete playback screen, including its timeline, graph traversal, and diagnostic reports.

### Switching the Active Application
- At the top of the left sidebar (or top bar), click the application name dropdown to switch between registered platforms (e.g., `E-Commerce Platform`, `CRM & Billing`, or any newly imported Compose application). All pages will immediately scope their data to the selected platform.

---

## 11. Feature Availability & Simulation Notice

To ensure complete transparency, the table below summarizes the operational maturity of each feature in FaultLens:

| Feature / Page | Operational Status | Data Source & Mechanism |
| :--- | :---: | :--- |
| **Docker Compose Parsing** | **Fully Functional** | Real backend engine (`compose_parser.py`) parses uploaded YAML, infers service types, detects ports, and connects dependencies. |
| **Dependency Graph Visualization** | **Fully Functional** | Real dynamic topology rendered via `@xyflow/react` with full zoom, pan, node search, and status filtering. |
| **Graph Blast Radius Traversal** | **Fully Functional** | Real Breadth-First Search (BFS) engine traverses dependency edges in strict caller direction; preserves blast radius upon recovery. |
| **Experiment Creation & Lifecycle** | **Fully Functional** | Backend REST endpoints create and persist experiment records; live countdown clocks synchronize with backend state. |
| **Custom Fault Injection** | **Fully Functional** | Fully validated custom parameter engine with range checks, category mapping, and duplicate active test protection. |
| **Automated Root Cause Analysis (RCA)** | **Fully Functional** | Dynamic algorithmic engine calculates origin service, mathematical confidence scores (5 weights), and separates symptoms from control group. |
| **Blast Radius Impact Analysis** | **Fully Functional** | Dynamic engine calculates before vs. during SLA metric deltas and directional propagation chains. |
| **AI Resilience Remediation** | **Fully Functional** | Generates contextual code diff patches tailored to service runtime and failure modes; stores review sign-offs in backend storage. |
| **Physical Docker Container Stopping** | **Hybrid** | Automatically runs physical `docker compose stop/start` on the 3 demo containers in `faultlens-demo-compose.yml`. Operates in simulated chaos mode for custom uploaded topologies. |
| **User Sign-In & Registration** | **Local Session Simulation** | Validates user input and manages login state in browser `localStorage`. No external identity server required. |
| **Monitoring Metrics & Live Logs** | **Dynamic Telemetry Simulation** | Metrics and logs are dynamically derived from service health states rather than an external live Prometheus/Loki cluster daemon. |
| **Automated GitHub Pull Request Creation** | **Planned Roadmap** | Review decisions and sign-offs are saved to backend storage; direct Git branch creation and PR opening is planned for a future release. |

---

## Need Assistance?
If you encounter unexpected behavior or wish to explore custom fault configurations, review the sample topologies available in `faultlens-demo-compose.yml` or visit the **History** page to review standard baseline experiments.
