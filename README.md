# Yatra: Real-Time Ride Matching System

Yatra is a simple MVP prototype for the case study "Real-Time Ride Matching System". It demonstrates how a ride-sharing platform can match riders with nearby drivers using the exact ADSAL-style algorithms as the project core.

# Deployment 

You can see the deployed project here :
https://yatra-111885796030.asia-south1.run.app

## Core Algorithms Used

- `Graph (Adjacency List)`: represents the city road network as connected nodes.
- `Dijkstra`: computes the shortest path from the rider pickup node to all reachable driver nodes.
- `Prim's MST`: precomputes a reduced backbone of the city graph for topology optimization and presentation.
- `Priority Queue / Min Heap`: ranks candidate drivers by best matching score.

## Extra Data Structures Added

- `Array`: stores the node catalog, edge list, and candidate driver list.
- `Linked List Queue`: stores waiting ride requests in FIFO order.
- `Stack`: stores recent ride actions like accept, reject, and complete.
- `Hash Table`: stores drivers, riders, and rides for fast lookup by id.

## Workflow

1. Rider submits a request from pickup node to destination node.
2. Request enters the linked-list queue.
3. Backend checks all online and available drivers.
4. Dijkstra runs from rider pickup node across the road graph.
5. Candidate drivers are inserted into a min-heap using a score based on distance, priority, and waiting time.
6. Best driver is assigned in real time.
7. Driver accepts or rejects:
   - Accept: ride becomes active.
   - Reject: ride goes back into the queue and the next match is attempted.
8. On completion, the ride is pushed into the history stack and the driver becomes free again.

## Project Structure

- [`backend/server.js`](C:\Projects\Yatra\backend\server.js): Express + Socket.IO API and dispatch workflow.
- [`backend/engine.js`](C:\Projects\Yatra\backend\engine.js): graph, Dijkstra, Prim's MST, and heap-based candidate building.
- [`backend/dataStructures.js`](C:\Projects\Yatra\backend\dataStructures.js): linked list, queue, stack, hash table, and priority queue.
- [`frontend/src/App.tsx`](C:\Projects\Yatra\frontend\src\App.tsx): single-page live demo dashboard.
- [`frontend/src/index.css`](C:\Projects\Yatra\frontend\src\index.css): visual system and reusable UI styles.

## Run Locally

From the project root:

```powershell
npm run dev
```

This starts:

- Backend on `http://localhost:5000`
- Frontend on the Vite local URL shown in terminal

## Google Cloud Run Deployment

This project is now prepared for a single-service Cloud Run deployment.

### What changed for deployment

- `Dockerfile`: builds the React frontend and packages it with the Node backend.
- `backend/server.js`: serves the built frontend from `backend/public` in production.
- `.dockerignore` and `.gcloudignore`: keep large local folders like `node_modules` out of the upload/build context.
- `scripts/deploy-cloud-run.ps1`: one-command deployment script for Windows PowerShell.

### Why Cloud Run should use one instance

This MVP keeps ride state in memory using hash tables, queues, and stacks. Because of that, deploy with:

- `--max-instances=1`

If multiple instances are allowed, each instance will have its own separate in-memory data and the ride state will split.

### Prerequisites

1. Install the Google Cloud SDK.
2. Run:

```powershell
gcloud.cmd auth login
gcloud.cmd config set project YOUR_PROJECT_ID
```

The included deployment script automatically uses a workspace-local `.gcloud` config folder so it does not depend on your roaming profile being writable.

### Deploy using the included script

From the project root:

```powershell
.\scripts\deploy-cloud-run.ps1 -ProjectId YOUR_PROJECT_ID -Region asia-south1 -ServiceName yatra-mvp
```

This deploys the app from source using the included Dockerfile.

### Deploy manually with gcloud

```powershell
gcloud.cmd run deploy yatra-mvp `
  --source . `
  --project YOUR_PROJECT_ID `
  --region asia-south1 `
  --platform managed `
  --allow-unauthenticated `
  --port 8080 `
  --memory 512Mi `
  --cpu 1 `
  --max-instances 1
```

### Health check

After deployment, verify:

- App URL from Cloud Run
- Health endpoint: `/healthz`

Example:

```text
https://YOUR_CLOUD_RUN_URL/healthz
```

### Local production-style container test

```powershell
npm run docker:build
npm run docker:run
```

Then open:

- `http://localhost:8080`

## How To Demo

1. Open the frontend.
2. Create a ride request from the rider console.
3. Watch the queue, event stream, and graph update.
4. Accept or reject from the driver console.
5. Complete the ride from the match summary panel.
6. Use `Reset demo` to start over.

## Design Notes

- The prototype is intentionally simple enough for a lab/project demo.
- Matching accuracy uses the full graph through Dijkstra.
- Prim's MST is still part of the system as a topology optimization layer and dispatch backbone view.
- Real-time updates happen through Socket.IO snapshots and live event messages.
- Production deployment is configured for Google Cloud Run with frontend and backend served from one container.
