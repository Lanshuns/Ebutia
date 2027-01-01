export const isFirefoxBuild = process.env.BROWSER === 'firefox';

export const HOMEPAGE_URL = 'https://ebutia.com';

export const reviewUrl = isFirefoxBuild
  ? 'https://addons.mozilla.org/en-US/firefox/addon/ebutia/reviews/'
  : 'https://chromewebstore.google.com/detail/ebutia/hkddfhfjnkcjmonhgalhnklgldhlhabm/reviews';
