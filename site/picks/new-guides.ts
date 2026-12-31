import type { Guide } from './guides.ts'

export const newGuides: Guide[] = [
  {
    id: 'stars',
    label: ['星空', 'Stars'],
    title: ['从点点星光到整片银河', 'Stars to galaxies'],
    advice: ['喜欢暗一点，选细线星座。\n想看满屏银河，试试 Nebula Core。', 'For faint stars, try Starry Sky. For a galaxy, try Nebula Core.'],
    fallbackAdvice: ['看看星光落在角落，还是铺满了整片夜空。', 'Compare a few lights at the edges with a sky full of stars.'],
    coverNames: { 'sayzwx.dsh-xingkong-theme': ['Nebula Core', 'Nebula Core'] },
    choices: [
      ['nektropy.dsh-starry-sky-theme', '细线连起微光', 'Fine star lines', 'home.png'],
      ['xmnathan.dsh-skin-galactic-opera', '行星悬在右上角', 'Planets in the upper right', 'home.png'],
      ['sayzwx.dsh-xingkong-theme', '银河斜过夜空', 'A sweep of the Milky Way', 'dark.jpg'],
    ],
    reserves: [
      ['longgege-cd.dsh-skin-pixel-anime', '像素星空配五套明暗色板', 'Pixel stars with five palettes', '1.jpg'],
      ['aki2253.sidor-ui', '星野可跟随鼠标，也可固定方向', 'Let the stars follow the cursor or stay put', 'hero.png'],
    ],
    related: [
      'lianghui32.dsh.theme.blue.planet',
      'haoranx98.dsh.skin.galaxy',
      '2bigpig.dsh.gargantua',
      'milkly909.code.dsh.plugin.starlight.protocol',
      'time.233.dsh.theme.neon.arcade',
    ],
  },
  {
    id: 'ink',
    label: ['东方留白', 'Ink & paper'],
    title: ['一纸山水，浓淡之间', 'Ink in light and shade'],
    advice: ['喜欢素净的纸面，选宋律。\n想看水波荡开，试试锦鲤池塘。', 'Choose Songgrid for a quiet paper backdrop. Tap the water in Koi Pond to see ripples.'],
    fallbackAdvice: ['从淡墨到浓墨，看看喜欢哪一种纸上风景。', 'Compare delicate washes with bold strokes of ink.'],
    choices: [
      ['yefengliu1.dsh-theme-songgrid', '远山淡如烟', 'Hills in the mist', 'xuanzhi.png'],
      ['kogisune.dsh-skin-koi-pond', '点水起涟漪', 'Tap for ripples', 'light.png'],
      ['luckzhangfengbo.dsh-web-theme', '月下侠客入画', 'A warrior in moonlight', 'pine-hero.png'],
    ],
    reserves: [
      ['cngtn.dsh.cngtn.pond', '纸上游着能投喂的字符锦鲤', 'Feed the koi drawn in text characters', 'home.gif'],
      ['147228.packages-skins-great-wall-sunrise', '米白宣纸上的长城与朝霞', 'Sunrise over the Great Wall on cream paper', 'home.png'],
    ],
    related: [
      'zhangcaiqian.wenfang.themes',
      'nothingdebug.dsh.ink.cinnabar',
      'xerxescom.dsh.theme.inkstone',
      'yunfei07.dsh-song-ui',
      'tomyang1993.dsh.wuxia.ink',
      'jimmyzwang.cloud.dsh.inkscreen.theme',
    ],
  },
  {
    id: 'comic',
    label: ['漫画贴纸', 'Comics'],
    title: ['墨线、网点和贴纸', 'What catches your eye?'],
    advice: ['喜欢利落的线条，先看输入框的描边和投影。想让画面更热闹，就选大色块或角色贴纸。', 'Compare the border and shadow around the input box, then see how much extra color you like.'],
    choices: [
      ['lqc11cql.dsh.comic.skin', '奶油网点纸，按钮像小贴纸', 'Halftone and stickers', 'home.png'],
      ['yrracowl.dsh-theme-cutout-clash', '用亮色边框突出输入区', 'Bold input outline', 'home.png'],
      ['llong12lll.ux.dsh.skin.c137.virus', '荧光绿角色贴纸，分列左右', 'Neon green figures', 'dark.webp'],
    ],
    reserves: [
      ['0nt-one.dsh-neo-skin', '直角黑线配整块钴蓝侧栏', 'Crisp black lines and a cobalt sidebar', 'app-light.png'],
      ['yunxiiqwq.maid-whale-webui', '手绘鲸鱼和角落里的小女仆', 'Hand-drawn whales and a tiny corner companion', 'light.webp'],
    ],
    related: [
      'jimxinfang.dsh.theme.neo.brutalist',
      'luwendi.qq.dsh.eva.skin',
      'galizhajidanbaofan.dsh.theme.notebook.paper',
      'mahiru0427.dsh.vesna.theme',
    ],
  },
  {
    id: 'bubble',
    label: ['聊天气泡', 'Bubbles'],
    title: ['气泡换色，还是整窗换装？', 'How much should change?'],
    advice: ['先看自己的消息和回复好不好分辨。想保留原来的布局，留意会话列表和输入框有没有一起变。', 'Check how replies stand out. To keep your layout, watch for changes to the sidebar and input box.'],
    choices: [
      ['copyninja123.dsh-bubble-skins', '只换自己发出的气泡', 'Your messages only', 'preview.png'],
      ['yujingqh.dsh.chat.bubble.skin', '分开调色，自定对话宽度', 'Colors and chat width', 'conversation.png'],
      ['licheng-ma.dsh-wechat-skin', '浅色模式换成微信式聊天窗', 'WeChat in light mode', 'preview.png'],
    ],
    reserves: [
      ['qiaoshi-dot.dsh-wechat-classic-theme', '浅绿气泡配紧凑的回复卡片', 'Mint bubbles with compact reply cards', 'conversation.png'],
      ['elsmm-player.dsh-phone-theme-tool', '手机上分开调两边的底色和渐变', 'Adjust each side’s colors and gradients on mobile', 'conversation.png'],
    ],
    related: [
      'cui.chengyu.dsh.wechat.theme',
      'yutianliang.dsh.assistant.bubble',
      'jake1266.dsh.doubao.ui',
      'eric8bit.dsh.plugin.minis.skin',
      'haohaozi328.arch.dsh.skin.luoxiaohei',
      'univerfv.dsh-furina-theme',
      'superhercule985.bleach',
      'xmlans.dsh.telegram.style',
    ],
  },
]
