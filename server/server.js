const WebSocket = require("ws");
const http = require("http");
const crypto = require("crypto");

const PORT = process.env.PORT || 3000;
const TICK_RATE = 20; // 20 ticks per second
const TICK_MS = 1000 / TICK_RATE;

// --- Map constants (top-down 2D, world coords) ---
const MAP_W = 4000;
const MAP_H = 4000;

// --- Storm config per phase ---
const STORM_PHASES = [
  { waitTime: 60, shrinkTime: 60, radiusPct: 0.75, damage: 1 },
  { waitTime: 45, shrinkTime: 45, radiusPct: 0.50, damage: 2 },
  { waitTime: 30, shrinkTime: 30, radiusPct: 0.35, damage: 5 },
  { waitTime: 20, shrinkTime: 20, radiusPct: 0.20, damage: 8 },
  { waitTime: 15, shrinkTime: 15, radiusPct: 0.10, damage: 10 },
  { waitTime: 10, shrinkTime: 10, radiusPct: 0.02, damage: 25 },
];

// --- Loot tables ---
const WEAPONS = [
  { type: "ar", name: "Assault Rifle", rarities: ["common","uncommon","rare","epic","legendary"], damage: [30,31,33,35,36], fireRate: 5.5, magSize: 30 },
  { type: "shotgun", name: "Pump Shotgun", rarities: ["common","uncommon","rare","epic","legendary"], damage: [80,85,90,95,100], fireRate: 0.7, magSize: 5 },
  { type: "smg", name: "SMG", rarities: ["common","uncommon","rare","epic","legendary"], damage: [19,20,21,22,23], fireRate: 12, magSize: 30 },
  { type: "sniper", name: "Bolt Sniper", rarities: ["rare","epic","legendary"], damage: [105,110,116], fireRate: 0.33, magSize: 1 },
  { type: "pistol", name: "Pistol", rarities: ["common","uncommon","rare"], damage: [24,25,27], fireRate: 6.75, magSize: 16 },
  { type: "rpg", name: "Rocket Launcher", rarities: ["rare","epic","legendary"], damage: [110,116,121], fireRate: 0.75, magSize: 1 },
];
const CONSUMABLES = [
  { type: "medkit", name: "Med Kit", rarity: "uncommon", healAmount: 100, useTime: 10 },
  { type: "bandage", name: "Bandages", rarity: "common", healAmount: 15, useTime: 3.5 },
  { type: "shield_pot", name: "Shield Potion", rarity: "uncommon", shieldAmount: 50, useTime: 5 },
  { type: "mini_shield", name: "Mini Shield", rarity: "common", shieldAmount: 25, useTime: 2 },
  { type: "chug_jug", name: "Chug Jug", rarity: "legendary", healAmount: 100, shieldAmount: 100, useTime: 15 },
  { type: "slurp", name: "Slurp Juice", rarity: "epic", healAmount: 75, shieldAmount: 75, useTime: 2 },
];
const AMMO_TYPES = ["light","medium","heavy","shells","rockets"];
const MATERIALS = ["wood","brick","metal"];

function uid() { return crypto.randomBytes(6).toString("hex"); }
function randInt(a, b) { return Math.floor(Math.random() * (b - a + 1)) + a; }
function pickRarity() {
  const r = Math.random();
  if (r < 0.35) return "common";
  if (r < 0.60) return "uncommon";
  if (r < 0.80) return "rare";
  if (r < 0.95) return "epic";
  return "legendary";
}
function dist(x1, y1, x2, y2) {
  return Math.sqrt((x1-x2)**2 + (y1-y2)**2);
}

// ===================== Room =====================
class Room {
  constructor(code, hostId, maxPlayers) {
    this.code = code;
    this.hostId = hostId;
    this.maxPlayers = maxPlayers || 100;
    this.players = new Map(); // id -> Player
    this.gameState = "lobby";
    this.tick = 0;
    this.tickTimer = null;

    // Storm state
    this.storm = {
      x: MAP_W / 2, y: MAP_H / 2,
      currentRadius: MAP_W,
      targetRadius: MAP_W,
      targetX: MAP_W / 2, targetY: MAP_H / 2,
      phase: 0, damage: 1,
      shrinking: false,
      timer: 0,
    };

    // World objects
    this.buildPieces = new Map(); // id -> piece
    this.lootItems = new Map();   // id -> loot
    this.projectiles = [];

    // Bus
    this.busStartX = 0; this.busStartY = 0;
    this.busEndX = 0; this.busEndY = 0;
    this.busProgress = 0;
  }

