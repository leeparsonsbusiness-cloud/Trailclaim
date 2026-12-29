const { getDefaultConfig } = require('expo/metro-config')
const config = getDefaultConfig(__dirname)
const previous = config.resolver.resolveRequest
// The web SVG resolver still asks for the registry retired from React Native.
// Use the same instance as RN Web so Metro's numeric asset IDs also resolve.
config.resolver.resolveRequest = (context, name, platform) => {
  if (platform === 'web' && name === '@react-native/assets-registry/registry')
    name = 'react-native-web/dist/modules/AssetRegistry'
  return (previous ?? context.resolveRequest)(context, name, platform)
}
module.exports = config
