const { withBotId } = require('botid/next/config');
const siteConfig = require('./siteconfig.json');

// Photos have ready-made copies on the Bunny CDN at these widths; lib/images/ResizedCopies.js builds their URLs.
const [smallestWidth, ...largerWidths] = siteConfig.images.resizedWidths;

module.exports = withBotId({
  reactStrictMode: true,
  images: {
    // Offer only widths that have copies: any other would 404 and fall back to the full-size original.
    imageSizes: [smallestWidth],
    deviceSizes: largerWidths,
  },
  async redirects() {
    return [
      {
        source: '/home/archive/:path*',
        destination: '/archive/:path*',
        permanent: true
      },
      {
        source: '/home/:path*',
        destination: '/',
        permanent: true
      }
    ]
  }
});
