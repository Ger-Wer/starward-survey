// Starward Survey — input handling.
// Keyboard (WASD/arrows), mouse, and on-screen buttons.

import { CONFIG } from './config.js';

export function createInputState() {
  return {
    thrustUp: false,
    thrustDown: false,
    thrustLeft: false,
    thrustRight: false,
    scanHeld: false,
    pausePressed: false,
    mutePressed: false,
    helpPressed: false,
    restartPressed: false,
    startPressed: false,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false
  };
}

export function setupInput(gameState, canvas, uiElements) {
  const input = gameState.input;

  // Keyboard
  function keyDown(e) {
    const code = e.code;
    // Ignore key auto-repeat for one-shot toggles (P/M/H/R would flip twice).
    if (e.repeat && ['KeyP', 'KeyM', 'KeyH', 'KeyR'].includes(code)) return;
    // Prevent default for game keys
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
         'KeyW', 'KeyA', 'KeyS', 'KeyD',
         'KeyE', 'KeyP', 'KeyM', 'KeyH', 'KeyR', 'Enter', 'Space'].includes(code)) {
      e.preventDefault();
    }

    switch (code) {
      case 'ArrowUp': case 'KeyW': input.thrustUp = true; break;
      case 'ArrowDown': case 'KeyS': input.thrustDown = true; break;
      case 'ArrowLeft': case 'KeyA': input.thrustLeft = true; break;
      case 'ArrowRight': case 'KeyD': input.thrustRight = true; break;
      case 'KeyE': input.scanHeld = true; break;
      case 'KeyP': input.pausePressed = true; break;
      case 'KeyM': input.mutePressed = true; break;
      case 'KeyH': input.helpPressed = true; break;
      case 'KeyR': input.restartPressed = true; break;
      case 'Enter': case 'Space': input.startPressed = true; break;
    }
  }

  function keyUp(e) {
    const code = e.code;
    switch (code) {
      case 'ArrowUp': case 'KeyW': input.thrustUp = false; break;
      case 'ArrowDown': case 'KeyS': input.thrustDown = false; break;
      case 'ArrowLeft': case 'KeyA': input.thrustLeft = false; break;
      case 'ArrowRight': case 'KeyD': input.thrustRight = false; break;
      case 'KeyE': input.scanHeld = false; break;
      // One-shot flags (pause/mute/help/restart/start) are NOT cleared here:
      // a keydown+keyup inside one frame would swallow the press before the
      // game loop sees it. Each flag is consumed by its owner instead.
    }
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);

  // Mouse
  function mouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
  }

  function mouseDown(e) {
    input.mouseDown = true;
    handleUIClick(gameState, input.mouseX, input.mouseY, uiElements);
  }

  function mouseUp(e) {
    input.mouseDown = false;
  }

  canvas.addEventListener('mousemove', mouseMove);
  canvas.addEventListener('mousedown', mouseDown);
  canvas.addEventListener('mouseup', mouseUp);
  canvas.addEventListener('mouseleave', () => { input.mouseDown = false; });

  // Touch support (basic)
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    input.mouseX = touch.clientX - rect.left;
    input.mouseY = touch.clientY - rect.top;
    input.mouseDown = true;
    handleUIClick(gameState, input.mouseX, input.mouseY, uiElements);
  }, { passive: false });

  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    input.mouseX = touch.clientX - rect.left;
    input.mouseY = touch.clientY - rect.top;
  }, { passive: false });

  canvas.addEventListener('touchend', (e) => {
    input.mouseDown = false;
  });

  // Title "HOW TO PLAY" button (a plain DOM button, not canvas-hit-tested)
  document.getElementById('title-howto')?.addEventListener('click', () => {
    gameState.showHowto = true;
    playClick();
  });

  // Return cleanup function
  return () => {
    window.removeEventListener('keydown', keyDown);
    window.removeEventListener('keyup', keyUp);
    canvas.removeEventListener('mousemove', mouseMove);
    canvas.removeEventListener('mousedown', mouseDown);
    canvas.removeEventListener('mouseup', mouseUp);
    canvas.removeEventListener('touchstart', null);
    canvas.removeEventListener('touchmove', null);
    canvas.removeEventListener('touchend', null);
  };
}

