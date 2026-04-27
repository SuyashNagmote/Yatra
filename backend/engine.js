const { PriorityQueue } = require('./dataStructures');

class Graph {
    constructor() {
        this.adjacency = new Map();
    }

    addNode(nodeId) {
        if (!this.adjacency.has(nodeId)) {
            this.adjacency.set(nodeId, []);
        }
    }

    addEdge(from, to, weight) {
        this.addNode(from);
        this.addNode(to);
        this.adjacency.get(from).push({ node: to, weight });
        this.adjacency.get(to).push({ node: from, weight });
    }

    neighbors(nodeId) {
        return this.adjacency.get(nodeId) || [];
    }

    getNodes() {
        return [...this.adjacency.keys()];
    }

    getEdges() {
        const seen = new Set();
        const edges = [];

        for (const [from, neighbors] of this.adjacency.entries()) {
            for (const { node: to, weight } of neighbors) {
                const key = [from, to].sort().join(':');
                if (!seen.has(key)) {
                    seen.add(key);
                    edges.push({ from, to, weight });
                }
            }
        }

        return edges;
    }
}

const cityNodes = [
    { id: 'A', label: 'Railway', x: 14, y: 18, lat: 12.9716, lng: 77.5946 },
    { id: 'B', label: 'College', x: 34, y: 14, lat: 12.9788, lng: 77.6041 },
    { id: 'C', label: 'Market', x: 56, y: 18, lat: 12.9732, lng: 77.6149 },
    { id: 'D', label: 'Mall', x: 77, y: 22, lat: 12.9719, lng: 77.6290 },
    { id: 'E', label: 'Metro', x: 20, y: 46, lat: 12.9608, lng: 77.5975 },
    { id: 'F', label: 'Tech Park', x: 44, y: 44, lat: 12.9609, lng: 77.6108 },
    { id: 'G', label: 'Hospital', x: 68, y: 47, lat: 12.9598, lng: 77.6234 },
    { id: 'H', label: 'Airport Bus', x: 30, y: 74, lat: 12.9487, lng: 77.6031 },
    { id: 'I', label: 'Stadium', x: 54, y: 76, lat: 12.9474, lng: 77.6159 },
    { id: 'J', label: 'Lake', x: 78, y: 73, lat: 12.9481, lng: 77.6298 }
];

const cityEdges = [
    ['A', 'B', 4],
    ['A', 'E', 6],
    ['B', 'C', 5],
    ['B', 'F', 4],
    ['C', 'D', 5],
    ['C', 'G', 6],
    ['D', 'G', 4],
    ['E', 'F', 3],
    ['E', 'H', 5],
    ['F', 'G', 3],
    ['F', 'I', 4],
    ['G', 'J', 5],
    ['H', 'I', 3],
    ['I', 'J', 3],
    ['B', 'E', 4],
    ['C', 'F', 4],
    ['G', 'I', 5]
];

function buildCityGraph() {
    const graph = new Graph();

    for (const [from, to, weight] of cityEdges) {
        graph.addEdge(from, to, weight);
    }

    const mstGraph = primMST(graph, cityNodes[0].id);

    return {
        graph,
        mstGraph,
        nodes: cityNodes,
        edges: graph.getEdges(),
        mstEdges: mstGraph.getEdges()
    };
}

function primMST(graph, startNode) {
    const mst = new Graph();
    const visited = new Set([startNode]);
    const heap = new PriorityQueue((left, right) => left.weight - right.weight);

    mst.addNode(startNode);

    for (const edge of graph.neighbors(startNode)) {
        heap.enqueue({ from: startNode, to: edge.node, weight: edge.weight });
    }

    while (!heap.isEmpty() && visited.size < graph.getNodes().length) {
        const currentEdge = heap.dequeue();

        if (visited.has(currentEdge.to)) {
            continue;
        }

        visited.add(currentEdge.to);
        mst.addEdge(currentEdge.from, currentEdge.to, currentEdge.weight);

        for (const neighbor of graph.neighbors(currentEdge.to)) {
            if (!visited.has(neighbor.node)) {
                heap.enqueue({
                    from: currentEdge.to,
                    to: neighbor.node,
                    weight: neighbor.weight
                });
            }
        }
    }

    return mst;
}

function dijkstra(graph, startNode) {
    const distances = new Map();
    const previous = new Map();
    const heap = new PriorityQueue((left, right) => left.distance - right.distance);

    for (const node of graph.getNodes()) {
        distances.set(node, Number.POSITIVE_INFINITY);
    }

    distances.set(startNode, 0);
    heap.enqueue({ node: startNode, distance: 0 });

    while (!heap.isEmpty()) {
        const current = heap.dequeue();

        if (current.distance > distances.get(current.node)) {
            continue;
        }

        for (const neighbor of graph.neighbors(current.node)) {
            const nextDistance = current.distance + neighbor.weight;

            if (nextDistance < distances.get(neighbor.node)) {
                distances.set(neighbor.node, nextDistance);
                previous.set(neighbor.node, current.node);
                heap.enqueue({ node: neighbor.node, distance: nextDistance });
            }
        }
    }

    return { distances, previous };
}

function reconstructPath(previous, startNode, endNode) {
    if (startNode === endNode) {
        return [startNode];
    }

    const path = [];
    let current = endNode;

    while (current) {
        path.unshift(current);
        current = previous.get(current);
    }

    return path[0] === startNode ? path : [];
}

function getNearestNodeByCoordinates(lat, lng) {
    let nearestNode = cityNodes[0];
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const node of cityNodes) {
        const distance = Math.hypot(node.lat - lat, node.lng - lng);
        if (distance < bestDistance) {
            nearestNode = node;
            bestDistance = distance;
        }
    }

    return nearestNode.id;
}

function computePriorityMultiplier(priority) {
    switch (priority) {
        case 'urgent':
            return 0.8;
        case 'premium':
            return 0.9;
        case 'shared':
            return 1.15;
        default:
            return 1;
    }
}

function scoreDriver(distance, waitSeconds, priority) {
    const priorityMultiplier = computePriorityMultiplier(priority);
    const waitBoost = Math.min(waitSeconds, 20) * 0.1;
    return Number((distance * priorityMultiplier) - waitBoost).toFixed(2);
}

function buildMatchCandidates(graph, mstGraph, riderNode, availableDrivers, priority, requestedAt, excludedDriverIds = []) {
    const { distances, previous } = dijkstra(graph, riderNode);
    const { distances: mstDistances } = dijkstra(mstGraph, riderNode);
    const candidateHeap = new PriorityQueue((left, right) => left.score - right.score);
    const excluded = new Set(excludedDriverIds);
    const now = Date.now();

    for (const driver of availableDrivers) {
        if (excluded.has(driver.id)) {
            continue;
        }

        const distance = distances.get(driver.nodeId);
        if (distance === undefined || !Number.isFinite(distance)) {
            continue;
        }

        const waitSeconds = Math.floor((now - requestedAt) / 1000);
        const score = Number(scoreDriver(distance, waitSeconds, priority));

        candidateHeap.enqueue({
            driverId: driver.id,
            distance,
            mstDistance: mstDistances.get(driver.nodeId),
            score,
            path: reconstructPath(previous, riderNode, driver.nodeId)
        });
    }

    const candidates = [];
    while (!candidateHeap.isEmpty()) {
        candidates.push(candidateHeap.dequeue());
    }

    return candidates;
}

module.exports = {
    buildCityGraph,
    buildMatchCandidates,
    cityNodes,
    cityEdges,
    dijkstra,
    getNearestNodeByCoordinates,
    primMST,
    reconstructPath
};
