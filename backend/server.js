const express = require('express');
const fs = require('fs');
const http = require('http');
const path = require('path');
const cors = require('cors');
const { Server } = require('socket.io');
const { v4: uuidv4 } = require('uuid');

const {
    buildCityGraph,
    buildMatchCandidates
} = require('./engine');
const {
    Queue,
    Stack,
    HashTable
} = require('./dataStructures');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
});

app.use(cors());
app.use(express.json());

const frontendDistPath = path.resolve(__dirname, 'public');
const frontendIndexPath = path.join(frontendDistPath, 'index.html');
const hasFrontendBundle = fs.existsSync(frontendIndexPath);

const city = buildCityGraph();
const drivers = new HashTable(211);
const rides = new HashTable(211);
const riders = new HashTable(211);
const pendingRideIds = new Queue();
const rideHistory = new Stack();
const eventLog = [];

const metrics = {
    totalRequests: 0,
    totalMatched: 0,
    averageMatchMs: 0
};

function logEvent(type, message, meta = {}) {
    const event = {
        id: uuidv4(),
        type,
        message,
        meta,
        timestamp: Date.now()
    };

    eventLog.unshift(event);
    if (eventLog.length > 12) {
        eventLog.pop();
    }

    io.emit('dispatch_event', event);
}

function getDriverList() {
    return drivers.values().sort((left, right) => left.name.localeCompare(right.name));
}

function getRideList() {
    return rides
        .values()
        .sort((left, right) => (right.updatedAt || right.requestedAt) - (left.updatedAt || left.requestedAt));
}

function getQueueRideIds() {
    return pendingRideIds.toArray();
}

function getQueuePreview() {
    return getQueueRideIds()
        .map((rideId) => rides.get(rideId))
        .filter(Boolean)
        .map((ride) => ({
            rideId: ride.id,
            riderName: ride.riderName,
            pickupNodeId: ride.pickupNodeId,
            priority: ride.priority,
            status: ride.status
        }));
}

function emitSnapshot() {
    io.emit('system_snapshot', getSnapshot());
}

function getSnapshot() {
    return {
        city,
        drivers: getDriverList(),
        rides: getRideList(),
        queueSize: pendingRideIds.getSize(),
        queue: getQueuePreview(),
        history: rideHistory.toArray().slice(-8).reverse(),
        events: eventLog,
        metrics,
        dataStructureMap: [
            { name: 'Array', purpose: 'Stores city nodes, edges, and candidate driver lists for quick indexed traversal.' },
            { name: 'Linked List Queue', purpose: 'Holds waiting ride requests in FIFO order when no driver is free.' },
            { name: 'Stack', purpose: 'Keeps recent ride actions like accept, reject, and complete for audit/history.' },
            { name: 'Hash Table', purpose: 'Indexes drivers, riders, and rides by id for O(1) average lookup.' },
            { name: 'Priority Queue / Min Heap', purpose: 'Ranks candidate drivers by distance score for instant best match selection.' },
            { name: 'Graph', purpose: 'Models the road network as an adjacency list for shortest-path processing.' }
        ]
    };
}

function createDriver(name, nodeId) {
    const driver = {
        id: uuidv4(),
        name,
        nodeId,
        online: true,
        available: true,
        activeRideId: null,
        updatedAt: Date.now()
    };

    drivers.set(driver.id, driver);
    return driver;
}

function seedDrivers() {
    if (drivers.values().length) {
        return;
    }

    createDriver('Aarav', 'B');
    createDriver('Diya', 'E');
    createDriver('Kabir', 'G');
    createDriver('Meera', 'I');
}

function availableDrivers() {
    return getDriverList().filter((driver) => driver.online && driver.available);
}

function updateAverageMatchTime(durationMs) {
    const nextCount = metrics.totalMatched + 1;
    metrics.averageMatchMs = Math.round(
        ((metrics.averageMatchMs * metrics.totalMatched) + durationMs) / nextCount
    );
    metrics.totalMatched = nextCount;
}

