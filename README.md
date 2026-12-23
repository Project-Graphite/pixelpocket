# PixelPocket

Play Game Boy games in your browser. PixelPocket pairs a Game Boy emulator written from scratch in C++ and compiled to WebAssembly with a React site and a Node.js API. Pick a game from the library, or upload one you own, and play it on any device. Live at https://pixelpocket.project-graphite.com

![The PixelPocket home page](.images/home.png)

## What it does

- Runs Game Boy (DMG) games in the browser with sound, at the console's own speed.
- Keyboard, gamepad and on-screen touch controls.
- A shared library of games, plus private "My games" for the `.gb` files you upload.
- Battery saves follow your account to any device. Guests' saves stay in their browser.
- Checks every upload: ROMs need a valid Game Boy header, and cover images are re-encoded.
- Light and dark themes, and an admin area for managing the library.

## How it works

```mermaid
flowchart LR
  subgraph Browser
    R[React app] -- frames, buttons, saves --> W[Emulator<br/>C++ compiled to WebAssembly]
  end
  R -- "/api/v1" --> A[Node.js API<br/>Express]
  A --> M[(MongoDB<br/>users, games, save records)]
  A --> S[(MinIO<br/>ROMs, covers, saves)]
```

The emulator runs inside the visitor's page, so there is no server round-trip while playing. The React app loads the ROM, runs one frame at a time, draws it, plays the sound and passes button presses in. Accounts, the library, uploads and saves go through the API, which decides who may read or change each file. Nothing in storage is public.

## Walkthrough

![The game library](.images/library.png)

The library is a wall of cartridges. Search, sort, then open a game to play it on a large on-page screen.

## Run it

You need Docker.

```bash
cp .env.example .env        # then set the passwords and secrets in it
docker compose up -d --build
docker compose exec backend node scripts/createAdmin.js
```

The site is at http://localhost:8080 (change with `WEB_PORT`). The last command creates the first admin account.

Your copy names only what you set in `.env`: `FRONTEND_URL` is its public address, used in password reset links, the canonical and social tags, `sitemap.xml` and `robots.txt`, and `CONTACT_EMAIL` is shown on the privacy and terms pages. Leave either empty and the frontend leaves it out. Both are read when the containers start, so run `docker compose up -d` after changing them.

To build the emulator and run its tests:

```bash
docker compose --profile test run --rm emulator-tests
```

To work on one part without Docker, run `npm install` then `npm run dev` in `frontend/` (http://localhost:3000, proxying `/api` to http://localhost:5000), and `npm install` then `npm start` in `backend/` with MongoDB and MinIO running and `config.env` copied from `config.env.example`. The player needs the WebAssembly files in `frontend/public/emulator/`: `npm run build:wasm` in `frontend/` builds them with Docker.

The emulator also runs as a desktop app. In `gb-emulator/`, with CMake, a C++20 compiler and SDL2:

```bash
cmake -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build
./build/gb-emulator path/to/game.gb
```

## Project layout

| Folder | What is in it |
| --- | --- |
| `gb-emulator/` | The emulator core in C++20: CPU, graphics, sound, timers, input, and ROM-only, MBC1, MBC3 (with clock) and MBC5 cartridges |
| `frontend/` | The React app, the player and the nginx config |
| `backend/` | The Express API |
| `infra/minio/` | Storage setup scripts used by `compose.yml` |

## Credits and license

Built by Omar Mohamed and Amr Sheraey. Released under the [MIT License](LICENSE). Game Boy games are not part of this project: only upload games you own or have the right to use.

Part of [Project Graphite](https://project-graphite.com).
