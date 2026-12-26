import { memo } from 'react'
import { View } from '@tarojs/components'

export const svgAddress = (markup) => 'data:image/svg+xml,' + encodeURIComponent(markup)
export const attributes = (props) =>
  Object.entries(props)
    .filter(([name, value]) => name !== 'key' && typeof value !== 'object')
    .map(([name, value]) => ` ${name}="${value}"`)
    .join('')

// Replaces Lucide's SVG element. A mask keeps the icon in the colour of the surrounding text.
export default memo(function Icon({ icon, fill = 'none', className = '' }) {
  const shapes = icon.node.map(([tag, props]) => `<${tag}${attributes(props)}/>`).join('')
  const url = svgAddress(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${fill === 'none' ? fill : '#000'}" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${shapes}</svg>`,
  )
  const mask = `url("${url}") center / contain no-repeat`
  return <View className={'h5-svg icon-mask ' + className} style={{ mask, webkitMask: mask }} />
})