function tryDispatchNextRide() {
    while (!pendingRideIds.isEmpty()) {
        const rideId = pendingRideIds.peek();
        const ride = rides.get(rideId);

        if (!ride) {
            pendingRideIds.dequeue();
            continue;
        }

        const freeDrivers = availableDrivers();
        if (!freeDrivers.length) {
            return null;
        }

        const startedAt = Date.now();
        const candidates = buildMatchCandidates(
            city.graph,
            city.mstGraph,
            ride.pickupNodeId,
            freeDrivers,
            ride.priority,
            ride.requestedAt,
            ride.rejectedDriverIds || []
        );

        if (!candidates.length) {
            ride.status = 'queued';
            ride.updatedAt = Date.now();
            rides.set(ride.id, ride);
            if (pendingRideIds.getSize() > 1) {
                pendingRideIds.dequeue();
                pendingRideIds.enqueue(ride.id);
            }
            return null;
        }

        const bestMatch = candidates[0];
        const assignedDriver = drivers.get(bestMatch.driverId);

        if (!assignedDriver || !assignedDriver.available || !assignedDriver.online) {
            return null;
        }

        pendingRideIds.dequeue();

        assignedDriver.available = false;
        assignedDriver.activeRideId = ride.id;
        assignedDriver.updatedAt = Date.now();
        drivers.set(assignedDriver.id, assignedDriver);

        ride.status = 'awaiting_driver';
        ride.driverId = assignedDriver.id;
        ride.matchSummary = {
            shortestDistance: bestMatch.distance,
            mstDistance: bestMatch.mstDistance,
            score: bestMatch.score,
            path: bestMatch.path,
            comparedDrivers: candidates.map((candidate) => ({
                driverId: candidate.driverId,
                distance: candidate.distance,
                score: candidate.score
            }))
        };
        ride.updatedAt = Date.now();
        rides.set(ride.id, ride);

        updateAverageMatchTime(Date.now() - startedAt);

        logEvent(
            'match',
            `${ride.riderName} matched with ${assignedDriver.name} using Dijkstra + Min Heap.`,
            { rideId: ride.id, driverId: assignedDriver.id }
        );

        io.emit('ride_request', {
            rideId: ride.id,
            driverId: assignedDriver.id,
            riderName: ride.riderName,
            pickupNodeId: ride.pickupNodeId,
            destinationNodeId: ride.destinationNodeId,
            priority: ride.priority,
            matchSummary: ride.matchSummary
        });

        emitSnapshot();
        return ride;
    }

    return null;
}

function releaseDriver(driverId) {
    const driver = drivers.get(driverId);
    if (!driver) {
        return;
    }

    driver.available = driver.online;
    driver.activeRideId = null;
    driver.updatedAt = Date.now();
    drivers.set(driver.id, driver);
}

function recordHistory(action, ride, driverIdOverride = null) {
    rideHistory.push({
        rideId: ride.id,
        riderName: ride.riderName,
        driverId: driverIdOverride || ride.driverId || null,
        action,
        timestamp: Date.now()
    });
}

seedDrivers();

app.get('/api/bootstrap', (req, res) => {
    res.json(getSnapshot());
});

app.get('/healthz', (req, res) => {
    res.json({
        ok: true,
        service: 'yatra',
        frontendBundle: hasFrontendBundle
    });
});

app.post('/api/request-ride', (req, res) => {
    const {
        riderName = 'Guest Rider',
        pickupNodeId,
        destinationNodeId,
        priority = 'standard'
    } = req.body;

    if (!pickupNodeId || !destinationNodeId) {
        return res.status(400).json({ success: false, message: 'pickupNodeId and destinationNodeId are required.' });
    }

    const riderId = uuidv4();
    const rideId = uuidv4();
    const now = Date.now();

    riders.set(riderId, {
        id: riderId,
        riderName,
        latestRideId: rideId
    });

    const ride = {
        id: rideId,
        riderId,
        riderName,
        pickupNodeId,
        destinationNodeId,
        priority,
        status: 'queued',
        requestedAt: now,
        updatedAt: now,
        rejectedDriverIds: []
    };

    rides.set(rideId, ride);
    pendingRideIds.enqueue(rideId);
    metrics.totalRequests += 1;

    logEvent('request', `${riderName} requested a ride from ${pickupNodeId} to ${destinationNodeId}.`, { rideId });

    const dispatchedRide = tryDispatchNextRide();
    emitSnapshot();

    return res.json({
        success: true,
        ride: dispatchedRide && dispatchedRide.id === rideId ? rides.get(rideId) : rides.get(rideId),
        queueSize: pendingRideIds.getSize()
    });
});

