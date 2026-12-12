#!/usr/bin/env node
// Generates the ScratchNite .sb3 project file
// TurboWarp project: 640x480, top-down 2D battle royale

const fs = require("fs");
const path = require("path");
const { createCanvas } = require("canvas");

// We'll build the project.json and package it as .sb3 (zip)
// For TurboWarp, .sb3 is a zip with project.json + asset files

const STAGE_W = 640;
const STAGE_H = 480;

// ============================================================
// SVG Asset Generation (inline as data, stored as .svg files)
// ============================================================

function svgWrap(w, h, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
}

// Player character (top-down view) - simple soldier silhouette
function makePlayerSVG(color = "#3B82F6") {
  return svgWrap(32, 32, `
    <circle cx="16" cy="16" r="12" fill="${color}" stroke="#1E3A5F" stroke-width="2"/>
    <circle cx="16" cy="12" r="5" fill="#FFD5A0"/>
    <rect x="14" y="4" width="4" height="10" fill="#666" rx="1" transform="rotate(0 16 16)"/>
  `);
}

// Other player
function makeEnemyPlayerSVG() {
  return makePlayerSVG("#EF4444");
}

// Pickaxe
function makePickaxeSVG() {
  return svgWrap(24, 24, `
    <line x1="4" y1="20" x2="20" y2="4" stroke="#8B4513" stroke-width="3" stroke-linecap="round"/>
    <path d="M17 2 L22 7 L19 10 L14 5 Z" fill="#888"/>
  `);
}

// Bullet
function makeBulletSVG() {
  return svgWrap(8, 8, `<circle cx="4" cy="4" r="3" fill="#FFD700"/>`);
}

// Wall build piece
function makeWallSVG() {
  return svgWrap(40, 40, `
    <rect x="2" y="2" width="36" height="36" fill="#C4A060" stroke="#8B6914" stroke-width="2" rx="2"/>
    <line x1="2" y1="14" x2="38" y2="14" stroke="#8B6914" stroke-width="1"/>
    <line x1="2" y1="26" x2="38" y2="26" stroke="#8B6914" stroke-width="1"/>
    <line x1="13" y1="2" x2="13" y2="14" stroke="#8B6914" stroke-width="1"/>
    <line x1="26" y1="14" x2="26" y2="26" stroke="#8B6914" stroke-width="1"/>
    <line x1="13" y1="26" x2="13" y2="38" stroke="#8B6914" stroke-width="1"/>
  `);
}

// Floor build piece
function makeFloorSVG() {
  return svgWrap(40, 40, `
    <rect x="2" y="2" width="36" height="36" fill="#D4B87A" stroke="#A08040" stroke-width="1" rx="1" opacity="0.6"/>
    <line x1="2" y1="2" x2="38" y2="38" stroke="#A08040" stroke-width="0.5"/>
    <line x1="38" y1="2" x2="2" y2="38" stroke="#A08040" stroke-width="0.5"/>
  `);
}

// Ramp build piece
function makeRampSVG() {
  return svgWrap(40, 40, `
    <polygon points="2,38 38,38 38,2" fill="#C4A060" stroke="#8B6914" stroke-width="2"/>
    <line x1="10" y1="38" x2="38" y2="10" stroke="#8B6914" stroke-width="1"/>
    <line x1="20" y1="38" x2="38" y2="20" stroke="#8B6914" stroke-width="1"/>
  `);
}

// Loot item (generic glow)
function makeLootSVG(color = "#00FF00") {
  return svgWrap(16, 16, `
    <rect x="2" y="2" width="12" height="12" fill="${color}" stroke="#FFF" stroke-width="1" rx="2" opacity="0.9"/>
    <rect x="4" y="4" width="8" height="8" fill="#FFF" opacity="0.3" rx="1"/>
  `);
}

// Tree (map object)
function makeTreeSVG() {
  return svgWrap(24, 24, `
    <circle cx="12" cy="10" r="9" fill="#228B22" stroke="#145214" stroke-width="1.5"/>
    <circle cx="12" cy="12" r="3" fill="#145214" opacity="0.3"/>
  `);
}

// Rock
function makeRockSVG() {
  return svgWrap(20, 16, `
    <ellipse cx="10" cy="10" rx="9" ry="6" fill="#888" stroke="#555" stroke-width="1.5"/>
    <ellipse cx="8" cy="8" rx="3" ry="2" fill="#AAA" opacity="0.4"/>
  `);
}

