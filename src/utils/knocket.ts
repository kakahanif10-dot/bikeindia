interface KnocketContactWidget {
  open?: () => void;
}

declare global {
  interface Window {
    contactWidget?: KnocketContactWidget;
  }
}

const RETRY_INTERVAL_MS = 250;
const MAX_ATTEMPTS = 24;

/**
 * Opens the Knocket customer-service chat. The SDK script is loaded async from
 * index.html, so if the visitor clicks before it is ready we retry briefly.
 */
export function openKnocketChat(): void {
  const tryOpen = (attempt: number) => {
    if (typeof window.contactWidget?.open === 'function') {
      window.contactWidget.open();
      return;
    }
    if (attempt < MAX_ATTEMPTS) {
      window.setTimeout(() => tryOpen(attempt + 1), RETRY_INTERVAL_MS);
    }
  };

  tryOpen(0);
}
