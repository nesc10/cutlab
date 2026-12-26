// JSX runtime for the shared source: HTML elements become mini program components that carry an
// "h5-<tag>" class, which build.mjs also gives the selectors in src/style.css.
import {
  Children,
  Fragment,
  forwardRef,
  isValidElement,
  useImperativeHandle,
  useState,
} from 'react'
import { jsx as create, jsxs as createAll } from 'react/jsx-runtime'
import { Image, Input, Picker, Slider, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { attributes, svgAddress } from './icon.jsx'

export { Fragment }

const report = (onChange, value) => onChange?.({ target: { value } })

function Field({ type, className = '', disabled, value, checked, onChange, ...props }) {
  if (type === 'checkbox')
    return <View className={'h5-input checkbox ' + (checked ? 'checked' : '')} />
  if (type === 'range')
    return (
      <Slider
        className="h5-input range"
        activeColor={THEME_GREEN}
        backgroundColor="#e3e7e1"
        blockSize={16}
        disabled={disabled}
        min={Number(props.min)}
        max={Number(props.max)}
        step={Number(props.step ?? 1)}
        value={Number(value)}
        onChanging={(e) => report(onChange, e.detail.value)}
        onChange={(e) => report(onChange, e.detail.value)}
      />
    )
  return (
    <Input
      className={'h5-input ' + className}
      placeholder={props.placeholder}
      placeholderStyle="color:#8c958e"
      value={value}
      onInput={(e) => report(onChange, e.detail.value)}
    />
  )
}

const text = (children) => Children.toArray(children).join('')
function Select({ value, onChange, children }) {
  const options = Children.toArray(children).map(({ props }) => ({
    label: text(props.children),
    value: props.value ?? text(props.children),
  }))
  const index = options.findIndex((option) => option.value === value)
  return (
    <Picker
      className="h5-select"
      mode="selector"
      range={options.map((option) => option.label)}
      value={index}
      onChange={(e) => report(onChange, options[e.detail.value].value)}
    >
      <View className="select-value">{options[index]?.label}</View>
    </Picker>
  )
}

function Label({ className = '', children }) {
  const box = Children.toArray(children).find(
    (c) => isValidElement(c) && c.props.type === 'checkbox',
  )
  return (
    <View className={'h5-label ' + className} onClick={box?.props.onChange}>
      {children}
    </View>
  )
}

const Dialog = forwardRef(function Dialog({ onCancel, children }, ref) {
  const [open, setOpen] = useState(false)
  useImperativeHandle(
    ref,
    () => ({ showModal: () => setOpen(true), close: () => setOpen(false) }),
    [],
  )
  if (!open) return null
  return (
    <View className="dialog-layer" onClick={onCancel}>
      <View className="h5-dialog" onClick={(e) => e.stopPropagation()}>
        {children}
      </View>
    </View>
  )
})

const markup = (node) =>
  Children.toArray(node)
    .map(({ type, props: { children, strokeWidth, strokeLinecap, ...props } }) => {
      const stroke = { 'stroke-width': strokeWidth, 'stroke-linecap': strokeLinecap }
      const used = Object.fromEntries(Object.entries({ ...props, ...stroke }).filter(([, v]) => v))
      return `<${type}${attributes(used)}>${markup(children)}</${type}>`
    })
    .join('')
function Drawing({ children, viewBox, fill }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" fill="${fill}">${markup(children)}</svg>`
  return <Image className="h5-svg" src={svgAddress(svg)} />
}

function Anchor({ href, children }) {
  return (
    <View className="h5-a" onClick={() => Taro.setClipboardData({ data: href })}>
      {children}
    </View>
  )
}

const Picture = ({ src }) => <Image className="h5-img" mode="aspectFit" webp src={src} />

const special = {
  a: Anchor,
  dialog: Dialog,
  img: Picture,
  input: Field,
  label: Label,
  select: Select,
  svg: Drawing,
}
const drawn = new Set(['option', 'rect', 'path'])

function convert(make, type, props, key) {
  if (typeof type !== 'string' || drawn.has(type)) return make(type, props, key)
  if (special[type]) return make(special[type], props, key)
  const { className = '', disabled, onClick, role, title, target, rel, ...rest } = props
  const state = [
    'h5-' + type,
    className,
    disabled && 'disabled',
    role === 'alert' && 'alert',
    props['aria-pressed'] && 'pressed',
  ]
  for (const name in rest) if (name.startsWith('aria-')) delete rest[name]
  if (onClick && !disabled) rest.onClick = onClick
  return make(View, { ...rest, className: state.filter(Boolean).join(' ') }, key)
}
export const jsx = (type, props, key) => convert(create, type, props, key)
export const jsxs = (type, props, key) => convert(createAll, type, props, key)
export const jsxDEV = jsx
