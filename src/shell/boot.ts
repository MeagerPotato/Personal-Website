// The one script every page loads. It must stay tiny: the galaxy comes after it, through import(),
// and only where mode.inline.js found that it can run.
import { ANALYTICS_HOST, ANALYTICS_TOKEN } from '../config/analytics';
import { startAnalytics } from './analytics';

// A visit is a visit. It does nothing without a token, off the real site, or for a visitor who asks
// not to be tracked (see analytics.ts).
startAnalytics({
  token: ANALYTICS_TOKEN,
  countedHost: ANALYTICS_HOST,
  hostname: location.hostname,
  privacy: {
    globalPrivacyControl: (navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl,
    doNotTrack: navigator.doNotTrack,
  },
});

document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLElement>('[data-copy]');
  if (!button) return;
  navigator.clipboard.writeText(button.dataset.copy ?? '').then(
    () => (button.textContent = 'Copied'),
    () => (button.textContent = 'Select it above to copy'),
  );
});

const root = document.documentElement;
if (root.dataset.view !== 'plain') {
  import(/* @vite-ignore */ __GALAXY__)
    .then((galaxy: { default: Promise<void> }) => galaxy.default)
    .catch((error: unknown) => {
      // No galaxy on this device after all: the same words, as an ordinary page.
      console.warn(error);
      root.dataset.view = 'plain';
      for (const part of document.querySelectorAll('[inert]')) part.removeAttribute('inert');
    });
}