  addPlayer(id, ws, name) {
    const p = {
      id, ws, name: name || "Player",
      x: 0, y: 0, rotation: 0,
      hp: 100, shield: 0,
      weapon: "pickaxe",
      alive: true,
      kills: 0,
      materials: { wood: 0, brick: 0, metal: 0 },
      dropping: false, landed: false,
    };
    this.players.set(id, p);
    this.broadcast({ type: "playerJoin", id, name: p.name }, id);
    // send existing players to new player
    const existing = [];
    for (const [pid, pl] of this.players) {
      if (pid !== id) {
        existing.push({ id: pid, name: pl.name, x: pl.x, y: pl.y, hp: pl.hp, shield: pl.shield, weapon: pl.weapon, alive: pl.alive, kills: pl.kills });
      }
    }
    this.sendTo(id, { type: "roomJoined", code: this.code, players: existing, gameState: this.gameState });
  }

  removePlayer(id) {
    this.players.delete(id);
    this.broadcast({ type: "playerLeave", id });
    this._checkWin();
  }

  startGame() {
    if (this.gameState !== "lobby") return;
    this.gameState = "dropping";

    // random bus path across map
    const side = randInt(0, 3);
    const margin = 200;
    if (side === 0) { this.busStartX = margin; this.busStartY = randInt(margin, MAP_H - margin); this.busEndX = MAP_W - margin; this.busEndY = randInt(margin, MAP_H - margin); }
    else if (side === 1) { this.busStartX = MAP_W - margin; this.busStartY = randInt(margin, MAP_H - margin); this.busEndX = margin; this.busEndY = randInt(margin, MAP_H - margin); }
    else if (side === 2) { this.busStartX = randInt(margin, MAP_W - margin); this.busStartY = margin; this.busEndX = randInt(margin, MAP_W - margin); this.busEndY = MAP_H - margin; }
    else { this.busStartX = randInt(margin, MAP_W - margin); this.busStartY = MAP_H - margin; this.busEndX = randInt(margin, MAP_W - margin); this.busEndY = margin; }
    this.busProgress = 0;

    // spawn ground loot
    this._spawnLoot();

    this.broadcast({
      type: "gameStart",
      playerCount: this.players.size,
      busStartX: this.busStartX, busStartY: this.busStartY,
      busEndX: this.busEndX, busEndY: this.busEndY,
    });

    this.tickTimer = setInterval(() => this._tick(), TICK_MS);
  }

  _spawnLoot() {
    const count = 300 + this.players.size * 5;
    const items = [];
    for (let i = 0; i < count; i++) {
      const isWeapon = Math.random() < 0.5;
      const x = randInt(50, MAP_W - 50);
      const y = randInt(50, MAP_H - 50);
      const id = uid();
      let item;
      if (isWeapon) {
        const w = WEAPONS[randInt(0, WEAPONS.length - 1)];
        const rarity = pickRarity();
        const ri = w.rarities.indexOf(rarity);
        const actualRarity = ri >= 0 ? rarity : w.rarities[0];
        item = { id, type: w.type, x, y, rarity: actualRarity, name: w.name };
      } else {
        const c = CONSUMABLES[randInt(0, CONSUMABLES.length - 1)];
        item = { id, type: c.type, x, y, rarity: c.rarity, name: c.name };
      }
      this.lootItems.set(id, item);
      items.push(item);
    }
    this.broadcast({ type: "lootSpawn", items });
  }

  _tick() {
    this.tick++;

    // Bus movement (first 15 seconds)
    if (this.gameState === "dropping") {
      this.busProgress = Math.min(1, this.busProgress + 1 / (15 * TICK_RATE));
      const busX = this.busStartX + (this.busEndX - this.busStartX) * this.busProgress;
      const busY = this.busStartY + (this.busEndY - this.busStartY) * this.busProgress;
      if (this.tick % 5 === 0) {
        this.broadcast({ type: "busPos", x: busX, y: busY, progress: this.busProgress });
      }
      if (this.busProgress >= 1) {
        this.gameState = "playing";
        this.broadcast({ type: "stateSync", gameState: "playing" });
        // force-drop anyone still on bus
        for (const [id, p] of this.players) {
          if (!p.landed) {
            p.dropping = true;
            this.broadcast({ type: "busDrop", id, x: busX, y: busY });
          }
        }
      }
    }

    // Storm
    if (this.gameState === "playing") {
      this._tickStorm();
    }

    // Broadcast tick
    if (this.tick % 3 === 0) {
      let alive = 0;
      for (const [, p] of this.players) if (p.alive) alive++;
      this.broadcast({
        type: "tick",
        tick: this.tick,
        playersAlive: alive,
      });
    }
  }

