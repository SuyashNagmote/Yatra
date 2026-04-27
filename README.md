# Yatra: Real-Time Ride Matching System

Yatra is a simple MVP prototype for the case study "Real-Time Ride Matching System". It demonstrates how a ride-sharing platform can match riders with nearby drivers using the exact ADSAL-style algorithms as the project core.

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