app.post('/api/update-driver', (req, res) => {
    const {
        driverId,
        nodeId,
        online,
        available
    } = req.body;

    const driver = drivers.get(driverId);
    if (!driver) {
        return res.status(404).json({ success: false, message: 'Driver not found.' });
    }

    if (nodeId) {
        driver.nodeId = nodeId;
    }
    if (typeof online === 'boolean') {
        driver.online = online;
    }
    if (typeof available === 'boolean' && !driver.activeRideId) {
        driver.available = available;
    } else if (!driver.activeRideId) {
        driver.available = driver.online;
    }

    driver.updatedAt = Date.now();
    drivers.set(driver.id, driver);

    logEvent('driver_update', `${driver.name} is now at node ${driver.nodeId}.`, { driverId: driver.id });

    tryDispatchNextRide();
    emitSnapshot();

    return res.json({ success: true, driver });
});

app.post('/api/driver-response', (req, res) => {
    const { rideId, driverId, accept } = req.body;
    const ride = rides.get(rideId);
    const driver = drivers.get(driverId);

    if (!ride || !driver) {
        return res.status(404).json({ success: false, message: 'Ride or driver not found.' });
    }

    if (accept) {
        ride.status = 'accepted';
        ride.updatedAt = Date.now();
        rides.set(ride.id, ride);
        recordHistory('accepted', ride);
        logEvent('accept', `${driver.name} accepted ${ride.riderName}'s ride.`, { rideId, driverId });
        io.emit('ride_assigned', { rideId, driverId, status: 'accepted' });
    } else {
        ride.status = 'queued';
        ride.rejectedDriverIds = [...(ride.rejectedDriverIds || []), driverId];
        ride.driverId = null;
        ride.updatedAt = Date.now();
        rides.set(ride.id, ride);
        recordHistory('rejected', ride, driverId);
        releaseDriver(driverId);
        pendingRideIds.enqueue(rideId);
        logEvent('reject', `${driver.name} rejected ${ride.riderName}'s ride. Re-queued request.`, { rideId, driverId });
        io.emit('ride_assigned', { rideId, driverId, status: 'rejected' });
        tryDispatchNextRide();
    }

    emitSnapshot();
    return res.json({ success: true, ride: rides.get(rideId) });
});

app.post('/api/complete-ride', (req, res) => {
    const { rideId } = req.body;
    const ride = rides.get(rideId);

    if (!ride) {
        return res.status(404).json({ success: false, message: 'Ride not found.' });
    }

    ride.status = 'completed';
    ride.updatedAt = Date.now();
    rides.set(ride.id, ride);
    recordHistory('completed', ride);

    if (ride.driverId) {
        releaseDriver(ride.driverId);
    }

    logEvent('complete', `${ride.riderName}'s ride was completed.`, { rideId });
    tryDispatchNextRide();
    emitSnapshot();

    return res.json({ success: true, ride });
});

app.post('/api/reset-demo', (req, res) => {
    for (const [driverId] of drivers.entries()) {
        drivers.delete(driverId);
    }
    for (const [rideId] of rides.entries()) {
        rides.delete(rideId);
    }
    for (const [riderId] of riders.entries()) {
        riders.delete(riderId);
    }

    while (!pendingRideIds.isEmpty()) {
        pendingRideIds.dequeue();
    }
    while (!rideHistory.isEmpty()) {
        rideHistory.pop();
    }
    eventLog.length = 0;
    metrics.totalRequests = 0;
    metrics.totalMatched = 0;
    metrics.averageMatchMs = 0;

    seedDrivers();
    logEvent('reset', 'Demo state reset with fresh drivers.', {});
    emitSnapshot();

    return res.json({ success: true, snapshot: getSnapshot() });
});

if (hasFrontendBundle) {
    app.use(express.static(frontendDistPath));

    app.use((req, res, next) => {
        if (req.path.startsWith('/api') || req.path.startsWith('/socket.io') || req.path === '/healthz') {
            next();
            return;
        }

        res.sendFile(frontendIndexPath);
    });
}

io.on('connection', (socket) => {
    socket.emit('system_snapshot', getSnapshot());
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log(`Yatra backend running at http://localhost:${PORT}`);
});