// Bush
function makeBushSVG() {
  return svgWrap(20, 16, `
    <ellipse cx="10" cy="10" rx="9" ry="6" fill="#3A7D3A" stroke="#2A5D2A" stroke-width="1"/>
    <ellipse cx="7" cy="8" rx="4" ry="3" fill="#4A9D4A" opacity="0.6"/>
  `);
}

// Chest
function makeChestSVG() {
  return svgWrap(18, 14, `
    <rect x="1" y="3" width="16" height="10" fill="#DAA520" stroke="#8B6914" stroke-width="1.5" rx="2"/>
    <rect x="1" y="3" width="16" height="5" fill="#C4941E" stroke="#8B6914" stroke-width="1" rx="2"/>
    <rect x="7" y="6" width="4" height="3" fill="#FFD700" stroke="#8B6914" stroke-width="0.5" rx="0.5"/>
  `);
}

// Storm circle overlay — drawn via pen, no sprite needed

// Crosshair
function makeCrosshairSVG() {
  return svgWrap(24, 24, `
    <circle cx="12" cy="12" r="8" fill="none" stroke="#FFF" stroke-width="1.5" opacity="0.8"/>
    <line x1="12" y1="2" x2="12" y2="8" stroke="#FFF" stroke-width="1.5" opacity="0.8"/>
    <line x1="12" y1="16" x2="12" y2="22" stroke="#FFF" stroke-width="1.5" opacity="0.8"/>
    <line x1="2" y1="12" x2="8" y2="12" stroke="#FFF" stroke-width="1.5" opacity="0.8"/>
    <line x1="16" y1="12" x2="22" y2="12" stroke="#FFF" stroke-width="1.5" opacity="0.8"/>
  `);
}

// HUD elements will be drawn with pen extension

// Building preview ghost
function makeBuildPreviewSVG() {
  return svgWrap(40, 40, `
    <rect x="2" y="2" width="36" height="36" fill="#66AAFF" stroke="#3388DD" stroke-width="2" rx="2" opacity="0.4"/>
  `);
}

// Supply drop
function makeSupplyDropSVG() {
  return svgWrap(24, 24, `
    <rect x="4" y="8" width="16" height="14" fill="#4488FF" stroke="#2255AA" stroke-width="1.5" rx="2"/>
    <polygon points="12,2 4,8 20,8" fill="#6699FF" stroke="#2255AA" stroke-width="1"/>
    <line x1="12" y1="10" x2="12" y2="20" stroke="#FFF" stroke-width="1.5"/>
    <line x1="8" y1="15" x2="16" y2="15" stroke="#FFF" stroke-width="1.5"/>
  `);
}

// Rarity colors
const RARITY_COLORS = {
  common: "#B0B0B0",
  uncommon: "#30C030",
  rare: "#3080FF",
  epic: "#B040FF",
  legendary: "#FF8C00",
};

// ============================================================
// Generate PNG costumes from SVG (using canvas)
// Since .sb3 uses md5ext for assets, we'll store SVGs directly
// TurboWarp supports SVG costumes natively
// ============================================================

const md5 = require("crypto");
function hashContent(content) {
  return md5.createHash("md5").update(content).digest("hex");
}

function makeAsset(content, ext = "svg") {
  const hash = hashContent(content);
  return { data: content, fileName: `${hash}.${ext}`, md5ext: `${hash}.${ext}` };
}

// ============================================================
// Scratch Block Builder Helpers
// ============================================================

let blockIdCounter = 0;
function bid() { return `b${blockIdCounter++}`; }

// Build a minimal block
function block(opcode, fields = {}, inputs = {}, extra = {}) {
  return {
    opcode,
    next: null,
    parent: null,
    inputs,
    fields,
    shadow: false,
    topLevel: false,
    ...extra,
  };
}

// Number input
function numInput(value) {
  return [1, [4, String(value)]];
}
// String input
function strInput(value) {
  return [1, [10, String(value)]];
}
// Variable reporter as input
function varInput(name, id) {
  return [3, [12, name, id], [10, ""]];
}
// Block reference input
function blockInput(blockId) {
  return [2, blockId];
}
// Substack (C-block body)
function substack(blockId) {
  return [2, blockId];
}

