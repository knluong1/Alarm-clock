export enum AppState {
  IDLE = 'IDLE',           // Selecting time
  ARMED = 'ARMED',         // Waiting for alarm
  RINGING = 'RINGING',     // Alarm is sounding
  SNOOZED = 'SNOOZED',     // Temporarily muted (30s)
  CAMERA = 'CAMERA',       // Taking a photo
  VERIFYING = 'VERIFYING', // Checking with Gemini
  SUCCESS = 'SUCCESS'      // Alarm turned off successfully
}

export enum AlarmSound {
  SIREN = 'SIREN',
  DIGITAL = 'DIGITAL',
  NUKE = 'NUKE'
}

export interface VerificationResult {
  verified: boolean;
  message: string;
}

export const SNOOZE_DURATION_MS = 30 * 1000; // 30 seconds