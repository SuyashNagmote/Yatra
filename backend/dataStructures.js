class ListNode {
    constructor(value) {
        this.value = value;
        this.next = null;
    }
}

class LinkedList {
    constructor() {
        this.head = null;
        this.tail = null;
        this.size = 0;
    }

    append(value) {
        const node = new ListNode(value);
        if (!this.head) {
            this.head = node;
            this.tail = node;
        } else {
            this.tail.next = node;
            this.tail = node;
        }
        this.size += 1;
        return node;
    }

    shift() {
        if (!this.head) {
            return null;
        }

        const value = this.head.value;
        this.head = this.head.next;
        this.size -= 1;

        if (!this.head) {
            this.tail = null;
        }

        return value;
    }

    peek() {
        return this.head ? this.head.value : null;
    }

    toArray() {
        const values = [];
        let current = this.head;

        while (current) {
            values.push(current.value);
            current = current.next;
        }

        return values;
    }
}

class Stack {
    constructor() {
        this.items = [];
    }

    push(value) {
        this.items.push(value);
    }

    pop() {
        return this.items.length ? this.items.pop() : null;
    }

    peek() {
        return this.items.length ? this.items[this.items.length - 1] : null;
    }

    getSize() {
        return this.items.length;
    }

    isEmpty() {
        return this.items.length === 0;
    }

    toArray() {
        return [...this.items];
    }
}

class Queue {
    constructor() {
        this.items = new LinkedList();
    }

    enqueue(value) {
        this.items.append(value);
    }

    dequeue() {
        return this.items.shift();
    }

    peek() {
        return this.items.peek();
    }

    getSize() {
        return this.items.size;
    }

    isEmpty() {
        return this.items.size === 0;
    }

    toArray() {
        return this.items.toArray();
    }
}

class HashTable {
    constructor(size = 101) {
        this.size = size;
        this.buckets = Array.from({ length: size }, () => []);
    }

    hash(key) {
        const keyText = String(key);
        let total = 0;

        for (let index = 0; index < keyText.length; index += 1) {
            total = (total + keyText.charCodeAt(index) * (index + 1)) % this.size;
        }

        return total;
    }

    set(key, value) {
        const bucket = this.buckets[this.hash(key)];
        const matchIndex = bucket.findIndex(([bucketKey]) => bucketKey === key);

        if (matchIndex >= 0) {
            bucket[matchIndex][1] = value;
            return;
        }

        bucket.push([key, value]);
    }

    get(key) {
        const bucket = this.buckets[this.hash(key)];
        const entry = bucket.find(([bucketKey]) => bucketKey === key);
        return entry ? entry[1] : undefined;
    }

    has(key) {
        return this.get(key) !== undefined;
    }

    delete(key) {
        const bucket = this.buckets[this.hash(key)];
        const matchIndex = bucket.findIndex(([bucketKey]) => bucketKey === key);

        if (matchIndex < 0) {
            return false;
        }

        bucket.splice(matchIndex, 1);
        return true;
    }

    entries() {
        return this.buckets.flatMap((bucket) => bucket);
    }

    values() {
        return this.entries().map(([, value]) => value);
    }

    keys() {
        return this.entries().map(([key]) => key);
    }
}

class PriorityQueue {
    constructor(comparator = (left, right) => left - right) {
        this.heap = [];
        this.comparator = comparator;
    }

    enqueue(value) {
        this.heap.push(value);
        this.bubbleUp(this.heap.length - 1);
    }

    dequeue() {
        if (!this.heap.length) {
            return null;
        }

        if (this.heap.length === 1) {
            return this.heap.pop();
        }

        const top = this.heap[0];
        this.heap[0] = this.heap.pop();
        this.bubbleDown(0);
        return top;
    }

    peek() {
        return this.heap.length ? this.heap[0] : null;
    }

    getSize() {
        return this.heap.length;
    }

    isEmpty() {
        return this.heap.length === 0;
    }

    bubbleUp(index) {
        let current = index;

        while (current > 0) {
            const parent = Math.floor((current - 1) / 2);

            if (this.comparator(this.heap[current], this.heap[parent]) >= 0) {
                break;
            }

            [this.heap[current], this.heap[parent]] = [this.heap[parent], this.heap[current]];
            current = parent;
        }
    }

    bubbleDown(index) {
        let current = index;

        while (true) {
            const left = (2 * current) + 1;
            const right = left + 1;
            let smallest = current;

            if (left < this.heap.length && this.comparator(this.heap[left], this.heap[smallest]) < 0) {
                smallest = left;
            }

            if (right < this.heap.length && this.comparator(this.heap[right], this.heap[smallest]) < 0) {
                smallest = right;
            }

            if (smallest === current) {
                break;
            }

            [this.heap[current], this.heap[smallest]] = [this.heap[smallest], this.heap[current]];
            current = smallest;
        }
    }
}

module.exports = {
    LinkedList,
    ListNode,
    Stack,
    Queue,
    HashTable,
    PriorityQueue
};