  _tickStorm() {
    const s = this.storm;
    const phase = STORM_PHASES[s.phase];
    if (!phase) return; // all phases done

    s.timer += 1 / TICK_RATE;

    if (!s.shrinking) {
      // waiting phase
      if (s.timer >= phase.waitTime) {
        s.shrinking = true;
        s.timer = 0;
        s.targetRadius = MAP_W * phase.radiusPct;
        s.targetX = randInt(s.targetRadius, MAP_W - s.targetRadius);
        s.targetY = randInt(s.targetRadius, MAP_H - s.targetRadius);
        s.damage = phase.damage;
        this.broadcast({
          type: "stormUpdate",
          x: s.targetX, y: s.targetY,
          radius: s.targetRadius,
          phase: s.phase,
          damage: s.damage,
          shrinking: true,
        });
      }
    } else {
      // shrinking
      const pct = Math.min(1, s.timer / phase.shrinkTime);
      const prevRadius = s.phase > 0 ? MAP_W * STORM_PHASES[s.phase - 1].radiusPct : MAP_W;
      s.currentRadius = prevRadius + (s.targetRadius - prevRadius) * pct;
      s.x = s.x + (s.targetX - s.x) * (1 / (phase.shrinkTime * TICK_RATE));
      s.y = s.y + (s.targetY - s.y) * (1 / (phase.shrinkTime * TICK_RATE));

      // damage players outside storm
      if (this.tick % TICK_RATE === 0) {
        for (const [id, p] of this.players) {
          if (!p.alive) continue;
          if (dist(p.x, p.y, s.x, s.y) > s.currentRadius) {
            p.hp -= s.damage;
            if (p.hp <= 0) {
              p.hp = 0;
              p.alive = false;
              this.broadcast({ type: "elimination", target: id, killer: "storm", weapon: "storm", targetName: p.name, killerName: "The Storm" });
              this._checkWin();
            }
            this.sendTo(id, { type: "stormDamage", hp: p.hp, damage: s.damage });
          }
        }
      }

      if (pct >= 1) {
        s.shrinking = false;
        s.timer = 0;
        s.phase++;
        this.broadcast({ type: "stormUpdate", x: s.x, y: s.y, radius: s.currentRadius, phase: s.phase, damage: s.damage, shrinking: false });
      }
    }
  }

  _checkWin() {
    if (this.gameState !== "playing" && this.gameState !== "dropping") return;
    let alive = [];
    for (const [id, p] of this.players) {
      if (p.alive) alive.push(p);
    }
    if (alive.length <= 1 && this.players.size > 0) {
      this.gameState = "ended";
      const winner = alive[0] || null;
      this.broadcast({
        type: "gameEnd",
        winner: winner ? winner.id : null,
        winnerName: winner ? winner.name : "Nobody",
      });
      if (this.tickTimer) { clearInterval(this.tickTimer); this.tickTimer = null; }
    }
  }

  handleMessage(id, msg) {
    const player = this.players.get(id);
    if (!player) return;

    switch (msg.type) {
      case "pos":
        player.x = msg.x; player.y = msg.y;
        player.rotation = msg.r ?? player.rotation;
        this.broadcast({ type: "pos", id, x: msg.x, y: msg.y, r: msg.r }, id);
        break;

      case "state":
        if (msg.hp !== undefined) player.hp = msg.hp;
        if (msg.shield !== undefined) player.shield = msg.shield;
        if (msg.weapon !== undefined) player.weapon = msg.weapon;
        if (msg.alive !== undefined) player.alive = msg.alive;
        this.broadcast({ type: "playerState", id, hp: player.hp, shield: player.shield, weapon: player.weapon, alive: player.alive, kills: player.kills }, id);
        break;

      case "shoot":
        this.broadcast({ type: "shoot", id, x: msg.x, y: msg.y, dir: msg.dir, weapon: msg.weapon }, id);
        break;

      case "hit": {
        const target = this.players.get(msg.target);
        if (!target || !target.alive) break;
        let dmg = msg.damage || 0;
        // apply to shield first
        if (target.shield > 0) {
          const absorbed = Math.min(target.shield, dmg);
          target.shield -= absorbed;
          dmg -= absorbed;
        }
        target.hp = Math.max(0, target.hp - dmg);
        this.broadcast({ type: "playerState", id: msg.target, hp: target.hp, shield: target.shield, weapon: target.weapon, alive: target.alive, kills: target.kills });
        if (target.hp <= 0) {
          target.alive = false;
          player.kills++;
          this.broadcast({ type: "elimination", target: msg.target, killer: id, weapon: msg.weapon || "pickaxe", targetName: target.name, killerName: player.name });
          this.broadcast({ type: "playerState", id, hp: player.hp, shield: player.shield, weapon: player.weapon, alive: player.alive, kills: player.kills });
          this._checkWin();
        }
        break;
      }

      case "build": {
        const pieceId = uid();
        const hpMap = { wall: 150, floor: 140, ramp: 140, cone: 100 };
        const piece = { id: pieceId, owner: id, type: msg.buildType, x: msg.x, y: msg.y, hp: hpMap[msg.buildType] || 150 };
        this.buildPieces.set(pieceId, piece);
        player.materials.wood = Math.max(0, (player.materials.wood || 0) - 10);
        this.broadcast({ type: "build", pieceId, owner: id, buildType: msg.buildType, x: msg.x, y: msg.y, hp: piece.hp });
        break;
      }

      case "destroyBuild": {
        if (this.buildPieces.has(msg.pieceId)) {
          this.buildPieces.delete(msg.pieceId);
          this.broadcast({ type: "destroyBuild", pieceId: msg.pieceId });
        }
        break;
      }

      case "lootPickup": {
        if (this.lootItems.has(msg.lootId)) {
          this.lootItems.delete(msg.lootId);
          this.broadcast({ type: "lootPickup", id: msg.lootId, playerId: id });
        }
        break;
      }

      case "lootDrop": {
        const lootId = uid();
        const loot = { id: lootId, type: msg.item, x: msg.x, y: msg.y, rarity: msg.rarity || "common" };
        this.lootItems.set(lootId, loot);
        this.broadcast({ type: "lootSpawn", items: [loot] });
        break;
      }

      case "busDrop":
        player.dropping = true;
        this.broadcast({ type: "busDrop", id, x: msg.x, y: msg.y }, id);
        break;

      case "landed":
        player.landed = true;
        player.dropping = false;
        player.x = msg.x; player.y = msg.y;
        this.broadcast({ type: "landed", id, x: msg.x, y: msg.y }, id);
        break;

      case "chat":
        this.broadcast({ type: "chat", id, from: player.name, message: (msg.message || "").slice(0, 200) });
        break;

      case "custom":
        this.broadcast({ type: "custom", id, eventType: msg.eventType, data: msg.data }, id);
        break;
    }
  }