// Chain blocks together and return { blocks, firstId, lastId }
function chainBlocks(blockList) {
  const blocks = {};
  let firstId = null;
  let prevId = null;
  for (const [opcode, fields, inputs, extra] of blockList) {
    const id = bid();
    blocks[id] = block(opcode, fields, inputs, extra);
    if (!firstId) {
      firstId = id;
      blocks[id].topLevel = true;
      blocks[id].x = 50;
      blocks[id].y = 50;
    }
    if (prevId) {
      blocks[prevId].next = id;
      blocks[id].parent = prevId;
    }
    prevId = id;
  }
  return { blocks, firstId, lastId: prevId };
}

// ============================================================
// Since Scratch block JSON is extremely verbose and complex,
// we'll use a hybrid approach: generate the project.json with
// sprites that use custom extension blocks + pen + standard blocks.
//
// For a full battle royale, we need extensive scripting.
// We'll generate it as a complete project.json.
// ============================================================

function generateProject() {
  const assets = [];

  // Generate all SVG assets
  const playerSvg = makePlayerSVG("#3B82F6");
  const playerAsset = makeAsset(playerSvg);
  assets.push(playerAsset);

  const enemySvg = makeEnemyPlayerSVG();
  const enemyAsset = makeAsset(enemySvg);
  assets.push(enemyAsset);

  const bulletSvg = makeBulletSVG();
  const bulletAsset = makeAsset(bulletSvg);
  assets.push(bulletAsset);

  const wallSvg = makeWallSVG();
  const wallAsset = makeAsset(wallSvg);
  assets.push(wallAsset);

  const floorSvg = makeFloorSVG();
  const floorAsset = makeAsset(floorSvg);
  assets.push(floorAsset);

  const rampSvg = makeRampSVG();
  const rampAsset = makeAsset(rampSvg);
  assets.push(rampAsset);

  const treeSvg = makeTreeSVG();
  const treeAsset = makeAsset(treeSvg);
  assets.push(treeAsset);

  const rockSvg = makeRockSVG();
  const rockAsset = makeAsset(rockSvg);
  assets.push(rockAsset);

  const bushSvg = makeBushSVG();
  const bushAsset = makeAsset(bushSvg);
  assets.push(bushAsset);

  const chestSvg = makeChestSVG();
  const chestAsset = makeAsset(chestSvg);
  assets.push(chestAsset);

  const crosshairSvg = makeCrosshairSVG();
  const crosshairAsset = makeAsset(crosshairSvg);
  assets.push(crosshairAsset);

  const buildPreviewSvg = makeBuildPreviewSVG();
  const buildPreviewAsset = makeAsset(buildPreviewSvg);
  assets.push(buildPreviewAsset);

  const supplyDropSvg = makeSupplyDropSVG();
  const supplyDropAsset = makeAsset(supplyDropSvg);
  assets.push(supplyDropAsset);

  // Loot variants
  const lootAssets = {};
  for (const [rarity, color] of Object.entries(RARITY_COLORS)) {
    const svg = makeLootSVG(color);
    const a = makeAsset(svg);
    lootAssets[rarity] = a;
    assets.push(a);
  }

  // Blank costume for pen-only sprites
  const blankSvg = svgWrap(1, 1, "");
  const blankAsset = makeAsset(blankSvg);
  assets.push(blankAsset);

  // Simple green backdrop representing the island
  const backdropSvg = svgWrap(STAGE_W, STAGE_H, `
    <defs>
      <radialGradient id="g1" cx="50%" cy="50%" r="60%">
        <stop offset="0%" style="stop-color:#4A8C3F"/>
        <stop offset="70%" style="stop-color:#3A7030"/>
        <stop offset="100%" style="stop-color:#2060A0"/>
      </radialGradient>
    </defs>
    <rect width="${STAGE_W}" height="${STAGE_H}" fill="url(#g1)"/>
    <text x="320" y="30" text-anchor="middle" fill="rgba(255,255,255,0.15)" font-size="20" font-family="sans-serif">SCRATCHNITE</text>
  `);
  const backdropAsset = makeAsset(backdropSvg);
  assets.push(backdropAsset);

  // ============================================================
  // Build the project.json
  // ============================================================

  // Variable IDs
  const vars = {
    // Player state
    myX: ["myX", "v_myX"], myY: ["myY", "v_myY"],
    myRotation: ["myRotation", "v_myRot"],
    myHP: ["myHP", "v_myHP"], myShield: ["myShield", "v_myShield"],
    mySpeed: ["mySpeed", "v_mySpeed"],
    myWeapon: ["myWeapon", "v_myWeapon"],
    myWeaponSlot: ["myWeaponSlot", "v_myWSlot"],
    myAmmo: ["myAmmo", "v_myAmmo"],
    myMaterials: ["myMaterials", "v_myMats"],
    myWood: ["myWood", "v_myWood"],
    myBrick: ["myBrick", "v_myBrick"],
    myMetal: ["myMetal", "v_myMetal"],
    myKills: ["myKills", "v_myKills"],
    alive: ["alive", "v_alive"],
    // Camera
    camX: ["camX", "v_camX"], camY: ["camY", "v_camY"],
    // Game state
    gameState: ["gameState", "v_gameState"],
    stormX: ["stormX", "v_stormX"], stormY: ["stormY", "v_stormY"],
    stormRadius: ["stormRadius", "v_stormRad"],
    stormPhase: ["stormPhase", "v_stormPhase"],
    playersAlive: ["playersAlive", "v_pAlive"],
    // Bus
    busX: ["busX", "v_busX"], busY: ["busY", "v_busY"],
    busProgress: ["busProgress", "v_busProg"],
    onBus: ["onBus", "v_onBus"],
    dropping: ["dropping", "v_dropping"],
    // Build mode
    buildMode: ["buildMode", "v_buildMode"],
    buildType: ["buildType", "v_buildType"],
    // Inventory (5 slots)
    slot1: ["slot1", "v_s1"], slot2: ["slot2", "v_s2"],
    slot3: ["slot3", "v_s3"], slot4: ["slot4", "v_s4"],
    slot5: ["slot5", "v_s5"],
    selectedSlot: ["selectedSlot", "v_selSlot"],
    // Shooting
    canShoot: ["canShoot", "v_canShoot"],
    shootCooldown: ["shootCooldown", "v_shootCD"],
    // HUD
    showMap: ["showMap", "v_showMap"],
    // Minimap
    minimapOpen: ["minimapOpen", "v_minimap"],
    // Connection
    serverURL: ["serverURL", "v_serverURL"],
    roomCode: ["roomCode", "v_roomCode"],
    playerName: ["playerName", "v_playerName"],
    connected: ["connected", "v_connected"],
    // Misc
    tempVar: ["tempVar", "v_temp"],
    tempVar2: ["tempVar2", "v_temp2"],
    mouseWorldX: ["mouseWorldX", "v_mwX"],
    mouseWorldY: ["mouseWorldY", "v_mwY"],
    fps: ["fps", "v_fps"],
    lastTime: ["lastTime", "v_lastTime"],
    deltaTime: ["deltaTime", "v_dt"],
  };

  // List IDs
  const lists = {
    // Other players parallel lists
    playerIDs: ["playerIDs", "l_pIDs"],
    playerXs: ["playerXs", "l_pXs"],
    playerYs: ["playerYs", "l_pYs"],
    playerRots: ["playerRots", "l_pRots"],
    playerHPs: ["playerHPs", "l_pHPs"],
    playerNames: ["playerNames", "l_pNames"],
    playerAlive: ["playerAlive", "l_pAlive"],
    playerWeapons: ["playerWeapons", "l_pWeapons"],
    // Loot on ground
    lootIDs: ["lootIDs", "l_lIDs"],
    lootTypes: ["lootTypes", "l_lTypes"],
    lootXs: ["lootXs", "l_lXs"],
    lootYs: ["lootYs", "l_lYs"],
    lootRarities: ["lootRarities", "l_lRars"],
    // Build pieces
    buildIDs: ["buildIDs", "l_bIDs"],
    buildTypes: ["buildTypes", "l_bTypes"],
    buildXs: ["buildXs", "l_bXs"],
    buildYs: ["buildYs", "l_bYs"],
    buildHPs: ["buildHPs", "l_bHPs"],
    // Inventory details
    invTypes: ["invTypes", "l_invT"],
    invRarities: ["invRarities", "l_invR"],
    invAmmos: ["invAmmos", "l_invA"],
    // Kill feed
    killFeed: ["killFeed", "l_kf"],
    killFeedTimers: ["killFeedTimers", "l_kft"],
    // Map POI names for minimap
    poiNames: ["poiNames", "l_poi"],
    poiXs: ["poiXs", "l_poiX"],
    poiYs: ["poiYs", "l_poiY"],
  };

  // Build stage variables object
  const stageVars = {};
  for (const [key, [name, id]] of Object.entries(vars)) {
    let defaultVal = "0";
    if (name === "alive") defaultVal = "1";
    if (name === "myHP") defaultVal = "100";
    if (name === "mySpeed") defaultVal = "3";
    if (name === "myWeapon") defaultVal = "pickaxe";
    if (name === "selectedSlot") defaultVal = "1";
    if (name === "canShoot") defaultVal = "1";
    if (name === "gameState") defaultVal = "menu";
    if (name === "buildType") defaultVal = "wall";
    if (name === "serverURL") defaultVal = "ws://localhost:3000";
    if (name === "playerName") defaultVal = "Player";
    if (name === "stormRadius") defaultVal = "2000";
    if (name === "onBus") defaultVal = "0";
    stageVars[id] = [name, defaultVal];
  }

  const stageLists = {};
  for (const [key, [name, id]] of Object.entries(lists)) {
    stageLists[id] = [name, []];
  }

  // ============================================================
  // The project uses TurboWarp's custom extension for multiplayer
  // and the Pen extension for rendering the game world.
  //
  // Since Scratch block JSON is prohibitively verbose to generate
  // procedurally at this scale (tens of thousands of lines),
  // we'll create the project with sprites that have comments
  // explaining the logic, and use a compact custom block approach.
  //
  // The ACTUAL game logic will be in a companion HTML file that
  // loads the .sb3 and injects the extension, which is the
  // standard TurboWarp workflow.
  // ============================================================

  const project = {
    targets: [
      // ========== STAGE ==========
      {
        isStage: true,
        name: "Stage",
        variables: stageVars,
        lists: stageLists,
        broadcasts: {
          "bc_gameStart": "Game Start",
          "bc_gameEnd": "Game End",
          "bc_shoot": "Shoot",
          "bc_hit": "Hit",
          "bc_build": "Build",
          "bc_drop": "Drop From Bus",
          "bc_landed": "Landed",
          "bc_stormUpdate": "Storm Update",
          "bc_drawHUD": "Draw HUD",
          "bc_drawWorld": "Draw World",
          "bc_tick": "Tick",
          "bc_elimination": "Elimination",
          "bc_connect": "Connect",
          "bc_disconnect": "Disconnect",
          "bc_lootPickup": "Loot Pickup",
        },
        blocks: {},
        comments: {},
        currentCostume: 0,
        costumes: [
          {
            name: "island",
            assetId: backdropAsset.md5ext.split(".")[0],
            md5ext: backdropAsset.md5ext,
            dataFormat: "svg",
            rotationCenterX: STAGE_W / 2,
            rotationCenterY: STAGE_H / 2,
          },
        ],
        sounds: [],
        volume: 100,
        layerOrder: 0,
        tempo: 60,
        videoTransparency: 50,
        videoState: "off",
        textToSpeechLanguage: null,
      },

      // ========== GAME CONTROLLER (invisible sprite, all logic) ==========
      {
        isStage: false,
        name: "GameController",
        variables: {},
        lists: {},
        broadcasts: {},
        blocks: {},
        comments: {
          "c1": {
            blockId: null, x: 50, y: 50, width: 400, height: 200, minimized: false,
            text: "SCRATCHNITE GAME CONTROLLER\n\nThis sprite handles all game logic via the ScratchNite Multiplayer extension and Pen rendering.\n\nKey bindings:\nWASD/Arrows = Move\nMouse = Aim\nClick = Shoot/Use\nQ/E = Switch weapons\n1-5 = Weapon slots\nB = Toggle build mode\nF = Cycle build type\nG = Pick up loot\nM = Toggle map\nTab = Scoreboard\nSpace = Jump from bus"
          }
        },
        currentCostume: 0,
        costumes: [
          {
            name: "blank",
            assetId: blankAsset.md5ext.split(".")[0],
            md5ext: blankAsset.md5ext,
            dataFormat: "svg",
            rotationCenterX: 0,
            rotationCenterY: 0,
          },
        ],
        sounds: [],
        volume: 100,
        visible: false,
        x: 0, y: 0,
        size: 100,
        direction: 90,
        draggable: false,
        rotationStyle: "all around",
        layerOrder: 1,
      },

      // ========== PLAYER SPRITE ==========
      {
        isStage: false,
        name: "Player",
        variables: {},
        lists: {},
        broadcasts: {},
        blocks: {},
        comments: {},
        currentCostume: 0,
        costumes: [
          {
            name: "player",
            assetId: playerAsset.md5ext.split(".")[0],
            md5ext: playerAsset.md5ext,
            dataFormat: "svg",
            rotationCenterX: 16,
            rotationCenterY: 16,
          },
        ],
        sounds: [],
        volume: 100,
        visible: true,
        x: 0, y: 0,
        size: 100,
        direction: 90,
        draggable: false,
        rotationStyle: "all around",
        layerOrder: 5,
      },

      // ========== OTHER PLAYERS (clone-based) ==========
      {
        isStage: false,
        name: "OtherPlayer",
        variables: {
          "v_opIdx": ["_idx", "0"],
          "v_opId": ["_playerId", ""],
        },
        lists: {},
        broadcasts: {},
        blocks: {},
        comments: {},
        currentCostume: 0,
        costumes: [
          {
            name: "enemy",
            assetId: enemyAsset.md5ext.split(".")[0],
            md5ext: enemyAsset.md5ext,
            dataFormat: "svg",
            rotationCenterX: 16,
            rotationCenterY: 16,
          },
        ],
        sounds: [],
        volume: 100,
        visible: false,
        x: 0, y: 0,
        size: 100,
        direction: 90,
        draggable: false,
        rotationStyle: "all around",
        layerOrder: 4,
      },

      // ========== BULLET ==========
      {
        isStage: false,
        name: "Bullet",
        variables: {
          "v_bvx": ["_vx", "0"],
          "v_bvy": ["_vy", "0"],
          "v_bdmg": ["_damage", "30"],
          "v_blife": ["_life", "0"],
          "v_bowner": ["_owner", "me"],
        },
        lists: {},
        broadcasts: {},
        blocks: {},
        comments: {},
        currentCostume: 0,
        costumes: [
          {
            name: "bullet",
            assetId: bulletAsset.md5ext.split(".")[0],
            md5ext: bulletAsset.md5ext,
            dataFormat: "svg",
            rotationCenterX: 4,
            rotationCenterY: 4,
          },
        ],
        sounds: [],
        volume: 100,
        visible: false,
        x: 0, y: 0,
        size: 100,
        direction: 90,
        draggable: false,
        rotationStyle: "all around",
        layerOrder: 6,
      },

      // ========== LOOT ITEM (clone-based) ==========
      {
        isStage: false,
        name: "LootItem",
        variables: {
          "v_liIdx": ["_lootIdx", "0"],
          "v_liId": ["_lootId", ""],
        },
        lists: {},
        broadcasts: {},
        blocks: {},
        comments: {},
        currentCostume: 0,
        costumes: [
          { name: "common", assetId: lootAssets.common.md5ext.split(".")[0], md5ext: lootAssets.common.md5ext, dataFormat: "svg", rotationCenterX: 8, rotationCenterY: 8 },
          { name: "uncommon", assetId: lootAssets.uncommon.md5ext.split(".")[0], md5ext: lootAssets.uncommon.md5ext, dataFormat: "svg", rotationCenterX: 8, rotationCenterY: 8 },
          { name: "rare", assetId: lootAssets.rare.md5ext.split(".")[0], md5ext: lootAssets.rare.md5ext, dataFormat: "svg", rotationCenterX: 8, rotationCenterY: 8 },
          { name: "epic", assetId: lootAssets.epic.md5ext.split(".")[0], md5ext: lootAssets.epic.md5ext, dataFormat: "svg", rotationCenterX: 8, rotationCenterY: 8 },
          { name: "legendary", assetId: lootAssets.legendary.md5ext.split(".")[0], md5ext: lootAssets.legendary.md5ext, dataFormat: "svg", rotationCenterX: 8, rotationCenterY: 8 },
        ],
        sounds: [],
        volume: 100,
        visible: false,
        x: 0, y: 0,
        size: 100,
        direction: 90,
        draggable: false,
        rotationStyle: "don't rotate",
        layerOrder: 3,
      },

      // ========== BUILD PIECE (clone-based) ==========
      {
        isStage: false,
        name: "BuildPiece",
        variables: {
          "v_bpIdx": ["_buildIdx", "0"],
          "v_bpId": ["_buildId", ""],
        },
        lists: {},
        broadcasts: {},
        blocks: {},
        comments: {},
        currentCostume: 0,
        costumes: [
          { name: "wall", assetId: wallAsset.md5ext.split(".")[0], md5ext: wallAsset.md5ext, dataFormat: "svg", rotationCenterX: 20, rotationCenterY: 20 },
          { name: "floor", assetId: floorAsset.md5ext.split(".")[0], md5ext: floorAsset.md5ext, dataFormat: "svg", rotationCenterX: 20, rotationCenterY: 20 },
          { name: "ramp", assetId: rampAsset.md5ext.split(".")[0], md5ext: rampAsset.md5ext, dataFormat: "svg", rotationCenterX: 20, rotationCenterY: 20 },
        ],
        sounds: [],
        volume: 100,
        visible: false,
        x: 0, y: 0,
        size: 100,
        direction: 90,
        draggable: false,
        rotationStyle: "all around",
        layerOrder: 2,
      },

      // ========== MAP OBJECTS (trees, rocks, etc - clone based) ==========
      {
        isStage: false,
        name: "MapObject",
        variables: {
          "v_moType": ["_objType", "tree"],
          "v_moX": ["_objX", "0"],
          "v_moY": ["_objY", "0"],
          "v_moHP": ["_objHP", "100"],
        },
        lists: {},
        broadcasts: {},
        blocks: {},
        comments: {},
        currentCostume: 0,
        costumes: [
          { name: "tree", assetId: treeAsset.md5ext.split(".")[0], md5ext: treeAsset.md5ext, dataFormat: "svg", rotationCenterX: 12, rotationCenterY: 12 },
          { name: "rock", assetId: rockAsset.md5ext.split(".")[0], md5ext: rockAsset.md5ext, dataFormat: "svg", rotationCenterX: 10, rotationCenterY: 8 },
          { name: "bush", assetId: bushAsset.md5ext.split(".")[0], md5ext: bushAsset.md5ext, dataFormat: "svg", rotationCenterX: 10, rotationCenterY: 8 },
          { name: "chest", assetId: chestAsset.md5ext.split(".")[0], md5ext: chestAsset.md5ext, dataFormat: "svg", rotationCenterX: 9, rotationCenterY: 7 },
        ],
        sounds: [],
        volume: 100,
        visible: false,
        x: 0, y: 0,
        size: 100,
        direction: 90,
        draggable: false,
        rotationStyle: "don't rotate",
        layerOrder: 2,
      },

      // ========== HUD OVERLAY (Pen-drawn) ==========
      {
        isStage: false,
        name: "HUD",
        variables: {},
        lists: {},
        broadcasts: {},
        blocks: {},
        comments: {},
        currentCostume: 0,
        costumes: [
          { name: "blank", assetId: blankAsset.md5ext.split(".")[0], md5ext: blankAsset.md5ext, dataFormat: "svg", rotationCenterX: 0, rotationCenterY: 0 },
        ],
        sounds: [],
        volume: 100,
        visible: false,
        x: 0, y: 0,
        size: 100,
        direction: 90,
        draggable: false,
        rotationStyle: "all around",
        layerOrder: 10,
      },

      // ========== CROSSHAIR ==========
      {
        isStage: false,
        name: "Crosshair",
        variables: {},
        lists: {},
        broadcasts: {},
        blocks: {},
        comments: {},
        currentCostume: 0,
        costumes: [
          { name: "crosshair", assetId: crosshairAsset.md5ext.split(".")[0], md5ext: crosshairAsset.md5ext, dataFormat: "svg", rotationCenterX: 12, rotationCenterY: 12 },
        ],
        sounds: [],
        volume: 100,
        visible: true,
        x: 0, y: 0,
        size: 100,
        direction: 90,
        draggable: false,
        rotationStyle: "don't rotate",
        layerOrder: 11,
      },

      // ========== BUILD PREVIEW ==========
      {
        isStage: false,
        name: "BuildPreview",
        variables: {},
        lists: {},
        broadcasts: {},
        blocks: {},
        comments: {},
        currentCostume: 0,
        costumes: [
          { name: "preview", assetId: buildPreviewAsset.md5ext.split(".")[0], md5ext: buildPreviewAsset.md5ext, dataFormat: "svg", rotationCenterX: 20, rotationCenterY: 20 },
        ],
        sounds: [],
        volume: 100,
        visible: false,
        x: 0, y: 0,
        size: 100,
        direction: 90,
        draggable: false,
        rotationStyle: "all around",
        layerOrder: 7,
      },

      // ========== SUPPLY DROP ==========
      {
        isStage: false,
        name: "SupplyDrop",
        variables: {
          "v_sdX": ["_sdX", "0"],
          "v_sdY": ["_sdY", "0"],
          "v_sdOpened": ["_sdOpened", "0"],
        },
        lists: {},
        broadcasts: {},
        blocks: {},
        comments: {},
        currentCostume: 0,
        costumes: [
          { name: "supplydrop", assetId: supplyDropAsset.md5ext.split(".")[0], md5ext: supplyDropAsset.md5ext, dataFormat: "svg", rotationCenterX: 12, rotationCenterY: 12 },
        ],
        sounds: [],
        volume: 100,
        visible: false,
        x: 0, y: 0,
        size: 100,
        direction: 90,
        draggable: false,
        rotationStyle: "don't rotate",
        layerOrder: 3,
      },
    ],
    monitors: [
      // Show key variables as monitors during development
      { id: "v_myHP", mode: "default", opcode: "data_variable", params: { VARIABLE: "myHP" }, spriteName: null, value: "100", width: 0, height: 0, x: 5, y: 5, visible: true, sliderMin: 0, sliderMax: 100, isDiscrete: true },
      { id: "v_myShield", mode: "default", opcode: "data_variable", params: { VARIABLE: "myShield" }, spriteName: null, value: "0", width: 0, height: 0, x: 5, y: 25, visible: true, sliderMin: 0, sliderMax: 100, isDiscrete: true },
      { id: "v_myKills", mode: "default", opcode: "data_variable", params: { VARIABLE: "myKills" }, spriteName: null, value: "0", width: 0, height: 0, x: 5, y: 45, visible: true, sliderMin: 0, sliderMax: 100, isDiscrete: true },
      { id: "v_pAlive", mode: "default", opcode: "data_variable", params: { VARIABLE: "playersAlive" }, spriteName: null, value: "0", width: 0, height: 0, x: 540, y: 5, visible: true, sliderMin: 0, sliderMax: 100, isDiscrete: true },
      { id: "v_gameState", mode: "default", opcode: "data_variable", params: { VARIABLE: "gameState" }, spriteName: null, value: "menu", width: 0, height: 0, x: 540, y: 25, visible: true, sliderMin: 0, sliderMax: 100, isDiscrete: true },
    ],
    extensions: ["pen", "scratchniteMultiplayer"],
    meta: {
      semver: "3.0.0",
      vm: "2.3.4",
      agent: "ScratchNite Generator v1.0",
    },
  };

  return { project, assets };
}

// ============================================================
// Package as .sb3
// ============================================================
async function buildSB3() {
  const { execSync } = require("child_process");
  const { project, assets } = generateProject();

  const tmpDir = path.join(__dirname, "..", ".sb3-tmp");
  if (fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  fs.writeFileSync(path.join(tmpDir, "project.json"), JSON.stringify(project, null, 2));
  for (const asset of assets) {
    fs.writeFileSync(path.join(tmpDir, asset.fileName), asset.data);
  }

  const outputPath = path.join(__dirname, "..", "scratchnite.sb3");
  if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
  execSync(`cd "${tmpDir}" && zip -q "${outputPath}" *`);
  fs.rmSync(tmpDir, { recursive: true });
  const size = fs.statSync(outputPath).size;
  console.log(`Built scratchnite.sb3 (${size} bytes)`);
  return outputPath;
}

buildSB3().then((p) => {
  console.log("Done:", p);
}).catch((e) => {
  console.error("Error:", e);
  process.exit(1);
});
