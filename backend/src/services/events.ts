/**
 * services/events.ts — server-side event bus + WebSocket fan-out (Step 8).
 *
 * Chaincode/ledger events (TradeCreated, ReadyLegSettled, TradeSettled) are
 * emitted here and pushed to every connected browser so dashboards update live
 * without polling.
 */

import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "node:http";

let wss: WebSocketServer | null = null;

export function attachWebSocket(server: Server): void {
  wss = new WebSocketServer({ server, path: "/ws" });
  wss.on("connection", (socket) => {
    socket.send(JSON.stringify({ type: "Connected", at: new Date().toISOString() }));
  });
  console.log("[ws] WebSocket server attached at /ws");
}

/** Broadcast an event to all connected clients. */
export function emit(type: string, payload: unknown): void {
  if (!wss) return;
  const message = JSON.stringify({ type, payload, at: new Date().toISOString() });
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(message);
  }
}
