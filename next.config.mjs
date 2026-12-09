export default {
  async rewrites() {
    return {
      beforeFiles: [{ source: '/index.html', destination: '/' }],
      afterFiles: [],
      // Preserve the original Apache clean-section-path rule.
      fallback: [{ source: '/:section([a-z-]+)', destination: '/' }],
    };
  },
};
