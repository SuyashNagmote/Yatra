import { startTransition, useEffect, useState, type ComponentType } from 'react';
import { io } from 'socket.io-client';
import {
  CarFront,
  Clock3,
  GitBranch,
  MapPinned,
  Radar,
  Route,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  TimerReset,
  TrafficCone
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL
  ?? (import.meta.env.DEV ? 'http://localhost:5000' : window.location.origin);

const socket = io(API_BASE, {
  autoConnect: true,
  transports: ['websocket', 'polling']
});

type NodeData = {
  id: string;
  label: string;
  x: number;
  y: number;
};

type EdgeData = {
  from: string;
  to: string;
  weight: number;
};

type Driver = {
  id: string;
  name: string;
  nodeId: string;
  online: boolean;
  available: boolean;
  activeRideId: string | null;
};

type Ride = {
  id: string;
  riderName: string;
  pickupNodeId: string;
  destinationNodeId: string;
  priority: string;
  status: string;
  driverId?: string | null;
  matchSummary?: {
    shortestDistance: number;
    mstDistance: number;
    score: number;
    path: string[];
    comparedDrivers: Array<{
      driverId: string;
      distance: number;
      score: number;
    }>;
  };
};

type DispatchEvent = {
  id: string;
  type: string;
  message: string;
  timestamp: number;
};

type Snapshot = {
  city: {
    nodes: NodeData[];
    edges: EdgeData[];
    mstEdges: EdgeData[];
  };
  drivers: Driver[];
  rides: Ride[];
  queueSize: number;
  queue: Array<{
    rideId: string;
    riderName: string;
    pickupNodeId: string;
    priority: string;
    status: string;
  }>;
  history: Array<{
    rideId: string;
    riderName: string;
    driverId: string | null;
    action: string;
    timestamp: number;
  }>;
  events: DispatchEvent[];
  metrics: {
    totalRequests: number;
    totalMatched: number;
    averageMatchMs: number;
  };
  dataStructureMap: Array<{
    name: string;
    purpose: string;
  }>;
};

const priorityOptions = [
  { value: 'standard', label: 'Standard', accent: 'text-emerald-300', note: 'Balanced distance-first match' },
  { value: 'premium', label: 'Premium', accent: 'text-sky-300', note: 'Slight priority boost' },
  { value: 'urgent', label: 'Urgent', accent: 'text-amber-300', note: 'Aggressive response weighting' },
  { value: 'shared', label: 'Shared', accent: 'text-fuchsia-300', note: 'Lower priority score' }
];

function App() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [riderName, setRiderName] = useState('Priya');
  const [pickupNodeId, setPickupNodeId] = useState('A');
  const [destinationNodeId, setDestinationNodeId] = useState('J');
  const [priority, setPriority] = useState('standard');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('Prototype ready. Request a ride to start the live flow.');

  useEffect(() => {
    fetchSnapshot();

    const handleSnapshot = (incoming: Snapshot) => {
      startTransition(() => {
        setSnapshot(incoming);
      });
    };

    const handleEvent = (event: DispatchEvent) => {
      setMessage(event.message);
    };

    socket.on('system_snapshot', handleSnapshot);
    socket.on('dispatch_event', handleEvent);

    return () => {
      socket.off('system_snapshot', handleSnapshot);
      socket.off('dispatch_event', handleEvent);
    };
  }, []);

  const activeRide = snapshot?.rides.find((ride) => ride.status === 'awaiting_driver' || ride.status === 'accepted') ?? null;
  const selectedPriority = priorityOptions.find((option) => option.value === priority) ?? priorityOptions[0];

  async function fetchSnapshot() {
    const response = await fetch(`${API_BASE}/api/bootstrap`);
    const data = await response.json();
    setSnapshot(data);
  }

  async function requestRide() {
    setSubmitting(true);

    try {
      const response = await fetch(`${API_BASE}/api/request-ride`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          riderName,
          pickupNodeId,
          destinationNodeId,
          priority
        })
      });

      const data = await response.json();
      if (!data.success) {
        setMessage(data.message ?? 'Ride request failed.');
      } else {
        setMessage(`${riderName}'s request entered the dispatch queue.`);
      }
    } catch {
      setMessage('Backend connection failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function updateDriver(driverId: string, patch: Partial<Pick<Driver, 'nodeId' | 'online' | 'available'>>) {
    await fetch(`${API_BASE}/api/update-driver`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ driverId, ...patch })
    });
  }

  async function respondToRide(rideId: string, driverId: string, accept: boolean) {
    await fetch(`${API_BASE}/api/driver-response`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rideId, driverId, accept })
    });
  }

  async function completeRide(rideId: string) {
    await fetch(`${API_BASE}/api/complete-ride`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rideId })
    });
  }

  async function resetDemo() {
    await fetch(`${API_BASE}/api/reset-demo`, {
      method: 'POST'
    });
    setMessage('Demo reset. Fresh drivers are available again.');
  }

  if (!snapshot) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 px-6 text-white">
        <div className="panel max-w-md text-center">
          <Radar className="mx-auto mb-4 h-10 w-10 animate-pulse text-emerald-300" />
          <h1 className="text-2xl font-semibold">Starting Yatra dispatch engine</h1>
          <p className="mt-2 text-sm text-slate-300">Fetching graph, drivers, queue, and live socket state.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(16,185,129,0.18),_transparent_30%),radial-gradient(circle_at_top_right,_rgba(14,165,233,0.18),_transparent_28%),linear-gradient(180deg,_#020617_0%,_#020817_52%,_#07111f_100%)] text-slate-50">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <header className="panel overflow-hidden">
          <div className="absolute inset-y-0 right-0 w-72 bg-[radial-gradient(circle,_rgba(56,189,248,0.14),_transparent_62%)]" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="pill mb-4 inline-flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-300" />
                Real-Time Ride Matching System MVP
              </div>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Yatra uses Graph + Dijkstra + Prim&apos;s MST + Min Heap for fast dispatch.
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">
                This prototype keeps the flow simple for your case study while still showing the real data structures:
                arrays for city data, linked-list queue for wait requests, stack for history, hash tables for lookup,
                and a priority queue for nearest-driver ranking.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <MetricCard icon={TimerReset} label="Avg Match Time" value={`${snapshot.metrics.averageMatchMs} ms`} />
              <MetricCard icon={Clock3} label="Queue Size" value={String(snapshot.queueSize)} />
              <MetricCard
                icon={CarFront}
                label="Available Drivers"
                value={String(snapshot.drivers.filter((driver) => driver.available && driver.online).length)}
              />
            </div>
          </div>
        </header>

        <section className="grid gap-6 xl:grid-cols-[1.05fr_1.4fr_1.1fr]">
          <div className="flex flex-col gap-6">
            <div className="panel">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-semibold">Rider Console</h2>
                  <p className="mt-1 text-sm text-slate-300">Submit a ride and let the engine dispatch the nearest free driver.</p>
                </div>
                <MapPinned className="h-8 w-8 text-emerald-300" />
              </div>

              <div className="mt-5 grid gap-4">
                <label className="field">
                  <span>Rider name</span>
                  <input value={riderName} onChange={(event) => setRiderName(event.target.value)} className="input" />
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="field">
                    <span>Pickup node</span>
                    <select value={pickupNodeId} onChange={(event) => setPickupNodeId(event.target.value)} className="input">
                      {snapshot.city.nodes.map((node) => (
                        <option key={node.id} value={node.id}>{node.id} - {node.label}</option>
                      ))}
                    </select>
                  </label>

                  <label className="field">
                    <span>Destination node</span>
                    <select value={destinationNodeId} onChange={(event) => setDestinationNodeId(event.target.value)} className="input">
                      {snapshot.city.nodes.map((node) => (
                        <option key={node.id} value={node.id}>{node.id} - {node.label}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="field">
                  <span>Priority rule</span>
                  <select value={priority} onChange={(event) => setPriority(event.target.value)} className="input">
                    {priorityOptions.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </label>

                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-200">Current weighting</span>
                    <span className={`text-sm font-semibold ${selectedPriority.accent}`}>{selectedPriority.label}</span>
                  </div>
                  <p className="mt-2 text-sm text-slate-300">{selectedPriority.note}</p>
                </div>

                <button onClick={requestRide} disabled={submitting} className="cta">
                  <Send className="h-4 w-4" />
                  {submitting ? 'Dispatching request...' : 'Request ride'}
                </button>
              </div>
            </div>

            <div className="panel">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-6 w-6 text-sky-300" />
                <div>
                  <h3 className="text-lg font-semibold">Prototype Workflow</h3>
                  <p className="text-sm text-slate-300">Simple, presentable flow for your lab demo.</p>
                </div>
              </div>

              <ol className="mt-4 grid gap-3 text-sm text-slate-200">
                <li className="step">Ride request is added to the linked-list queue.</li>
                <li className="step">Graph edges are searched using Dijkstra from the pickup node.</li>
                <li className="step">Available drivers are ranked in a min-heap priority queue.</li>
                <li className="step">Best match is pushed to the driver in real time.</li>
                <li className="step">Accept or reject updates history stack and queue immediately.</li>
              </ol>
            </div>
          </div>

          <div className="flex flex-col gap-6">
            <div className="panel">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold">Live City Graph</h2>
                  <p className="mt-1 text-sm text-slate-300">Solid lines show the full road graph. Dashed amber lines show Prim&apos;s MST backbone.</p>
                </div>
                <div className="pill">
                  <GitBranch className="h-4 w-4 text-amber-300" />
                  10 nodes
                </div>
              </div>

              <div className="mt-5 overflow-hidden rounded-[28px] border border-white/10 bg-slate-950/70 p-3">
                <GraphBoard
                  nodes={snapshot.city.nodes}
                  edges={snapshot.city.edges}
                  mstEdges={snapshot.city.mstEdges}
                  drivers={snapshot.drivers}
                  pickupNodeId={pickupNodeId}
                  destinationNodeId={destinationNodeId}
                  activeRide={activeRide}
                />
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <LegendItem color="bg-emerald-400" label="Pickup node" />
                <LegendItem color="bg-sky-400" label="Destination" />
                <LegendItem color="bg-amber-300" label="MST backbone" />
              </div>
            </div>

            <div className="panel">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-semibold">Live Match Summary</h2>
                  <p className="mt-1 text-sm text-slate-300">Best current ride state for explanation during presentation.</p>
                </div>
                <Route className="h-7 w-7 text-emerald-300" />
              </div>

              {activeRide ? (
                <div className="mt-5 grid gap-4">
                  <SummaryRow label="Rider" value={activeRide.riderName} />
                  <SummaryRow label="Status" value={formatStatus(activeRide.status)} />
                  <SummaryRow label="Path" value={activeRide.matchSummary?.path.join(' -> ') || 'Not computed'} />
                  <SummaryRow label="Shortest distance" value={`${activeRide.matchSummary?.shortestDistance ?? '-'} units`} />
                  <SummaryRow label="MST distance" value={`${activeRide.matchSummary?.mstDistance ?? '-'} units`} />
                  <SummaryRow label="Heap score" value={String(activeRide.matchSummary?.score ?? '-')} />

                  {activeRide.status === 'accepted' && (
                    <button className="cta-secondary" onClick={() => completeRide(activeRide.id)}>
                      Complete accepted ride
                    </button>
                  )}
                </div>
              ) : (
                <div className="mt-5 rounded-2xl border border-dashed border-white/15 bg-white/[0.03] p-6 text-sm text-slate-300">
                  No active ride yet. Submit a request from the rider console to watch the algorithm work.
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-6">
            <div className="panel">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-semibold">Driver Console</h2>
                  <p className="mt-1 text-sm text-slate-300">Move drivers, toggle availability, and accept or reject assignments.</p>
                </div>
                <TrafficCone className="h-8 w-8 text-sky-300" />
              </div>

              <div className="mt-5 grid gap-4">
                {snapshot.drivers.map((driver) => {
                  const assignedRide = snapshot.rides.find((ride) => ride.driverId === driver.id && ride.status === 'awaiting_driver');
                  const acceptedRide = snapshot.rides.find((ride) => ride.driverId === driver.id && ride.status === 'accepted');

                  return (
                    <div key={driver.id} className="rounded-3xl border border-white/10 bg-white/[0.04] p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <h3 className="font-semibold">{driver.name}</h3>
                          <p className="text-sm text-slate-300">Node {driver.nodeId}</p>
                        </div>
                        <span className={`pill ${driver.available && driver.online ? 'text-emerald-200' : 'text-rose-200'}`}>
                          {driver.online ? (driver.available ? 'Available' : 'Busy') : 'Offline'}
                        </span>
                      </div>

                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <label className="field">
                          <span>Move to node</span>
                          <select
                            value={driver.nodeId}
                            onChange={(event) => updateDriver(driver.id, { nodeId: event.target.value })}
                            className="input"
                          >
                            {snapshot.city.nodes.map((node) => (
                              <option key={node.id} value={node.id}>{node.id}</option>
                            ))}
                          </select>
                        </label>

                        <div className="grid grid-cols-2 gap-2 self-end">
                          <button className="soft-button" onClick={() => updateDriver(driver.id, { online: !driver.online })}>
                            {driver.online ? 'Go offline' : 'Go online'}
                          </button>
                          <button
                            className="soft-button"
                            disabled={Boolean(driver.activeRideId)}
                            onClick={() => updateDriver(driver.id, { available: !driver.available })}
                          >
                            {driver.available ? 'Busy' : 'Free'}
                          </button>
                        </div>
                      </div>

                      {assignedRide && (
                        <div className="mt-4 rounded-2xl border border-sky-400/30 bg-sky-400/10 p-4">
                          <p className="text-sm font-semibold text-sky-200">{assignedRide.riderName} is waiting</p>
                          <p className="mt-1 text-sm text-slate-300">
                            {assignedRide.pickupNodeId}
                            {' -> '}
                            {assignedRide.destinationNodeId}
                            {' | '}
                            {assignedRide.priority}
                          </p>
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <button className="soft-button" onClick={() => respondToRide(assignedRide.id, driver.id, false)}>Reject</button>
                            <button className="cta" onClick={() => respondToRide(assignedRide.id, driver.id, true)}>Accept</button>
                          </div>
                        </div>
                      )}

                      {acceptedRide && (
                        <div className="mt-4 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-sm text-emerald-100">
                          Ride accepted for {acceptedRide.riderName}. Complete it from the summary panel when ready.
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="panel">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-semibold">Live System Note</h2>
                  <p className="mt-1 text-sm text-slate-300">Useful speaking line for your presentation.</p>
                </div>
                <Radar className="h-7 w-7 text-amber-300" />
              </div>
              <p className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-sm leading-6 text-slate-200">
                {message}
              </p>
              <button onClick={resetDemo} className="cta-secondary mt-4">
                <RotateCcw className="h-4 w-4" />
                Reset demo
              </button>
            </div>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.2fr_0.95fr_1.05fr]">
          <div className="panel">
            <h2 className="text-xl font-semibold">Event Stream</h2>
            <div className="mt-5 grid gap-3">
              {snapshot.events.map((event) => (
                <div key={event.id} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="pill capitalize">{event.type}</span>
                    <span className="text-xs text-slate-400">{formatTime(event.timestamp)}</span>
                  </div>
                  <p className="mt-2 text-sm text-slate-200">{event.message}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <h2 className="text-xl font-semibold">Queue + Stack</h2>
            <div className="mt-5 grid gap-4">
              <div>
                <p className="text-sm font-medium text-slate-200">Waiting queue</p>
                <div className="mt-3 grid gap-2">
                  {snapshot.queue.length ? snapshot.queue.map((entry) => (
                    <div key={entry.rideId} className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-200">
                      {entry.riderName} at {entry.pickupNodeId} | {entry.priority}
                    </div>
                  )) : (
                    <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] px-4 py-3 text-sm text-slate-400">
                      Queue is empty.
                    </div>
                  )}
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-slate-200">Recent history stack</p>
                <div className="mt-3 grid gap-2">
                  {snapshot.history.length ? snapshot.history.map((entry) => (
                    <div key={`${entry.rideId}-${entry.timestamp}`} className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-200">
                      {entry.riderName} | {entry.action} | {formatTime(entry.timestamp)}
                    </div>
                  )) : (
                    <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] px-4 py-3 text-sm text-slate-400">
                      Stack is empty.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="panel">
            <h2 className="text-xl font-semibold">Data Structure Mapping</h2>
            <div className="mt-5 grid gap-3">
              {snapshot.dataStructureMap.map((item) => (
                <div key={item.name} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <p className="font-semibold text-slate-100">{item.name}</p>
                  <p className="mt-2 text-sm leading-6 text-slate-300">{item.purpose}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-3xl border border-white/10 bg-white/[0.04] px-5 py-4 backdrop-blur">
      <Icon className="h-5 w-5 text-emerald-300" />
      <p className="mt-3 text-xs uppercase tracking-[0.22em] text-slate-400">{label}</p>
      <p className="mt-1 text-xl font-semibold text-white">{value}</p>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
      <span className="text-sm text-slate-300">{label}</span>
      <span className="text-right text-sm font-semibold text-slate-100">{value}</span>
    </div>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-slate-300">
      <span className={`h-3 w-3 rounded-full ${color}`} />
      {label}
    </div>
  );
}

function GraphBoard({
  nodes,
  edges,
  mstEdges,
  drivers,
  pickupNodeId,
  destinationNodeId,
  activeRide
}: {
  nodes: NodeData[];
  edges: EdgeData[];
  mstEdges: EdgeData[];
  drivers: Driver[];
  pickupNodeId: string;
  destinationNodeId: string;
  activeRide: Ride | null;
}) {
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const routePoints = (activeRide?.matchSummary?.path ?? [])
    .map((nodeId) => nodeMap.get(nodeId))
    .filter(Boolean) as NodeData[];

  return (
    <svg viewBox="0 0 100 100" className="aspect-[1.08] w-full rounded-[24px] bg-[linear-gradient(180deg,_rgba(15,23,42,0.98),_rgba(8,15,28,0.96))]">
      <defs>
        <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(148,163,184,0.08)" strokeWidth="0.25" />
        </pattern>
      </defs>

      <rect width="100" height="100" fill="url(#grid)" />

      {edges.map((edge) => {
        const from = nodeMap.get(edge.from)!;
        const to = nodeMap.get(edge.to)!;
        return (
          <g key={`${edge.from}-${edge.to}`}>
            <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="rgba(148,163,184,0.36)" strokeWidth="1.1" />
            <text x={(from.x + to.x) / 2} y={(from.y + to.y) / 2 - 1.4} fill="rgba(226,232,240,0.7)" fontSize="2.5" textAnchor="middle">
              {edge.weight}
            </text>
          </g>
        );
      })}

      {mstEdges.map((edge) => {
        const from = nodeMap.get(edge.from)!;
        const to = nodeMap.get(edge.to)!;
        return (
          <line
            key={`mst-${edge.from}-${edge.to}`}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke="rgba(251,191,36,0.9)"
            strokeWidth="1.25"
            strokeDasharray="2.2 2.2"
          />
        );
      })}

      {routePoints.length > 1 && (
        <polyline
          points={routePoints.map((node) => `${node.x},${node.y}`).join(' ')}
          fill="none"
          stroke="rgba(52,211,153,0.96)"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {nodes.map((node) => {
        const isPickup = node.id === pickupNodeId;
        const isDestination = node.id === destinationNodeId;

        return (
          <g key={node.id}>
            <circle
              cx={node.x}
              cy={node.y}
              r={isPickup || isDestination ? 3.2 : 2.55}
              fill={isPickup ? '#34d399' : isDestination ? '#38bdf8' : '#e2e8f0'}
              stroke="rgba(15,23,42,0.95)"
              strokeWidth="0.9"
            />
            <text x={node.x} y={node.y - 5} fill="#f8fafc" fontSize="3" textAnchor="middle">{node.id}</text>
            <text x={node.x} y={node.y + 6.7} fill="rgba(226,232,240,0.8)" fontSize="2.6" textAnchor="middle">{node.label}</text>
          </g>
        );
      })}

      {drivers.map((driver, index) => {
        const node = nodeMap.get(driver.nodeId);
        if (!node) {
          return null;
        }

        const offsetX = (index % 2 === 0 ? -4 : 4);
        const offsetY = Math.floor(index / 2) % 2 === 0 ? 4 : -4;
        const tone = driver.available && driver.online ? '#22c55e' : driver.online ? '#fb7185' : '#64748b';

        return (
          <g key={driver.id}>
            <circle cx={node.x + offsetX} cy={node.y + offsetY} r="2.2" fill={tone} stroke="rgba(2,6,23,0.9)" strokeWidth="0.8" />
            <text x={node.x + offsetX} y={node.y + offsetY + 0.9} fill="#020617" fontSize="2.2" textAnchor="middle">D</text>
          </g>
        );
      })}
    </svg>
  );
}

function formatStatus(status: string) {
  return status.replace('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatTime(timestamp: number) {
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).format(new Date(timestamp));
}

export default App;
