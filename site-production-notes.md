# 瑞云启明网页制作记录

## 当前网页原则

- 主界面只保留叙事内容，不平铺研究说明、竞赛提示或制作建议。
- 叙事以固定画面推进，每次只展示当前场景。
- 其他信息通过顶部导航呼出的侧边面板查看。
- Three.js 主视区使用程序化渐变与纹样背景，不使用实拍图像做背景底板。
- 国风表达以纸本、木构、印章、窗棂、月相、暖金与赭石配色为主，不做现代信息看板式布局。

## 当前素材

### GLB 模型

- `assets/models/house-interior.glb`
- `assets/models/house.glb`
- `assets/models/temple.glb`
- `assets/models/pagoda.glb`
- `assets/models/red-lantern.glb`
- `assets/models/book.glb`
- `assets/models/table.glb`

### 本地图像

这些图片当前保留在项目内，但主视区已不再使用它们作为背景底板：

- `assets/images/residence-gate.jpg`
- `assets/images/grand-hall.jpg`
- `assets/images/ruiyun-building.jpg`
- `assets/images/yangming-town.jpg`
- `assets/images/tongji-bridge.jpg`

## 后续建议

- 优先替换通用低模资产，制作更贴近瑞云楼、书房、正堂、通济桥的定制模型。
- 继续压缩 `three-stage.js` 体积，当前 bundle 偏大。
- 如需参赛展示版，可补配音脚本、自动导览时序和演示视频镜头脚本。
- 如果需要更强国风质感，可继续加入卷轴开合、墨迹转场、窗棂遮罩和题签式标题。