  broadcast(data, excludeId) {
    const raw = JSON.stringify(data);
    for (const [id, p] of this.players) {
      if (id !== excludeId && p.ws.readyState === WebSocket.OPEN) {
        p.ws.send(raw);
      }
    }
  }

  sendTo(id, data) {
    const p = this.players.get(id);
    if (p && p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(JSON.stringify(data));
    }
  }
}

// ===================== Server =====================
const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain", "Access-Control-Allow-Origin": "*" });
  res.end("ScratchNite Server v1.0.0");
});

const wss = new WebSocket.Server({ server });
const rooms = new Map();
const clientRooms = new Map(); // ws -> { id, roomCode }

function generateCode() {
  const chars = "ABCDEFGHIJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars[randInt(0, chars.length - 1)];
  return rooms.has(code) ? generateCode() : code;
}

wss.on("connection", (ws) => {
  const clientId = uid();
  ws.send(JSON.stringify({ type: "welcome", id: clientId }));

  let playerName = "Player";

  ws.on("message", (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    switch (msg.type) {
      case "ping":
        ws.send(JSON.stringify({ type: "pong" }));
        break;

      case "setName":
        playerName = (msg.name || "Player").slice(0, 20);
        break;

      case "createRoom": {
        const code = generateCode();
        const room = new Room(code, clientId, msg.maxPlayers);
        rooms.set(code, room);
        room.addPlayer(clientId, ws, playerName);
        clientRooms.set(ws, { id: clientId, roomCode: code });
        ws.send(JSON.stringify({ type: "roomCreated", code }));
        break;
      }

      case "joinRoom": {
        const code = (msg.code || "").toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          ws.send(JSON.stringify({ type: "error", message: "Room not found" }));
          break;
        }
        if (room.players.size >= room.maxPlayers) {
          ws.send(JSON.stringify({ type: "error", message: "Room full" }));
          break;
        }
        room.addPlayer(clientId, ws, playerName);
        clientRooms.set(ws, { id: clientId, roomCode: code });
        break;
      }

      case "startGame": {
        const info = clientRooms.get(ws);
        if (!info) break;
        const room = rooms.get(info.roomCode);
        if (!room || room.hostId !== clientId) break;
        room.startGame();
        break;
      }

      default: {
        const info = clientRooms.get(ws);
        if (!info) break;
        const room = rooms.get(info.roomCode);
        if (!room) break;
        room.handleMessage(info.id, msg);
        break;
      }
    }
  });

  ws.on("close", () => {
    const info = clientRooms.get(ws);
    if (info) {
      const room = rooms.get(info.roomCode);
      if (room) {
        room.removePlayer(info.id);
        if (room.players.size === 0) {
          if (room.tickTimer) clearInterval(room.tickTimer);
          rooms.delete(info.roomCode);
        }
      }
      clientRooms.delete(ws);
    }
  });
});

server.listen(PORT, () => {
  console.log(`ScratchNite server running on port ${PORT}`);
  console.log(`WebSocket: ws://localhost:${PORT}`);
});
