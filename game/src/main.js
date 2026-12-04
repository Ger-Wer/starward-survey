// Starward Survey — main entry point.
// Bootstraps the game, runs the main loop, handles shot mode.

import { CONFIG } from './config.js';
import { createWorld, updateWorld } from './world.js';
import { createGameState, createInitialShip, startGame, updateGameState, resetGame, formatTime } from './state.js';
import { updateShipPhysics } from './physics.js';
import { initAudio, resumeAudio, setMuted, playClick, startThrustSound, stopThrustSound } from './audio.js';
import { createInputState, setupInput, processInput } from './input.js';
import { initRender, render } from './render.js';
import { parseShotMode, initShot, updateShot, getShotMode } from './shots.js';

let canvas = null;
let lastTime = 0;
let animationId = null;
let gameState = null;
let world = null;
let cleanupInput = null;
let isShotMode = false;

export function init() {
  canvas = document.getElementById('game');
  if (!canvas) {
    console.error('Canvas #game not found');
    return;
  }

  // Check for shot mode FIRST, before normal init
  isShotMode = parseShotMode();
  if (isShotMode) {
    const seed = new URLSearchParams(window.location.search).get('seed');
    console.log(`Shot mode: ${isShotMode}, seed: ${seed || CONFIG.DEFAULT_SEED}`);
    // render() needs the canvas context and HUD elements: init them first.
    initRender(canvas);
    if (initShot(canvas)) {
      // Shot mode: run a few frames to settle, then stop
      runShotLoop();
      return;
    }
  }

  // Normal game init
  initAudio();
  world = createWorld(CONFIG.DEFAULT_SEED);
  gameState = createGameState();
  // Title backdrop: show the live system (and the ship) behind the title.
  gameState.world = world;
  gameState.ship = createInitialShip();

  // Setup rendering (returns UI element rects for input)
  const uiElements = initRender(canvas);

  // Setup input
  cleanupInput = setupInput(gameState, canvas, uiElements);

  // Resume audio on first user interaction
  function onFirstInteraction() {
    resumeAudio();
    window.removeEventListener('pointerdown', onFirstInteraction);
    window.removeEventListener('keydown', onFirstInteraction);
  }
  window.addEventListener('pointerdown', onFirstInteraction);
  window.addEventListener('keydown', onFirstInteraction);

  // Start at title screen
  gameState.state = CONFIG.STATE_TITLE;

  // Begin main loop
  lastTime = performance.now();
  animationId = requestAnimationFrame(gameLoop);
}

function runShotLoop() {
  let shotLastTime = performance.now();
  function shotLoop(now) {
    const dt = Math.min(0.1, (now - shotLastTime) / 1000);
    shotLastTime = now;

    const ready = updateShot(dt);

    if (ready) {
      // Frame is ready, stop the loop
      console.log('Shot ready:', isShotMode);
      return;
    }

    requestAnimationFrame(shotLoop);
  }
  requestAnimationFrame(shotLoop);
}

function gameLoop(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000); // cap at 100ms
  lastTime = now;

  // Handle shot mode (shouldn't happen in normal mode, but safety)
  if (getShotMode()) {
    updateShot(dt);
    animationId = requestAnimationFrame(gameLoop);
    return;
  }

  // Process queued input (pause, mute, etc.)
  processInput(gameState);

  // Start game from title
  if (gameState.state === CONFIG.STATE_TITLE && gameState.input.startPressed) {
    gameState.input.startPressed = false;
    playClick();
    world = createWorld(CONFIG.DEFAULT_SEED);
    startGame(gameState, world);
  }

  // Restart from game over
  if ((gameState.state === CONFIG.STATE_VICTORY || gameState.state === CONFIG.STATE_DEFEAT) &&
      gameState.input.restartPressed) {
    gameState.input.restartPressed = false;
    playClick();
    resetGame(gameState);
  }

  // Update game logic
  if (gameState.state === CONFIG.STATE_PLAYING) {
    gameState.time = (performance.now() / 1000) - gameState.startTime - gameState.totalPausedTime;

    const input = gameState.input;
    const thrusting = input.thrustUp || input.thrustDown || input.thrustLeft || input.thrustRight;
    if (thrusting) startThrustSound();
    else stopThrustSound();
    updateWorld(world, dt);
    updateShipPhysics(gameState.ship, world, input, dt);
    updateGameState(gameState, dt, input);
  } else {
    stopThrustSound();
  }

  // Render
  render(gameState);

  // Continue loop
  animationId = requestAnimationFrame(gameLoop);
}

// Export for debugging
window.__game = {
  getState: () => gameState,
  getWorld: () => world,
  reset: () => { if (gameState) resetGame(gameState); }
};

// Auto-init when DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}