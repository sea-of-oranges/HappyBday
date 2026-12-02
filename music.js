(() => {
  const buttons = [...document.querySelectorAll("[data-music-toggle]")];
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  const melody = [
    523.25, 659.25, 783.99, 1046.5,
    987.77, 783.99, 659.25, 783.99,
    880, 783.99, 659.25, 523.25,
    587.33, 659.25, 783.99, 1046.5
  ];
  const chords = [
    [261.63, 329.63, 392],
    [349.23, 440, 523.25],
    [392, 493.88, 587.33],
    [261.63, 329.63, 392]
  ];
  const beat = 0.32;
  const phraseDuration = melody.length * beat;
  let audioContext;
  let phraseTimer;
  let isPlaying = false;
  let isChanging = false;

  if (!buttons.length) return;

  function updateButtons(playing, label) {
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(playing));
      button.disabled = isChanging || !AudioContextConstructor;
      button.querySelector("[data-music-label]").textContent = label;
    }
  }

  function playTone(context, destination, frequency, start, duration, volume, type) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + 0.025);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope);
    envelope.connect(destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  function playPhrase(context, volume) {
    const start = context.currentTime + 0.04;
    melody.forEach((frequency, index) => {
      if (frequency) {
        playTone(context, volume, frequency, start + index * beat, beat * 0.72, 0.22, "triangle");
      }
    });

    chords.forEach((chord, index) => {
      chord.forEach((frequency, noteIndex) => {
        playTone(context, volume, frequency, start + index * beat * 4 + noteIndex * 0.045, beat * 3.2, 0.045, "sine");
      });
    });
  }

  async function startMusic(userInitiated = false) {
    if (!AudioContextConstructor) {
      updateButtons(false, "music isn't available here");
      return;
    }

    isChanging = true;
    updateButtons(false, "starting music…");

    try {
      audioContext = new AudioContextConstructor();
      const resumePromise = audioContext.resume();
      if (userInitiated) {
        await resumePromise;
      } else {
        let resumeTimeout;
        try {
          await Promise.race([
            resumePromise,
            new Promise((resolve) => {
              resumeTimeout = window.setTimeout(resolve, 800);
            })
          ]);
        } finally {
          window.clearTimeout(resumeTimeout);
        }
      }

      if (audioContext.state !== "running") {
        throw new Error("Audio context did not start.");
      }
      const volume = audioContext.createGain();
      volume.gain.value = 0.32;
      volume.connect(audioContext.destination);
      playPhrase(audioContext, volume);
      phraseTimer = window.setInterval(() => playPhrase(audioContext, volume), phraseDuration * 1000);
      isPlaying = true;
      isChanging = false;
      updateButtons(true, "pause music");
    } catch (error) {
      const autoplayBlocked = !userInitiated && audioContext?.state === "suspended";
      if (!autoplayBlocked) {
        console.error("Could not start birthday music.", error);
      }
      if (audioContext && audioContext.state !== "closed") {
        try {
          await audioContext.close();
        } catch (closeError) {
          console.error("Could not close the birthday music audio context.", closeError);
        }
      }
      audioContext = undefined;
      isChanging = false;
      updateButtons(false, autoplayBlocked ? "tap to start music" : "tap to try music");
    }
  }

  async function stopMusic() {
    isChanging = true;
    updateButtons(true, "pausing music…");
    window.clearInterval(phraseTimer);
    phraseTimer = undefined;
    try {
      if (audioContext && audioContext.state !== "closed") {
        await audioContext.close();
      }
      audioContext = undefined;
      isPlaying = false;
      isChanging = false;
      updateButtons(false, "play a little tune");
    } catch (error) {
      console.error("Could not stop birthday music.", error);
      isChanging = false;
      updateButtons(isPlaying, isPlaying ? "pause music" : "play a little tune");
    }
  }

  for (const button of buttons) {
    button.addEventListener("click", () => {
      if (isChanging) return;
      if (isPlaying) {
        void stopMusic();
      } else {
        void startMusic(true);
      }
    });
  }

  if (AudioContextConstructor) {
    void startMusic();
  } else {
    updateButtons(false, "music isn't available here");
  }
})();
