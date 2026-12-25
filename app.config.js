// Only the standalone release APKs use the customer app's ARM64 target.
// Keep the default ABI set for development, emulators and Play app bundles.
module.exports = ({ config }) => {
  if (["local-apk", "preview"].includes(process.env.EAS_BUILD_PROFILE)) {
    return config;
  }
  return {
    ...config,
    plugins: config.plugins.map((plugin) => {
      if (!Array.isArray(plugin) || plugin[0] !== "expo-build-properties") {
        return plugin;
      }
      const android = { ...plugin[1].android };
      delete android.buildArchs;
      return [plugin[0], { ...plugin[1], android }];
    }),
  };
};