function handleUIClick(gameState, x, y, uiElements) {
  const { state } = gameState;
  const { helpButton, muteButton, restartButton, howtoPanel,
          victoryRestartButton, defeatRestartButton, titleStartButton } = uiElements;

  // Help button (top-right ?)
  if (helpButton && pointInRect(x, y, helpButton)) {
    gameState.showHowto = !gameState.showHowto;
    playClick();
    return;
  }

  // Mute button
  if (muteButton && pointInRect(x, y, muteButton)) {
    gameState.muted = !gameState.muted;
    playClick();
    return;
  }

  // Restart button (during play)
  if (restartButton && pointInRect(x, y, restartButton) &&
      (state === CONFIG.STATE_PLAYING || state === CONFIG.STATE_PAUSED)) {
    import('./state.js').then(m => m.resetGame(gameState));
    playClick();
    return;
  }

  // How-to panel close (closeButton lives inside the howtoPanel rects)
  if (gameState.showHowto && howtoPanel && howtoPanel.closeButton && pointInRect(x, y, howtoPanel.closeButton)) {
    gameState.showHowto = false;
    playClick();
    return;
  }

  // Title screen start button
  if (state === CONFIG.STATE_TITLE && titleStartButton && pointInRect(x, y, titleStartButton)) {
    // Signal to main to start game
    gameState.input.startPressed = true;
    playClick();
    return;
  }

  // How-to panel start button
  if (gameState.showHowto && howtoPanel && howtoPanel.startButton &&
      pointInRect(x, y, howtoPanel.startButton)) {
    gameState.showHowto = false;
    gameState.input.startPressed = true;
    playClick();
    return;
  }

  // Victory/Defeat restart buttons
  if (state === CONFIG.STATE_VICTORY && victoryRestartButton && pointInRect(x, y, victoryRestartButton)) {
    import('./state.js').then(m => m.resetGame(gameState));
    playClick();
    return;
  }
  if (state === CONFIG.STATE_DEFEAT && defeatRestartButton && pointInRect(x, y, defeatRestartButton)) {
    import('./state.js').then(m => m.resetGame(gameState));
    playClick();
    return;
  }

  // Click on anomaly to set as target (during play)
  if (state === CONFIG.STATE_PLAYING && gameState.world && gameState.ship) {
    for (const a of gameState.world.anomalies) {
      if (a.scanned) continue;
      const dx = a.x - x;
      const dy = a.y - y;
      if (dx * dx + dy * dy < a.radius * a.radius * 2) {
        gameState.ship.targetAnomaly = a;
        playClick();
        break;
      }
    }
  }
}

function pointInRect(px, py, rect) {
  return px >= rect.x && px <= rect.x + rect.w &&
         py >= rect.y && py <= rect.y + rect.h;
}

function playClick() {
  import('./audio.js').then(m => m.playClick());
}

export function processInput(gameState) {
  const input = gameState.input;
  const { state } = gameState;

  // Pause toggle — consume the press in every state so a P tapped on the
  // title screen cannot pause the game the instant it starts.
  if (input.pausePressed) {
    if (state === CONFIG.STATE_PLAYING || state === CONFIG.STATE_PAUSED) {
      if (state === CONFIG.STATE_PLAYING) {
        gameState.previousState = CONFIG.STATE_PLAYING;
        gameState.state = CONFIG.STATE_PAUSED;
        gameState.pauseStart = performance.now() / 1000;
      } else {
        gameState.state = gameState.previousState;
        gameState.totalPausedTime += performance.now() / 1000 - gameState.pauseStart;
      }
    }
    input.pausePressed = false; // consume
  }

  // Mute toggle
  if (input.mutePressed) {
    gameState.muted = !gameState.muted;
    import('./audio.js').then(m => m.setMuted(gameState.muted));
    input.mutePressed = false;
  }

  // Help toggle
  if (input.helpPressed) {
    gameState.showHowto = !gameState.showHowto;
    input.helpPressed = false;
  }

  // Restart
  if (input.restartPressed) {
    import('./state.js').then(m => m.resetGame(gameState));
    input.restartPressed = false;
  }

  // Start game from title: main.js owns this flag — do NOT consume it here,
  // or the game could never start (processInput runs before main's check).
  // A stale Enter pressed outside the title screen is dropped here so it
  // cannot auto-start the game after a later reset.
  if (input.startPressed && state !== CONFIG.STATE_TITLE) {
    input.startPressed = false;
  }
}