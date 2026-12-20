# BLOB BRAWL Multiplayer Server

This folder contains the Cloudflare Worker and Durable Object used by the online-party lobby.

## Deploy

1. Create or sign in to a Cloudflare account.
2. Install Node.js and Wrangler on a computer where you can deploy Workers.
3. From this folder, run:
   ```sh
   npx wrangler login
   npx wrangler deploy
   ```
4. Wrangler prints a Worker URL similar to `https://blob-brawl-multiplayer.<your-account>.workers.dev`.
5. Open the BLOB BRAWL Online Party page and paste that URL into **Multiplayer Server URL**. It is saved in that browser.

The Worker uses two Durable Object classes configured in `wrangler.toml`: `LobbyRoom` for each race room and `Matchmaker` for the global public queue. Wrangler applies the configured class migrations during deployment.

## Current multiplayer milestone

- Create a six-character private room code.
- Join an existing room by code.
- Up to 16 simultaneous lobby connections.
- Live player join/leave updates.
- Player names, blob colors and ready status.
- Host-controlled synchronized race countdown after every player is ready.
- Global Quick Play matchmaking: waiting players are grouped into public races of up to 16, with a 10-second batching window once at least two players are queued.
- Live player position relay; the game renders remote blob avatars and sends movement snapshots.
- Finish notifications and finish order within the room.

## Not implemented yet

The current release has a first playable shared-race layer: players join the same course, start together, see each other's blob positions, and receive finish-order notifications. Each client still simulates its own physics locally. Player-to-player collisions, authoritative server physics, synchronized moving-hazard simulation, reconnect recovery and robust anti-cheat are not implemented yet. The Cloudflare Worker must be deployed before online play can connect.

## Operational notes

- Keep the Worker URL public; do not put Cloudflare API tokens in browser code.
- The service currently has no account system, persistent profiles, moderation tools or authoritative anti-cheat simulation. The first matchmaking queue is a simple global queue and does not yet rank players by skill or region.
- Room codes are private invitations, not secure authentication.
