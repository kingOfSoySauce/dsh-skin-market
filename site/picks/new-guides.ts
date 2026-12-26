import type { Guide } from './guides.ts'

export const newGuides: Guide[] = [
  {
    id: 'stars',
    label: ['星空', 'Stars'],
    title: ['从点点星光到整片银河', 'Where do the stars shine?'],
    advice: ['读长文，选星光散在四周的。喜欢看满屏星云，先试试深色壁纸上的白字够不够清楚。', 'For long reads, look for light around the edges. For a striking start screen, try a sky with stronger contrast.'],
    choices: [
      ['nektropy.dsh-starry-sky-theme', '星点微闪，细线勾出星座', 'Faint constellations', 'home.png'],
      ['sayzwx.dsh-xingkong-theme', '深空与黎明，明暗各一张壁纸', 'Deep space or dawn', 'dark.jpg'],
      ['xmnathan.dsh-skin-galactic-opera', '行星分居两角，中间留给对话', 'Planets at the edges', 'home.png'],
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
    title: ['给正文留多少空白？', 'How much room for text?'],
    advice: ['喜欢纸张的素净，先看底色和字体。想多一点景致，留意画面最浓的一笔落在正文里还是页边。', 'Start with the type and paper color. For painted scenes, check how much art sits behind the text.'],
    choices: [
      ['yefengliu1.dsh-theme-songgrid', '宣纸底色，天青点出选中项', 'Celadon on paper', 'xuanzhi.png'],
      ['luckzhangfengbo.dsh-web-theme', '烟雨江南，壁纸浓淡可调', 'Adjustable ink wash', 'jiangnan-hero.png'],
      ['kogisune.dsh-skin-koi-pond', '点一下，荷叶间泛起涟漪', 'Tap for ripples', 'light.png'],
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
