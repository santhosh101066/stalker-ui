export const CURRENT_APP_VERSION = '2.7.0';
export const STORAGE_KEY = 'stalker_whats_new_version';

export function shouldShowWhatsNew(): boolean {
  try {
    const seen = localStorage.getItem(STORAGE_KEY);
    return seen !== CURRENT_APP_VERSION;
  } catch {
    return false;
  }
}
