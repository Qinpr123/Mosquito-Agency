// 素材接入层：美术图片放在 ../assets/art/ 对应文件夹。
// 留 null 时用代码画的占位图；图片加载失败也会自动回退到占位图。
//
// 命名约定：每只蚊子 3 态——飞行 / 吸血(_bite) / 尸体(_corpse)。
const ART_PATHS = {
  // 场景与客户（横屏新版：暗简化背景 + 近景客户）
  background: '../assets/art/scenes/01-bedroom/background_light.webp',
  customer: '../assets/art/customers/01-child/customer_iso.webp',
  customerAwake: '../assets/art/customers/01-child/customer_awake.webp',

  // 蚊子：飞行态（横屏 64px 大图，特征强化）
  mosquito: '../assets/art/mosquitoes/house/house_big.webp',
  flower: '../assets/art/mosquitoes/flower/flower_big.webp',
  armor: '../assets/art/mosquitoes/armor/armor_big.webp',
  bomb: '../assets/art/mosquitoes/bomb/bomb_big.webp',
  split: '../assets/art/mosquitoes/split/split_big.webp',
  queen: '../assets/art/mosquitoes/queen/queen.webp',

  // 蚊子：吸血态
  houseBite: '../assets/art/mosquitoes/house/house_bite_big.webp',
  flowerBite: '../assets/art/mosquitoes/flower/flower_bite_big.webp',

  // 蚊子：尸体态
  houseCorpse: '../assets/art/mosquitoes/house/house_corpse_big.webp',
  flowerCorpse: '../assets/art/mosquitoes/flower/flower_corpse_big.webp',
  armorCorpse: '../assets/art/mosquitoes/armor/armor_corpse_big.webp',
  bombCorpse: '../assets/art/mosquitoes/bomb/bomb_corpse_big.webp',
  splitCorpse: '../assets/art/mosquitoes/split/split_corpse_big.webp',

  // 工具与道具
  hand: '../assets/art/tools/hand/hand.webp',
  racket: '../assets/art/tools/racket/racket.webp',
  slipper: '../assets/art/tools/slipper/slipper.webp',
  lamp: '../assets/art/props/lamp/lamp_big.webp',
  coin: '../assets/art/props/coin/coin.webp',
  mountain: '../assets/art/props/mountain/mountain_wide.webp',
  hitMark: '../assets/art/props/mark/hit_mark.webp',
  biteMark: '../assets/art/props/mark/bite_mark.webp',
  latticePanel: '../assets/art/ui/lattice/lattice_panel.webp',
  iconHand: '../assets/art/ui/weapon_icon/icon_hand.webp',
  iconRacket: '../assets/art/ui/weapon_icon/icon_racket.webp',
  iconSlipper: '../assets/art/ui/weapon_icon/icon_slipper.webp',
};

const ART_IMAGES = {};
for (const [name, path] of Object.entries(ART_PATHS)) {
  if (path) {
    const img = new Image();
    img.src = path;
    ART_IMAGES[name] = img;
  }
}

// 用素材图片画一层；没有可用图片时返回 false，调用方画占位图。
function drawArt(name, left, top, width, height) {
  const img = ART_IMAGES[name];
  if (!img || !img.complete || !img.naturalWidth) return false;
  x.drawImage(img, left, top, width, height);
  return true;
}

// 是否已有可用图片（给 HTML 浮层用）
function artReady(name) {
  const img = ART_IMAGES[name];
  return !!(img && img.complete && img.naturalWidth);
}
