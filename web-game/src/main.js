/**
 * Entry point: loads extracted SWF vector/bitmap/audio assets and boots the 30fps game loop.
 */

import { SwfLibrary } from './swfRenderer.js';
import { AudioManager } from './audio.js';
import { InputManager } from './input.js';
import { Game } from './game.js';

const loadingEl = document.getElementById('loading-overlay');
const loadingText = document.getElementById('loading-text');
const canvas = document.getElementById('game-canvas');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');
const btnMute = document.getElementById('btn-mute');
const btnFullscreen = document.getElementById('btn-fullscreen');
const stageWrap = document.getElementById('stage-wrap');

async function boot() {
  try {
    loadingText.textContent = '正在加载反编译的矢量美术与位图资源...';
    const lib = await SwfLibrary.load('./assets');

    loadingText.textContent = '正在初始化原生音频与游戏引擎...';
    const audio = new AudioManager(lib, './assets/audio');
    const input = new InputManager();
    const game = new Game(canvas, lib, audio, input);

    // Expose for debugging/testing
    window.__GAME__ = game;

    // Clicking canvas starts game from title/ending/gameover
    canvas.addEventListener('click', () => {
      audio.unlock();
      if (game.mode === 'title' || game.mode === 'ending' || game.mode === 'gameover') {
        game.startNewGame();
      }
    });

    btnRestart.addEventListener('click', () => {
      game.startNewGame();
      canvas.focus();
    });

    btnPause.addEventListener('click', () => {
      if (game.mode === 'playing') {
        game.mode = 'paused';
        btnPause.textContent = '继续';
      } else if (game.mode === 'paused') {
        game.mode = 'playing';
        btnPause.textContent = '暂停';
      }
    });

    btnMute.addEventListener('click', () => {
      audio.unlock();
      const muted = audio.toggleMute();
      btnMute.textContent = muted ? '取消静音' : '静音';
    });

    btnFullscreen.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        stageWrap.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });

    loadingEl.classList.add('hidden');

    // Fixed-timestep 30fps loop (matching authentic SWF 30fps)
    const STEP_MS = 1000 / 30;
    let lastTime = performance.now();
    let acc = 0;

    function loop(now) {
      const dt = Math.min(100, now - lastTime);
      lastTime = now;
      acc += dt;

      while (acc >= STEP_MS) {
        game.tick();
        acc -= STEP_MS;
      }

      game.render();
      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  } catch (err) {
    console.error(err);
    loadingText.textContent = `加载失败: ${err.message} (请通过本地 HTTP 服务打开)`;
  }
}

boot();
