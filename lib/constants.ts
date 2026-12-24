export const EXPIRY_OPTIONS = [
  { label: "1 Hour", value: 60, description: "Quick chat" },
  { label: "24 Hours", value: 1440, description: "Day-long collaboration" },
  { label: "7 Days", value: 10080, description: "Extended project" },
] as const;

export const MAX_FILE_SIZE = 200 * 1024 * 1024; // 200MB
export const MAX_MESSAGE_LENGTH = 4000;

export const UPLOAD_URL_TTL_SECONDS = 900;
export const DOWNLOAD_URL_TTL_SECONDS = 300;
export const SYNC_INTERVAL_MS = 1500;
export const SYNC_HIDDEN_INTERVAL_MS = 10_000;
export const PRESENCE_TTL_MS = 45_000;
export const TYPING_TTL_MS = 4000;

export const SHARE_EXPIRY_DAYS = 7;
export const MAX_VOICE_DURATION_MS = 5 * 60 * 1000;
