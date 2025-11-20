import { AlarmSound } from '../types';

class AlarmAudio {
  private audioCtx: AudioContext | null = null;
  private isPlaying: boolean = false;
  private schedulerInterval: number | null = null;
  private currentSound: AlarmSound = AlarmSound.SIREN;

  public setSound(sound: AlarmSound) {
    this.currentSound = sound;
  }

  private init() {
    if (!this.audioCtx) {
      this.audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  }

  public async startAlarm() {
    this.init();
    
    if (this.audioCtx?.state === 'suspended') {
      try {
        await this.audioCtx.resume();
      } catch (e) {
        console.error("Failed to resume audio context:", e);
      }
    }

    if (this.isPlaying) return;

    this.isPlaying = true;
    
    // Start immediately
    this.scheduleBeeps();
    
    // Schedule loop
    if (this.schedulerInterval) clearInterval(this.schedulerInterval);
    this.schedulerInterval = window.setInterval(() => {
      if (this.isPlaying) {
        this.scheduleBeeps();
      }
    }, 1000); // Repeat every 1 second
  }

  private scheduleBeeps() {
    if (!this.audioCtx) return;

    const now = this.audioCtx.currentTime;
    // Add a small lookahead to prevent scheduling in the past which causes silence
    const startTime = now + 0.1; 
    
    switch (this.currentSound) {
      case AlarmSound.DIGITAL:
        this.playDigital(startTime);
        break;
      case AlarmSound.NUKE:
        this.playNuke(startTime);
        break;
      case AlarmSound.SIREN:
      default:
        this.playSiren(startTime);
        break;
    }
  }

  private playSiren(startTime: number) {
    const osc1 = this.audioCtx!.createOscillator();
    const osc2 = this.audioCtx!.createOscillator();
    const gain = this.audioCtx!.createGain();
    
    // Use Sawtooth and Square for maximum annoyance/harmonics
    osc1.type = 'sawtooth';
    osc2.type = 'square';
    
    // Frequency Sweep (Siren)
    osc1.frequency.setValueAtTime(800, startTime);
    osc1.frequency.linearRampToValueAtTime(1500, startTime + 0.1);
    osc1.frequency.linearRampToValueAtTime(800, startTime + 0.2);
    osc1.frequency.linearRampToValueAtTime(1500, startTime + 0.3);
    osc1.frequency.linearRampToValueAtTime(800, startTime + 0.4);
    
    // Dissonant lower tone
    osc2.frequency.setValueAtTime(400, startTime); 
    osc2.detune.setValueAtTime(100, startTime); 

    // Volume Envelope
    gain.gain.setValueAtTime(0, startTime);
    
    // Rapid pulsing
    gain.gain.linearRampToValueAtTime(0.8, startTime + 0.05);
    gain.gain.setValueAtTime(0.1, startTime + 0.2); 
    gain.gain.linearRampToValueAtTime(1.0, startTime + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.8);
    
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.audioCtx!.destination);
    
    osc1.start(startTime);
    osc1.stop(startTime + 0.85);
    osc2.start(startTime);
    osc2.stop(startTime + 0.85);
  }

  private playDigital(startTime: number) {
    // Classic "Beep Beep Beep"
    const osc = this.audioCtx!.createOscillator();
    const gain = this.audioCtx!.createGain();
    
    osc.type = 'square';
    osc.frequency.setValueAtTime(2500, startTime);
    
    osc.connect(gain);
    gain.connect(this.audioCtx!.destination);
    
    // Beep 1
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(0.6, startTime + 0.02);
    gain.gain.setValueAtTime(0.6, startTime + 0.1);
    gain.gain.linearRampToValueAtTime(0, startTime + 0.12);

    // Beep 2
    gain.gain.setValueAtTime(0, startTime + 0.2);
    gain.gain.linearRampToValueAtTime(0.6, startTime + 0.22);
    gain.gain.setValueAtTime(0.6, startTime + 0.3);
    gain.gain.linearRampToValueAtTime(0, startTime + 0.32);

    // Beep 3
    gain.gain.setValueAtTime(0, startTime + 0.4);
    gain.gain.linearRampToValueAtTime(0.6, startTime + 0.42);
    gain.gain.setValueAtTime(0.6, startTime + 0.5);
    gain.gain.linearRampToValueAtTime(0, startTime + 0.52);
    
    osc.start(startTime);
    osc.stop(startTime + 0.6);
  }

  private playNuke(startTime: number) {
    // Industrial / Warning - heavy distortion feel
    const osc1 = this.audioCtx!.createOscillator();
    const osc2 = this.audioCtx!.createOscillator();
    const gain = this.audioCtx!.createGain();

    osc1.type = 'sawtooth'; // Low rumble
    osc2.type = 'sawtooth'; // High interference

    // Low growl rising
    osc1.frequency.setValueAtTime(50, startTime);
    osc1.frequency.linearRampToValueAtTime(120, startTime + 0.8);

    // High dissonance descending
    osc2.frequency.setValueAtTime(1000, startTime);
    osc2.frequency.exponentialRampToValueAtTime(200, startTime + 0.8);
    
    // Add some wobble
    osc1.detune.setValueAtTime(0, startTime);
    osc1.detune.linearRampToValueAtTime(50, startTime + 0.8);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.audioCtx!.destination);

    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(1, startTime + 0.1);
    gain.gain.setValueAtTime(1, startTime + 0.6);
    gain.gain.linearRampToValueAtTime(0, startTime + 0.8);

    osc1.start(startTime);
    osc1.stop(startTime + 0.85);
    osc2.start(startTime);
    osc2.stop(startTime + 0.85);
  }

  public stopAlarm() {
    this.isPlaying = false;
    if (this.schedulerInterval) {
      clearInterval(this.schedulerInterval);
      this.schedulerInterval = null;
    }
  }

  // Unlock AudioContext (needed for iOS/Chrome autoplay policies)
  public async prime() {
    this.init();
    if (this.audioCtx?.state === 'suspended') {
      await this.audioCtx.resume();
    }
    // Play a silent buffer to physically unlock the audio thread
    const buffer = this.audioCtx!.createBuffer(1, 1, 22050);
    const source = this.audioCtx!.createBufferSource();
    source.buffer = buffer;
    source.connect(this.audioCtx!.destination);
    source.start(0);
  }

  // Single burst for testing volume
  public async testSound() {
    await this.prime();
    this.scheduleBeeps();
  }
}

export const alarmAudio = new AlarmAudio();