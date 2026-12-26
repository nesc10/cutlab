module.exports = {
  presets: [
    [
      'taro',
      {
        framework: 'react',
        ts: true,
        compiler: 'webpack5',
        targets: { ios: '13', chrome: '75' },
        // Taro's RAF shim imports its own exports through the runtime entry.
        include: ['@babel/plugin-transform-block-scoping'],
      },
    ],
  ],
}
