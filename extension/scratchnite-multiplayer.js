// ScratchNite Multiplayer Extension for TurboWarp
// WebSocket-based real-time multiplayer for battle royale gameplay

(function (Scratch) {
  "use strict";

  if (!Scratch.extensions.unsandboxed) {
    throw new Error("ScratchNite Multiplayer must run unsandboxed");
  }

  const RECONNECT_DELAY = 2000;
  const HEARTBEAT_INTERVAL = 5000;
  const INTERPOLATION_DELAY = 100; // ms of interpolation buffer

  class ScratchNiteMultiplayer {
    constructor() {
      this.ws = null;
      this.connected = false;
      this.playerId = "";
      this.roomCode = "";
      this.playerName = "Player";
      this.players = {}; // { id: { x, y, rotation, hp, shield, skin, building, weapon, alive, name, kills } }
      this.events = []; // incoming event queue
      this.chatMessages = [];
      this.gameState = "lobby"; // lobby, dropping, playing, spectating, ended
      this.stormX = 320;
      this.stormY = 240;
      this.stormRadius = 2000;
      this.stormDamage = 1;
      this.stormPhase = 0;
      this.playersAlive = 0;
      this.totalPlayers = 0;
      this.serverTick = 0;
      this.lastEventType = "";
      this.lastEventData = "";
      this.lastKillFeed = "";
      this.buildPieces = []; // { id, owner, type, x, y, hp }
      this.lootItems = []; // { id, type, x, y, rarity }
      this.projectiles = []; // { id, owner, x, y, vx, vy, damage }
      this._heartbeatTimer = null;
      this._reconnectTimer = null;
    }

    getInfo() {
      return {
        id: "scratchniteMultiplayer",
        name: "ScratchNite Multiplayer",
        color1: "#7B2FBE",
        color2: "#5E1F9E",
        color3: "#4A1880",
        blocks: [
          // --- Connection ---
          {
            opcode: "connectToServer",
            blockType: Scratch.BlockType.COMMAND,
            text: "connect to server [URL]",
            arguments: {
              URL: { type: Scratch.ArgumentType.STRING, defaultValue: "ws://localhost:3000" },
            },
          },
          {
            opcode: "disconnect",
            blockType: Scratch.BlockType.COMMAND,
            text: "disconnect from server",
          },
          {
            opcode: "isConnected",
            blockType: Scratch.BlockType.BOOLEAN,
            text: "connected?",
          },
          {
            opcode: "getPlayerId",
            blockType: Scratch.BlockType.REPORTER,
            text: "my player ID",
          },

          "---",
          // --- Room / Lobby ---
          {
            opcode: "createRoom",
            blockType: Scratch.BlockType.COMMAND,
            text: "create room with name [NAME] max [MAX] players",
            arguments: {
              NAME: { type: Scratch.ArgumentType.STRING, defaultValue: "my-room" },
              MAX: { type: Scratch.ArgumentType.NUMBER, defaultValue: 100 },
            },
          },
          {
            opcode: "joinRoom",
            blockType: Scratch.BlockType.COMMAND,
            text: "join room [CODE]",
            arguments: {
              CODE: { type: Scratch.ArgumentType.STRING, defaultValue: "ABCD" },
            },
          },
          {
            opcode: "getRoomCode",
            blockType: Scratch.BlockType.REPORTER,
            text: "room code",
          },
          {
            opcode: "setPlayerName",
            blockType: Scratch.BlockType.COMMAND,
            text: "set my name to [NAME]",
            arguments: {
              NAME: { type: Scratch.ArgumentType.STRING, defaultValue: "Player" },
            },
          },
          {
            opcode: "startGame",
            blockType: Scratch.BlockType.COMMAND,
            text: "start game (host only)",
          },
          {
            opcode: "getGameState",
            blockType: Scratch.BlockType.REPORTER,
            text: "game state",
          },

          "---",
          // --- Player Movement & State ---
          {
            opcode: "sendPosition",
            blockType: Scratch.BlockType.COMMAND,
            text: "send position x [X] y [Y] rotation [R]",
            arguments: {
              X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
              Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
              R: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            },
          },
          {
            opcode: "sendPlayerState",
            blockType: Scratch.BlockType.COMMAND,
            text: "send state hp [HP] shield [SH] weapon [W] alive [A]",
            arguments: {
              HP: { type: Scratch.ArgumentType.NUMBER, defaultValue: 100 },
              SH: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
              W: { type: Scratch.ArgumentType.STRING, defaultValue: "pickaxe" },
              A: { type: Scratch.ArgumentType.STRING, defaultValue: "true" },
            },
          },

          "---",
          // --- Other Players ---
          {
            opcode: "getPlayerCount",
            blockType: Scratch.BlockType.REPORTER,
            text: "player count",
          },
          {
            opcode: "getPlayersAlive",
            blockType: Scratch.BlockType.REPORTER,
            text: "players alive",
          },
          {
            opcode: "getPlayerList",
            blockType: Scratch.BlockType.REPORTER,
            text: "player ID list (JSON)",
          },
          {
            opcode: "getPlayerX",
            blockType: Scratch.BlockType.REPORTER,
            text: "player [ID] x",
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, defaultValue: "" },
            },
          },
          {
            opcode: "getPlayerY",
            blockType: Scratch.BlockType.REPORTER,
            text: "player [ID] y",
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, defaultValue: "" },
            },
          },
          {
            opcode: "getPlayerRotation",
            blockType: Scratch.BlockType.REPORTER,
            text: "player [ID] rotation",
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, defaultValue: "" },
            },
          },
          {
            opcode: "getPlayerHP",
            blockType: Scratch.BlockType.REPORTER,
            text: "player [ID] hp",
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, defaultValue: "" },
            },
          },
          {
            opcode: "getPlayerShield",
            blockType: Scratch.BlockType.REPORTER,
            text: "player [ID] shield",
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, defaultValue: "" },
            },
          },
          {
            opcode: "getPlayerWeapon",
            blockType: Scratch.BlockType.REPORTER,
            text: "player [ID] weapon",
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, defaultValue: "" },
            },
          },
          {
            opcode: "getPlayerName",
            blockType: Scratch.BlockType.REPORTER,
            text: "player [ID] name",
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, defaultValue: "" },
            },
          },
          {
            opcode: "getPlayerKills",
            blockType: Scratch.BlockType.REPORTER,
            text: "player [ID] kills",
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, defaultValue: "" },
            },
          },
          {
            opcode: "isPlayerAlive",
            blockType: Scratch.BlockType.BOOLEAN,
            text: "player [ID] alive?",
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, defaultValue: "" },
            },
          },

          "---",
          // --- Combat ---
          {
            opcode: "sendShoot",
            blockType: Scratch.BlockType.COMMAND,
            text: "shoot from x [X] y [Y] direction [D] weapon [W]",
            arguments: {
              X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
              Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
              D: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
              W: { type: Scratch.ArgumentType.STRING, defaultValue: "ar" },
            },
          },
          {
            opcode: "sendHit",
            blockType: Scratch.BlockType.COMMAND,
            text: "hit player [ID] for [DMG] damage with [W]",
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, defaultValue: "" },
              DMG: { type: Scratch.ArgumentType.NUMBER, defaultValue: 30 },
              W: { type: Scratch.ArgumentType.STRING, defaultValue: "ar" },
            },
          },
          {
            opcode: "sendElimination",
            blockType: Scratch.BlockType.COMMAND,
            text: "I eliminated player [ID] with [W]",
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, defaultValue: "" },
              W: { type: Scratch.ArgumentType.STRING, defaultValue: "ar" },
            },
          },
          {
            opcode: "getLastKillFeed",
            blockType: Scratch.BlockType.REPORTER,
            text: "last kill feed message",
          },

          "---",
          // --- Building ---
          {
            opcode: "sendBuild",
            blockType: Scratch.BlockType.COMMAND,
            text: "place [TYPE] at x [X] y [Y]",
            arguments: {
              TYPE: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "wall",
                menu: "buildTypes",
              },
              X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
              Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            },
          },
          {
            opcode: "sendDestroyBuild",
            blockType: Scratch.BlockType.COMMAND,
            text: "destroy build piece [ID]",
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, defaultValue: "" },
            },
          },
          {
            opcode: "getBuildPieces",
            blockType: Scratch.BlockType.REPORTER,
            text: "all build pieces (JSON)",
          },

          "---",
          // --- Loot ---
          {
            opcode: "sendLootPickup",
            blockType: Scratch.BlockType.COMMAND,
            text: "pick up loot [ID]",
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, defaultValue: "" },
            },
          },
          {
            opcode: "sendLootDrop",
            blockType: Scratch.BlockType.COMMAND,
            text: "drop [ITEM] at x [X] y [Y] rarity [R]",
            arguments: {
              ITEM: { type: Scratch.ArgumentType.STRING, defaultValue: "ar" },
              X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
              Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
              R: { type: Scratch.ArgumentType.STRING, defaultValue: "common" },
            },
          },
          {
            opcode: "getLootItems",
            blockType: Scratch.BlockType.REPORTER,
            text: "all loot on ground (JSON)",
          },

          "---",
          // --- Storm ---
          {
            opcode: "getStormX",
            blockType: Scratch.BlockType.REPORTER,
            text: "storm center x",
          },
          {
            opcode: "getStormY",
            blockType: Scratch.BlockType.REPORTER,
            text: "storm center y",
          },
          {
            opcode: "getStormRadius",
            blockType: Scratch.BlockType.REPORTER,
            text: "storm radius",
          },
          {
            opcode: "getStormPhase",
            blockType: Scratch.BlockType.REPORTER,
            text: "storm phase",
          },
          {
            opcode: "getStormDamage",
            blockType: Scratch.BlockType.REPORTER,
            text: "storm damage per tick",
          },

          "---",
          // --- Events ---
          {
            opcode: "whenEventReceived",
            blockType: Scratch.BlockType.HAT,
            text: "when I receive event [TYPE]",
            isEdgeActivated: false,
            arguments: {
              TYPE: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "any",
                menu: "eventTypes",
              },
            },
          },
          {
            opcode: "getLastEventType",
            blockType: Scratch.BlockType.REPORTER,
            text: "last event type",
          },
          {
            opcode: "getLastEventData",
            blockType: Scratch.BlockType.REPORTER,
            text: "last event data (JSON)",
          },
          {
            opcode: "sendCustomEvent",
            blockType: Scratch.BlockType.COMMAND,
            text: "send event [TYPE] data [DATA]",
            arguments: {
              TYPE: { type: Scratch.ArgumentType.STRING, defaultValue: "emote" },
              DATA: { type: Scratch.ArgumentType.STRING, defaultValue: "{}" },
            },
          },

          "---",
          // --- Bus Drop ---
          {
            opcode: "sendDrop",
            blockType: Scratch.BlockType.COMMAND,
            text: "drop from bus at x [X] y [Y]",
            arguments: {
              X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
              Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            },
          },
          {
            opcode: "sendLanded",
            blockType: Scratch.BlockType.COMMAND,
            text: "landed at x [X] y [Y]",
            arguments: {
              X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
              Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            },
          },

          "---",
          // --- Chat ---
          {
            opcode: "sendChat",
            blockType: Scratch.BlockType.COMMAND,
            text: "send chat message [MSG]",
            arguments: {
              MSG: { type: Scratch.ArgumentType.STRING, defaultValue: "GG!" },
            },
          },
          {
            opcode: "getLastChat",
            blockType: Scratch.BlockType.REPORTER,
            text: "last chat message",
          },

          "---",
          // --- Utilities ---
          {
            opcode: "getServerTick",
            blockType: Scratch.BlockType.REPORTER,
            text: "server tick",
          },
          {
            opcode: "getPing",
            blockType: Scratch.BlockType.REPORTER,
            text: "ping (ms)",
          },
        ],
        menus: {
          buildTypes: {
            acceptReporters: true,
            items: ["wall", "floor", "ramp", "cone"],
          },
          eventTypes: {
            acceptReporters: true,
            items: [
              "any",
              "playerJoin",
              "playerLeave",
              "playerMove",
              "playerState",
              "shoot",
              "hit",
              "elimination",
              "build",
              "destroyBuild",
              "lootSpawn",
              "lootPickup",
              "stormUpdate",
              "gameStart",
              "gameEnd",
              "busDrop",
              "landed",
              "chat",
              "custom",
            ],
          },
        },
      };
    }

    // --- Connection ---
    connectToServer({ URL }) {
      return new Promise((resolve) => {
        if (this.ws) {
          this.ws.close();
        }
        try {
          this.ws = new WebSocket(URL);
          this.ws.onopen = () => {
            this.connected = true;
            this._startHeartbeat();
            resolve();
          };
          this.ws.onclose = () => {
            this.connected = false;
            this._stopHeartbeat();
          };
          this.ws.onerror = () => {
            this.connected = false;
            resolve();
          };
          this.ws.onmessage = (event) => {
            this._handleMessage(event.data);
          };
        } catch (e) {
          resolve();
        }
      });
    }

    disconnect() {
      if (this.ws) {
        this.ws.close();
        this.ws = null;
      }
      this.connected = false;
      this.players = {};
      this._stopHeartbeat();
    }

    isConnected() {
      return this.connected;
    }

    getPlayerId() {
      return this.playerId;
    }

    // --- Room ---
    createRoom({ NAME, MAX }) {
      this._send({ type: "createRoom", name: NAME, maxPlayers: MAX });
    }

    joinRoom({ CODE }) {
      this._send({ type: "joinRoom", code: CODE });
    }

    getRoomCode() {
      return this.roomCode;
    }

    setPlayerName({ NAME }) {
      this.playerName = NAME;
      this._send({ type: "setName", name: NAME });
    }

    startGame() {
      this._send({ type: "startGame" });
    }

    getGameState() {
      return this.gameState;
    }

    // --- Player Movement ---
    sendPosition({ X, Y, R }) {
      this._send({ type: "pos", x: X, y: Y, r: R });
    }

    sendPlayerState({ HP, SH, W, A }) {
      this._send({
        type: "state",
        hp: HP,
        shield: SH,
        weapon: W,
        alive: A === "true",
      });
    }

    // --- Player Data ---
    getPlayerCount() {
      return Object.keys(this.players).length;
    }

    getPlayersAlive() {
      return this.playersAlive;
    }

    getPlayerList() {
      return JSON.stringify(Object.keys(this.players));
    }

    getPlayerX({ ID }) {
      return this.players[ID]?.x ?? 0;
    }

    getPlayerY({ ID }) {
      return this.players[ID]?.y ?? 0;
    }

    getPlayerRotation({ ID }) {
      return this.players[ID]?.rotation ?? 0;
    }

    getPlayerHP({ ID }) {
      return this.players[ID]?.hp ?? 0;
    }

    getPlayerShield({ ID }) {
      return this.players[ID]?.shield ?? 0;
    }

    getPlayerWeapon({ ID }) {
      return this.players[ID]?.weapon ?? "pickaxe";
    }

    getPlayerName({ ID }) {
      return this.players[ID]?.name ?? "Unknown";
    }

    getPlayerKills({ ID }) {
      return this.players[ID]?.kills ?? 0;
    }

    isPlayerAlive({ ID }) {
      return this.players[ID]?.alive ?? false;
    }

    // --- Combat ---
    sendShoot({ X, Y, D, W }) {
      this._send({ type: "shoot", x: X, y: Y, dir: D, weapon: W });
    }

    sendHit({ ID, DMG, W }) {
      this._send({ type: "hit", target: ID, damage: DMG, weapon: W });
    }

    sendElimination({ ID, W }) {
      this._send({ type: "elimination", target: ID, weapon: W });
    }

    getLastKillFeed() {
      return this.lastKillFeed;
    }

    // --- Building ---
    sendBuild({ TYPE, X, Y }) {
      this._send({ type: "build", buildType: TYPE, x: X, y: Y });
    }

    sendDestroyBuild({ ID }) {
      this._send({ type: "destroyBuild", pieceId: ID });
    }

    getBuildPieces() {
      return JSON.stringify(this.buildPieces);
    }

    // --- Loot ---
    sendLootPickup({ ID }) {
      this._send({ type: "lootPickup", lootId: ID });
    }

    sendLootDrop({ ITEM, X, Y, R }) {
      this._send({ type: "lootDrop", item: ITEM, x: X, y: Y, rarity: R });
    }

    getLootItems() {
      return JSON.stringify(this.lootItems);
    }

    // --- Storm ---
    getStormX() { return this.stormX; }
    getStormY() { return this.stormY; }
    getStormRadius() { return this.stormRadius; }
    getStormPhase() { return this.stormPhase; }
    getStormDamage() { return this.stormDamage; }

    // --- Bus Drop ---
    sendDrop({ X, Y }) {
      this._send({ type: "busDrop", x: X, y: Y });
    }

    sendLanded({ X, Y }) {
      this._send({ type: "landed", x: X, y: Y });
    }

    // --- Events ---
    whenEventReceived({ TYPE }) {
      if (this.events.length === 0) return false;
      if (TYPE === "any") {
        this.events.shift();
        return true;
      }
      const idx = this.events.findIndex((e) => e.type === TYPE);
      if (idx !== -1) {
        this.events.splice(idx, 1);
        return true;
      }
      return false;
    }

    getLastEventType() {
      return this.lastEventType;
    }

    getLastEventData() {
      return this.lastEventData;
    }

    sendCustomEvent({ TYPE, DATA }) {
      this._send({ type: "custom", eventType: TYPE, data: DATA });
    }

    // --- Chat ---
    sendChat({ MSG }) {
      this._send({ type: "chat", message: MSG });
    }

    getLastChat() {
      return this.chatMessages.length > 0
        ? JSON.stringify(this.chatMessages[this.chatMessages.length - 1])
        : "";
    }

    // --- Utilities ---
    getServerTick() {
      return this.serverTick;
    }

    getPing() {
      return this._lastPing || 0;
    }

    // --- Internal ---
    _send(data) {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify(data));
      }
    }

    _startHeartbeat() {
      this._stopHeartbeat();
      this._heartbeatTimer = setInterval(() => {
        this._pingStart = Date.now();
        this._send({ type: "ping" });
      }, HEARTBEAT_INTERVAL);
    }

    _stopHeartbeat() {
      if (this._heartbeatTimer) {
        clearInterval(this._heartbeatTimer);
        this._heartbeatTimer = null;
      }
    }

    _handleMessage(raw) {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch (e) {
        return;
      }

      this.lastEventType = msg.type || "";
      this.lastEventData = JSON.stringify(msg);
      this.events.push(msg);
      // cap event queue
      if (this.events.length > 100) this.events.shift();

      switch (msg.type) {
        case "welcome":
          this.playerId = msg.id;
          break;

        case "roomCreated":
          this.roomCode = msg.code;
          break;

        case "roomJoined":
          this.roomCode = msg.code;
          if (msg.players) {
            for (const p of msg.players) {
              this.players[p.id] = { ...this._defaultPlayer(), ...p };
            }
          }
          break;

        case "playerJoin":
          this.players[msg.id] = { ...this._defaultPlayer(), name: msg.name || "Player" };
          break;

        case "playerLeave":
          delete this.players[msg.id];
          break;

        case "pos":
        case "playerMove":
          if (this.players[msg.id]) {
            this.players[msg.id].x = msg.x;
            this.players[msg.id].y = msg.y;
            this.players[msg.id].rotation = msg.r ?? this.players[msg.id].rotation;
          }
          break;

        case "state":
        case "playerState":
          if (this.players[msg.id]) {
            if (msg.hp !== undefined) this.players[msg.id].hp = msg.hp;
            if (msg.shield !== undefined) this.players[msg.id].shield = msg.shield;
            if (msg.weapon !== undefined) this.players[msg.id].weapon = msg.weapon;
            if (msg.alive !== undefined) this.players[msg.id].alive = msg.alive;
            if (msg.kills !== undefined) this.players[msg.id].kills = msg.kills;
          }
          break;

        case "elimination":
          this.lastKillFeed = `${msg.killerName || msg.killer} eliminated ${msg.targetName || msg.target} with ${msg.weapon}`;
          if (this.players[msg.target]) {
            this.players[msg.target].alive = false;
          }
          if (this.players[msg.killer]) {
            this.players[msg.killer].kills = (this.players[msg.killer].kills || 0) + 1;
          }
          break;

        case "build":
          this.buildPieces.push({
            id: msg.pieceId || msg.id,
            owner: msg.owner,
            type: msg.buildType,
            x: msg.x,
            y: msg.y,
            hp: msg.hp || 150,
          });
          break;

        case "destroyBuild":
          this.buildPieces = this.buildPieces.filter(
            (p) => p.id !== (msg.pieceId || msg.id)
          );
          break;

        case "lootSpawn":
          if (Array.isArray(msg.items)) {
            this.lootItems.push(...msg.items);
          } else {
            this.lootItems.push({
              id: msg.lootId || msg.id,
              type: msg.item,
              x: msg.x,
              y: msg.y,
              rarity: msg.rarity || "common",
            });
          }
          break;

        case "lootPickup":
          this.lootItems = this.lootItems.filter(
            (l) => l.id !== (msg.lootId || msg.id)
          );
          break;

        case "stormUpdate":
          this.stormX = msg.x ?? this.stormX;
          this.stormY = msg.y ?? this.stormY;
          this.stormRadius = msg.radius ?? this.stormRadius;
          this.stormDamage = msg.damage ?? this.stormDamage;
          this.stormPhase = msg.phase ?? this.stormPhase;
          break;

        case "gameStart":
          this.gameState = "dropping";
          this.playersAlive = msg.playerCount || Object.keys(this.players).length;
          this.totalPlayers = this.playersAlive;
          break;

        case "gameEnd":
          this.gameState = "ended";
          break;

        case "stateSync":
          if (msg.gameState) this.gameState = msg.gameState;
          if (msg.playersAlive !== undefined) this.playersAlive = msg.playersAlive;
          if (msg.tick !== undefined) this.serverTick = msg.tick;
          break;

        case "chat":
          this.chatMessages.push({ from: msg.from || msg.id, message: msg.message });
          if (this.chatMessages.length > 50) this.chatMessages.shift();
          break;

        case "pong":
          if (this._pingStart) {
            this._lastPing = Date.now() - this._pingStart;
          }
          break;

        case "tick":
          this.serverTick = msg.tick || this.serverTick + 1;
          if (msg.playersAlive !== undefined) this.playersAlive = msg.playersAlive;
          break;
      }
    }

    _defaultPlayer() {
      return {
        x: 0, y: 0, rotation: 0,
        hp: 100, shield: 0,
        weapon: "pickaxe",
        alive: true,
        name: "Player",
        kills: 0,
        skin: "default",
      };
    }
  }

  Scratch.extensions.register(new ScratchNiteMultiplayer());
})(Scratch);
