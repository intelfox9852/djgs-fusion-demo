# 丹金高速多智慧场景融合演示 · Three.js

v1.3.0 将三维底座改为 Three.js r187，优先 WebGPU，提供 WebGL2 兼容路径（URL加 `?webgl=1`）。门户、梁场、工地、建管、顶推、融合中心共用一个 Three.js Scene 和 Renderer。

沿用原工程坐标和全部建模三角面，不降面。完整保留沥青铺装、调平层、道路标线、横隔梁、梁端与堵头板、护栏、墩台桩基、伸缩缝、支承装置、防震挡块、武进桥头附属及地形水域。可切换实体、原面边界线框、实体叠加线框；数字建管增加“工程原貌”视图。路面与标线沿用原建模配置，其中标线属于演示配置，并非交安专项施工图。

原有 15,996 个构件编码与 featureId 保持稳定，补充细部构件编码后共 21,524 个特征。完整几何及面边界校验见 `完整建模保留验证.json`。

在线演示：https://intelfox9852.github.io/djgs-fusion-demo/

演示账号李健，登录页已预填。业务记录存当前浏览器 IndexedDB，不与NAS同步。业务进度、监测、告警及阈值为仿真；模型机位视频不是现场监控。梁场根据提供的四个简化梁片GLB布置；参考顶推钢桁沿用已有80m模型，不代表京杭运河正式上部构造，未改变原两座主桥。地球总览为近似定位，工程查看使用原模型米制局部坐标。

模型、Three.js运行库与地球底图自托管，不需API令牌。使用新版Chrome或Edge；本地运行 `python -m http.server 8777` 后通过HTTP打开。Three.js采用MIT许可证，地球底图取自Natural Earth。v1.0.0、v1.1.0、v1.2.0旧版保留在GitHub Release中。

## 高程基底与扩展范围

高程范围沿用v1.2，原范围四周各扩展约500米。原10米Sentinel-2纹理保留供旧版兼容，本版显示下述高清影像。武进约2.37×4.73km；京杭运河约1.91×5.43km。桥区原高程控制保持，本版河道按下述岸线重新裁剪；外围使用公开SRTM/Mapzen DEM，150米过渡带作展示衔接，不冒充高程基准转换。高程比例1:1。位置沿用120度中央经线假设，待现场控制点校准；外围公共DEM和展示影像不用于施工测量。点击地表可读高程；“卫片全景”查看扩展范围。

高程来源与旧版生成参数见data/satellite-terrain.json。保留的旧版影像包含经修改的Copernicus Sentinel数据2026；SRTM高程来源USGS，通过AWS Terrain Tiles读取。

## 高清影像、神经超分和河道 v1.3.0

本版默认改用天地图·江苏公开2021历史影像图层，按项目范围读取18级有效细节；抽样19级与18级插值放大相关系数0.9954，20级无覆盖。输出0.6m格网不等同于服务未注明的原始传感器GSD。FSRCNN×2进行像素网格保持的神经超分，输出0.3m格网不代表0.3m实测分辨率或新增测量精度。界面可切换高清原图与AI增强。细节及片段尺寸见data/highres-imagery.json。

河道使用原图采用岸线与OpenStreetMap river/canal多边形，裁剪原TIN及外围DEM，保留岛屿与岸壁，使用蓝色细波纹和场景平面反射。水面可显隐、调整透明度。新增水位根据相交原参考水位或岸边高程推定，均为展示参考，非实测水位。桥梁构件和编码文件不变；地形河道部分按本次要求重切。

高清来源：https://jiangsu.tianditu.gov.cn/historyraster/rest/services/History/js_yxdt_2021/MapServer 。署名：天地图·江苏 / 江苏省基础地理信息中心。服务条款：https://jiangsu.tianditu.gov.cn/server/statement 。FSRCNN模型来源：https://github.com/Saafke/FSRCNN_Tensorflow ，Apache-2.0。岸线 © OpenStreetMap contributors，源数据单独见data/osm-rivers-clipped.geojson，ODbL-1.0：https://www.openstreetmap.org/copyright 。
