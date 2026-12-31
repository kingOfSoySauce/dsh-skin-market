import type { Guide } from './guides.ts'

export const classics: Guide[] = [
  {
    id: 'glass',
    label: ['玻璃与壁纸', 'Glass'],
    title: ['想让背景动起来？', 'How much motion?'],
    advice: ['喜欢海浪，先看 Open Sea。想让文字更清楚，试试能调磨砂强度或分区透明度的两款。', 'Start with Open Sea for moving waves. For a quieter backdrop, try adjusting blur or panel opacity.'],
    choices: [
      ['d-dev0101.open-sea-skin', '调波浪、日照和昼夜变化', 'Waves and daylight controls', 'open-sea-harness-cover.png'],
      ['wyh66666666.dsh-transparent-ui-plugin', '给自己的壁纸加一层磨砂', 'Add frost to a custom wallpaper', '2.png'],
      ['mantonlove.dsh-prism-plugin', '六个区域分别调透明度', 'Set opacity for six areas'],
    ],
    reserves: [
      ['webkubor.dsh-bloom-theme', '低饱和配色与磨砂面板', 'Muted colors and frosted panels', 'ui-sage-light.png'],
      ['ewnscat-ya.dsh-client-ui-skin-denia', '玻璃卡片上飘着彩色气泡', 'Glass cards and iridescent bubbles', 'light.webp'],
    ],
    fallbackAdvice: ['先看背景的动静，再看输入框和侧栏的文字是否清楚。', 'Compare the motion in each backdrop and see how easily you can read the sidebar and input box.'],
  },
  {
    id: 'code',
    label: ['读代码', 'Coding'],
    title: ['代码多，还是日志多？', 'Code or logs?'],
    advice: ['读代码先比较注释和关键字的颜色。工具输出太长时，可以把思考过程和调用记录折起来。', 'Check how keywords stand out from comments. For long logs, look for collapsible reasoning and tool calls.'],
    choices: [
      ['formalistblue.dsh-everforest', '深浅两套，三档对比强度', 'Light and dark, three contrast levels'],
      ['featherhunter.dsh-opencode-palette', '按色系选色，字体单独调', 'Pick colors and fonts separately'],
      ['jiangnanquan.dsh-ux', '紧凑排版，折叠工具调用', 'Compact layout with foldable calls'],
    ],
    reserves: [
      ['lx-hmkk.dsh-appearance', '代码字体和字号单独调', 'Adjust code font and size separately', 'theme-preview.png'],
      ['zhijun-dai.solarized-dsh-theme', '四套配色，代码高亮也跟着换', 'Four palettes with matching syntax colors', 'solarized-dark.webp'],
    ],
    fallbackAdvice: ['试着读一段常用的代码，看看注释、关键字和正文能不能一眼分清。', 'Try a familiar snippet and check whether comments and keywords stand out from plain text.'],
  },
  {
    id: 'retro',
    label: ['千禧桌面', 'Retro'],
    title: ['回到拨号上网的年代', 'Dial-up days'],
    advice: ['从任务栏到聊天窗口，想换哪一层？最后一款会插入虚构广告和弹窗，适合尝鲜。', 'Choose between a desktop, an old chat window or a portal. The last one adds fictional ads and pop-ups.'],
    choices: [
      ['samizuhm.dsh-client-ui-theme-xp', '蓝色任务栏和多窗口桌面', 'Blue taskbar and desktop windows'],
      ['laplaceyoung.dsh-qq2006', '把对话装进老版聊天窗口', 'A classic messenger window'],
      ['nagi-ovo.dsh-ads', '可关闭的仿门户广告', 'Dismissible mock portal ads'],
    ],
    reserves: [
      ['lildanger.dsh-skin-win2000', '经典灰色按钮和立体边框', 'Classic gray buttons and beveled edges', '01-main-window.png'],
      ['fengb3.dsh-theme-macintosh', '像素字体配 Finder 式侧栏', 'Pixel fonts and a Finder-style sidebar', 'overview-light.png'],
    ],
    fallbackAdvice: ['从窗口边框、按钮到对话气泡，看看哪一处最像你记忆里的老电脑。', 'Which detail takes you back to your old computer — the window frames, the buttons, or the chat bubbles?'],
  },
  {
    id: 'industrial',
    label: ['工业风', 'Industrial'],
    title: ['工业风也有轻重之分', 'A touch of industry'],
    advice: ['只想换个切角边框，选莱茵生命。喜欢强烈色块或整套终端布局，再看另外两款。', 'Try Rhine for subtle cut corners. For a bigger change, compare bold color blocks with a full terminal layout.'],
    choices: [
      ['respawn.id.dsh.rhine.splash', '开屏和边框可独立开关', 'Separate splash and border toggles', 'home-light.png'],
      ['yasneg616.marathon-like-deepseek-harness-skin', '硬边色块配每日用量图', 'Bold blocks and a daily usage chart'],
      ['ash-qw.dsh-theme-prts', '整套设施终端，可减少动效', 'Terminal layout with reduced motion'],
    ],
    reserves: [
      ['ymh0000123.dsh-theme-endfield', '等高线底纹配亮黄控件', 'Contour lines and bright yellow controls', 'screenshots1.webp'],
      ['weilifox.dsh.rill.industrial.skin', '直角面板，扫描线可调', 'Square corners and adjustable scanlines', 'preview.png'],
    ],
    fallbackAdvice: ['比较边框的转角和强调色的面积，看看哪种设计最能突出常用控件。', 'Compare the corners and accent colors to see which design makes your usual controls easiest to spot.'],
  },
]
