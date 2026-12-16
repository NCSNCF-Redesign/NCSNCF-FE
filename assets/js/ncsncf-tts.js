(function () {
  'use strict';

  function initPageTts() {
    const toggleBtn = document.getElementById('ncsTtsToggleBtn');
    const toggleLabel = document.getElementById('ncsTtsToggleLabel');
    const stopBtn = document.getElementById('ncsTtsStopBtn');
    const speedBtn = document.getElementById('ncsTtsSpeedBtn');
    const statusEl = document.getElementById('ncsTtsStatus');

    if (!toggleBtn || !toggleLabel || !stopBtn || !speedBtn) return;

    if (!('speechSynthesis' in window)) {
      const bar = toggleBtn.closest('.ncs-tts-bar');
      if (bar) bar.hidden = true;
      return;
    }

    let isReading = false;
    let isPaused = false;
    let slowerMode = false;
    let chunks = [];
    let chunkIndex = 0;

    function getReadableText() {
      const main = document.getElementById('main-content') || document.querySelector('main') || document.body;
      const clone = main.cloneNode(true);
      clone.querySelectorAll(
        'script, style, noscript, svg, .ncs-tts-bar, .ncsncf-footer, #inline-admin-bar, .sr-only, [hidden], [aria-hidden="true"], dialog, .ncs-cal-preview'
      ).forEach((el) => el.remove());

      const raw = (clone.textContent || '')
        .replace(/\s+/g, ' ')
        .trim();
      return raw;
    }

    function splitIntoChunks(text) {
      if (!text) return [];
      const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];
      const out = [];
      let current = '';
      sentences.forEach((sentence) => {
        const clean = sentence.trim();
        if (!clean) return;
        if ((current + ' ' + clean).trim().length > 260) {
          if (current) out.push(current.trim());
          current = clean;
        } else {
          current = current ? `${current} ${clean}` : clean;
        }
      });
      if (current) out.push(current.trim());
      return out;
    }

    function updateUi(stateText) {
      toggleBtn.setAttribute('aria-pressed', String(isReading && !isPaused));
      if (!isReading) {
        toggleLabel.textContent = 'Listen to this page';
        stopBtn.hidden = true;
      } else if (isPaused) {
        toggleLabel.textContent = 'Resume listening';
        stopBtn.hidden = false;
      } else {
        toggleLabel.textContent = 'Pause listening';
        stopBtn.hidden = false;
      }
      if (statusEl && stateText !== undefined) {
        statusEl.textContent = stateText;
      }
    }

    function stopReading(announce = true) {
      isReading = false;
      isPaused = false;
      chunks = [];
      chunkIndex = 0;
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
      updateUi(announce ? 'Reading stopped.' : '');
    }

    function getRate() {
      if (slowerMode) return 0.82;
      try {
        const saved = window.SitePreferences?.getTTSSettings?.();
        if (saved && typeof saved.rate === 'number' && saved.rate >= 0.5 && saved.rate <= 2) {
          return saved.rate;
        }
      } catch (_) {}
      return 1.0;
    }

    function speakNextChunk() {
      if (!isReading || chunkIndex >= chunks.length) {
        isReading = false;
        isPaused = false;
        updateUi('Finished reading page.');
        return;
      }

      const utterance = new SpeechSynthesisUtterance(chunks[chunkIndex]);
      utterance.rate = getRate();

      try {
        const saved = window.SitePreferences?.getTTSSettings?.();
        if (saved) {
          if (typeof saved.pitch === 'number') utterance.pitch = saved.pitch;
          if (typeof saved.volume === 'number') utterance.volume = saved.volume;
          if (saved.voice) {
            const match = window.speechSynthesis.getVoices().find((v) => v.name === saved.voice);
            if (match) utterance.voice = match;
          }
        }
      } catch (_) {}

      utterance.onend = () => {
        if (!isReading) return;
        chunkIndex += 1;
        speakNextChunk();
      };

      utterance.onerror = () => {
        if (!isReading) return;
        stopReading(false);
      };

      window.speechSynthesis.speak(utterance);
    }

    function startReading() {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}

      const text = getReadableText();
      chunks = splitIntoChunks(text);
      if (chunks.length === 0) {
        updateUi('Nothing to read on this page.');
        return;
      }

      isReading = true;
      isPaused = false;
      chunkIndex = 0;
      updateUi('Reading page aloud...');
      speakNextChunk();
    }

    toggleBtn.addEventListener('click', () => {
      if (!isReading) {
        startReading();
      } else if (isPaused) {
        try {
          window.speechSynthesis.resume();
          isPaused = false;
          updateUi('Resumed reading.');
        } catch (_) {
          startReading();
        }
      } else {
        try {
          window.speechSynthesis.pause();
          isPaused = true;
          updateUi('Reading paused.');
        } catch (_) {
          stopReading(true);
        }
      }
    });

    stopBtn.addEventListener('click', () => stopReading(true));

    speedBtn.addEventListener('click', () => {
      slowerMode = !slowerMode;
      speedBtn.setAttribute('aria-pressed', String(slowerMode));
      speedBtn.textContent = slowerMode ? 'Speed: Slower' : 'Speed: Normal';
      if (isReading && !isPaused) {
        try {
          window.speechSynthesis.cancel();
          speakNextChunk();
        } catch (_) {}
      }
    });

    window.addEventListener('beforeunload', () => {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPageTts);
  } else {
    initPageTts();
  }
})();
