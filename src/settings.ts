export const cameras = {
  等轴视角: [-0.49, 0.82, 1.21],
  俯视图: [0, 1, 0.0001],
  正视图: [0, 0.06, 1],
  侧视图: [1, 0.06, 0],
  厨师视角: [0, 1.1, 0.87],
}
export type CameraName = keyof typeof cameras
export const guides = {
  刀具: true,
  切割面: true,
  运动轨迹: false,
  滚动箭头: true,
  旋转角度: true,
  落刀位置: true,
  进刀距离: false,
  刀刃夹角: true,
  肌纤维方向: true,
  局部坐标: false,
  当前操作: false,
  切面高亮: false,
  已切部分: true,
  剩余食材: true,
  自动跟随: false,
}
export type Guides = typeof guides
export type Inspect = 'live' | 'single' | 'compare'
