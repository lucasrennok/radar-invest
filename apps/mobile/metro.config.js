// O pacote @radar/shared vem de ../../packages/shared (código compartilhado com o desktop e a API).
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);
// zod (dependência do shared) também está no package.json do mobile, porque o Metro só procura em node_modules daqui.
config.watchFolders = [path.resolve(__dirname, '../../packages/shared')];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];
module.exports = config;
