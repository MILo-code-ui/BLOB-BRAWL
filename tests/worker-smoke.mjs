import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../server/worker.js", import.meta.url), "utf8");
const moduleUrl = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
const { LobbyRoom } = await import(moduleUrl);

const room = new LobbyRoom({}, {});
const sent = [];
const socketA = { send: value => sent.push(JSON.parse(value)) };
const socketB = { send: value => sent.push(JSON.parse(value)) };
const playerA = { id: "a", name: "ALPHA", color: "#112233", ready: false, x: 0, y: 0, z: 0, updatedAt: 0, lastStateAt: 0 };
const playerB = { id: "b", name: "BRAVO", color: "#445566", ready: false, x: 0, y: 0, z: 0, updatedAt: 0, lastStateAt: 0 };
room.players.set("a", playerA);
room.players.set("b", playerB);
room.sockets.set(socketA, "a");
room.sockets.set(socketB, "b");
room.hostId = "a";

room.onMessage(socketA, JSON.stringify({ type: "ready", ready: "false" }));
if (playerA.ready !== false) throw new Error("A string value incorrectly marked a player ready.");
room.onMessage(socketA, JSON.stringify({ type: "ready", ready: true }));
room.onMessage(socketB, JSON.stringify({ type: "ready", ready: true }));
if (!playerA.ready || !playerB.ready) throw new Error("Boolean ready updates were not accepted.");

room.onMessage(socketA, JSON.stringify({ type: "state", x: 12, y: 3, z: -8 }));
if (playerA.x !== 12 || playerA.y !== 3 || playerA.z !== -8) throw new Error("A valid position snapshot was not accepted.");
room.onMessage(socketA, JSON.stringify({ type: "state", x: 99, y: 99, z: 99 }));
if (playerA.x !== 12) throw new Error("Position snapshots were not rate-limited.");

room.raceStartAt = 0;
room.onMessage(socketA, JSON.stringify({ type: "finished", time: 12 }));
if (room.finishers.length !== 0) throw new Error("A player finished before the race started.");
room.onMessage(socketA, JSON.stringify({ type: "start-race" }));
if (room.raceStartAt <= Date.now()) throw new Error("The host could not start a race with two ready players.");
room.raceStartAt = Date.now() - 1;
room.onMessage(socketA, JSON.stringify({ type: "finished", time: 12 }));
if (room.finishers.length !== 1 || room.finishers[0].place !== 1) throw new Error("A valid finish was not recorded.");
room.onMessage(socketA, JSON.stringify({ type: "finished", time: 9 }));
if (room.finishers.length !== 1) throw new Error("A player was allowed to finish more than once.");

console.log("Worker protocol tests passed: readiness validation, snapshot throttling, race start and finish validation.");
