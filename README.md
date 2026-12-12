# ScratchNite - Top-Down Battle Royale

A top-down 2D battle royale game built for TurboWarp (640x480) with custom multiplayer extension.

## How to Play

### Quick Start (Solo/Offline)
1. Open `index.html` in your browser
2. Click **Solo (Offline)** to start with 75 AI bots
3. Press **SPACE** to drop from the battle bus

### Multiplayer
1. Start the server: `cd server && npm start`
2. Open `index.html`, enter server URL and your name
3. Click **Create Room** (host) or enter a code and **Join**
4. Host clicks **Start Game**

### TurboWarp (.sb3)
1. Load `scratchnite.sb3` in [TurboWarp](https://turbowarp.org)
2. Load the custom extension from `extension/scratchnite-multiplayer.js`

## Controls

| Key | Action |
|-----|--------|
| WASD / Arrows | Move |
| Mouse | Aim |
| Left Click | Shoot / Build |
| 1-5 | Weapon slots |
| Q / E | Prev / Next weapon |
| Scroll | Switch weapon / build type |
| B | Toggle build mode |
| F | Cycle build type (wall/floor/ramp/cone) |
| G | Pick up loot / Use consumable |
| R | Reload |
| M | Toggle full map |
| Space | Drop from battle bus |

## Features

- Battle bus drop with gliding
- 19 named POIs (Tilted Towers, Pleasant Park, Retail Row, etc.)
- Weapon system with rarities (common through legendary)
- Building system (wall, floor, ramp, cone)
- Storm circle that shrinks in 6 phases
- Loot system (weapons, shields, medkits, bandages)
- Material harvesting (pickaxe trees/rocks)
- AI bots with roaming/fighting/fleeing behavior
- Minimap and full map overlay
- Kill feed
- WebSocket multiplayer via custom TurboWarp extension

## Project Structure

```
scratchnite/
├── index.html                        # Main game (standalone HTML5 canvas)
├── scratchnite.sb3                   # TurboWarp project file
├── extension/
│   └── scratchnite-multiplayer.js    # Custom TurboWarp multiplayer extension
├── server/
│   ├── server.js                     # WebSocket multiplayer server
│   └── package.json
└── src/
    └── generate-project.js           # .sb3 project generator
```
