// 世界数据：九域、妖怪、法宝、神通、奇遇。数值由 tools/bake-floors.mjs 自动平衡后写入 src/gen/floors.js。
export const SIZE = 11;
export const FLOORS = 81;
export const regionOf = f => Math.floor((f - 1) / 9);
export const NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
export function cn(n) {
  if (n < 10) return NUM[n - 1];
  const t = Math.floor(n / 10), o = n % 10;
  return (t > 1 ? NUM[t - 1] : '') + '十' + (o ? NUM[o - 1] : '');
}

export const REGIONS = [
  { name: '双叉岭', stage: '寻牛', mood: '初心', rule: null, trials: ['云开双叉岭 · 古镜照幽冥', '松风惊夜客 · 残月照孤行', '石径沉熊穴 · 松灯照眼明', '魔影横山径 · 金箍破夜冥', '双峰藏雾锁 · 一棒问前程', '荒祠燃鬼火 · 古木动秋声', '虎啸穿云壑 · 石碑悟道生', '岭月随人瘦 · 山风伴影清', '寅威封古道 · 棒落万山平'] },
  { name: '黑风山', stage: '见迹', mood: '贪占', rule: ['长明灯', '有些楼层漆黑一片，只看得见身边几步。触亮灯台，整层复明。'], trials: ['禅院钟初歇 · 松烟入夜深', '巨灵临绝涧 · 神锋试道心', '袈裟留旧火 · 故友赠丹心', '黑风穿石径 · 暮雨洗尘襟', '熊罴眠古坳 · 菩提入梦寻', '松涛藏百怪 · 云影落幽林', '洞门悬冷月 · 蛇影过疏林', '九首翻沧浪 · 龙鳞照剑心', '黑熊守佛衣 · 禅杖破云阴'] },
  { name: '黄风岭', stage: '见牛', mood: '迷障', rule: ['三昧风', '踏上风道会被一路吹走，且无法逆风而行。先想好退路，再乘风。'], trials: ['黄沙连落日 · 古道起长风', '风径通荒驿 · 土祠隐老翁', '沙阵迷千里 · 灵龟渡远空', '珠影沉石罅 · 暗门听晚风', '山神留鹤迹 · 野渡入晴空', '飞沙遮望眼 · 星使下云宫', '洞口悬金刃 · 秋声满碧空', '三昧翻黄浪 · 定风镇远空', '大圣呼狂飙 · 金睛破昏蒙'] },
  { name: '流沙河', stage: '得牛', mood: '罪业', rule: ['浮骨', '河上的浮骨只承得住两次脚步：去一次，回一次，便沉入流沙。'], trials: ['弱水涵星斗 · 古井卧苍龙', '流沙横野渡 · 孤棹入烟重', '河心浮旧月 · 故友护征蓬', '枯骨鸣寒水 · 红尘渡几重', '暗流穿水府 · 石隙隐蛟踪', '水殿沉残鼓 · 蓝扉锁玉钟', '一苇横天堑 · 禅心渡浪峰', '沧浪翻夜雪 · 石上问禅宗', '卷帘辞旧阙 · 宝杖定蛟龙'] },
  { name: '火云洞', stage: '牧牛', mood: '嗔怒', rule: ['业火', '踏过烧红的地面会灼伤气血。近路与好路，只能选一条。'], trials: ['枯松啼暮鸦 · 石罅隐丹霞', '号山云路断 · 野火照归鸦', '童影藏深壑 · 黄扉锁赤霞', '真火烧禅念 · 土祠煮晚茶', '慈容生幻相 · 心火乱昏花', '洞门浮紫焰 · 菩提指落花', '五车围火阵 · 铁轮碾暮霞', '内殿悬丹鼎 · 炉烟绕绛纱', '圣婴持火槊 · 龙影渡云霞'] },
  { name: '女儿国', stage: '骑牛归家', mood: '眷恋', rule: ['子母井', '两口落花井彼此相通，跳入一口，便从另一口出来。'], trials: ['西梁春水暖 · 花雨落宫墙', '子母河波静 · 石心藏暗香', '驿路迎朝露 · 黄扉掩海棠', '女王垂珠箔 · 灵龟问行藏', '毒雾侵花径 · 土祠燃晚香', '琵琶弹月冷 · 蓝扉锁红妆', '倒马钩魂魄 · 石花隐暗香', '情丝缠客梦 · 心定水云长', '蝎尾摇寒月 · 金箍破毒光'] },
  { name: '狮驼岭', stage: '忘牛存人', mood: '绝望', rule: ['血祭坛', '尸山上立着祭坛：献出一成半当前气血，换永久的攻击与防御。血越少时献祭越便宜。'], trials: ['尸岭连云暗 · 神锋照骨寒', '巡山传夜柝 · 古井映星残', '宝瓶收日月 · 黄扉锁玉关', '狮吼崩云壁 · 风尘满故山', '象步摇深谷 · 长廊落叶斑', '鹏翼垂天际 · 八戒赠仙丹', '魔窟连三界 · 阴风绕九关', '三王遗石殿 · 石壁隐玄关', '金翅遮天日 · 棒开万里山'] },
  { name: '盘丝洞', stage: '人牛俱忘', mood: '七情', rule: ['情丝', '扯断一处蛛网，本层所有妖怪的攻击便涨半成。能绕，就别碰。'], trials: ['蛛丝牵古径 · 月冷照幽泉', '垢泉浮花影 · 神刃断尘缘', '七情织罗网 · 黄扉锁洞天', '黄花凝晓露 · 石罅隐金蝉', '百眼生毒雾 · 秋灯照暮烟', '金光迷法眼 · 星使授真诠', '金针穿雾阵 · 菩提落指尖', '千丝缠皓月 · 一棒扫寒烟', '魔眼开千日 · 毗蓝破毒天'] },
  { name: '灵山', stage: '返本还源', mood: '我执', rule: ['诸相', '风道、浮莲、子母井，前八域的机关在此重现。你都认得它们。'], trials: ['凌云横法界 · 一苇渡金莲', '无底舟无缆 · 心灯照彼岸', '佛光开玉阙 · 黄扉锁梵天', '雷音闻暮鼓 · 云路接诸天', '五方垂法印 · 灵龟问夙缘', '天龙盘宝座 · 悟净护经筵', '无字藏真谛 · 心经写大千', '心劫生莲火 · 土祠问宿缘', '佛掌涵三界 · 猴心证大千'] },
];

export const TRAITS = {
  pack: ['群妖', '同族在场时，每多一只攻击便涨一成。先杀落单的。'],
  swift: ['迅捷', '抢先出手，比寻常妖怪多打你一下。'],
  multi: ['连击', '每回合出手两次。防御越高越划算。'],
  magic: ['妖法', '无视你的防御，伤害只看它的攻击。'],
  iron: ['铁骨', '每一棒最多打掉它八分之一气血。攻击再高也要打满八棒。'],
  drain: ['吸魂', '战后再吸走你当前气血的半成。血少时去打更划算。'],
  aura: ['煞气', '走到它四邻的格子就会受伤。'],
};

// 每域四种妖怪：[图标精灵, 名字, 特性, 色相偏移, 饱和, 明度]
export const SPECIES = [
  [['wolf', '苍狼妖', ['pack']], ['tiger', '虎伥', []], ['fire', '荒祠鬼火', ['magic'], 170, .75, .95], ['bear', '熊罴怪', []]],
  [['wolf', '凌虚子', ['swift'], 200, 1.6, .85], ['snake', '白衣蛇精', ['drain']], ['fire', '盗灯鬼', ['magic'], 250, .9, .9], ['bear', '守山罴', ['iron'], 190, .5, .75]],
  [['wolf', '貂鼠精', ['swift'], 40, 2.2, 1.15], ['wind', '黄风妖将', ['multi']], ['tiger', '沙虎', [], 15, .7, 1.1], ['bear', '石敢当', ['iron'], 25, .55, 1.25]],
  [['water', '流沙水怪', []], ['snake', '弱水蛇姬', ['magic'], 60, 1.2, .95], ['water', '巡河夜叉', ['swift'], 290, .9, .9], ['dragon', '河蛟', ['multi'], 75, 1, .95]],
  [['fire', '火云妖童', ['magic']], ['tiger', '赤焰虎', ['swift'], -22, 1.35, .95], ['wind', '炎煞', ['aura'], -30, 1.4, .95], ['bear', '熔山罴', ['iron'], -15, 1.5, .95]],
  [['wolf', '解阳狼', ['pack'], 310, 1.6, 1.05], ['wind', '落花妖', ['multi'], 290, .55, 1.15], ['snake', '迷花娘子', ['magic'], 190, 1, 1.05], ['scorpion', '琵琶蝎', ['drain']]],
  [['wolf', '白骨狼', ['pack'], 30, .35, 1.5], ['wind', '怨煞', ['aura'], 160, .45, .7], ['lion', '狮驼兵', ['swift']], ['bear', '象罴', ['iron'], 10, .25, 1.35]],
  [['spider', '盘丝蛛女', ['drain']], ['wind', '蛾妖', ['multi'], 220, .8, .95], ['spider', '碧丝蛛', ['magic'], 170, .9, 1.05], ['scorpion', '百足毒蝎', ['aura'], 170, .9, .95]],
  [['lion', '青毛狮', ['swift'], 130, .8, .95], ['water', '护法夜叉', ['magic'], 190, 1.1, 1.1], ['dragon', '八部天龙', ['multi'], 60, .9, 1.15], ['bear', '金身力士', ['iron'], 12, 1.7, 1.45]],
];

export const BOSSES = [
  { sprite: 'yin', name: '寅将军', title: '山君食客', fx: 'slash', traits: [], relic: 'tiger-saber', intro: '山君设宴，客便是肉。猴头，你也来添一道菜？', defeat: '青烟散尽，俺老孙才晓得，这第一难怕的不是死，是再也回不去花果山。' },
  { sprite: 'blackbear', name: '黑熊精', title: '窃衣之贪', fx: 'dark', traits: ['iron'], relic: 'blackwind-kasaya', intro: '这袈裟佛光万丈，凭什么是那和尚的，凭什么不是俺的？', defeat: '贪一件宝，便丢一座山。原来这黑风山，困的是俺自家的贪心。' },
  { sprite: 'yellowking', name: '黄风大圣', title: '三昧神风', fx: 'wind', traits: ['multi'], relic: 'wind-pearl', intro: '一口三昧神风，吹灭你心头那盏灯，看你还认不认得路！', defeat: '风停了，俺却越看越糊涂。这塔里要救的，当真是师父么？' },
  { sprite: 'shaseng', name: '沙悟净 · 旧我', title: '九颗骷髅', fx: 'water', traits: ['swift'], relic: 'demon-staff', flag: 'shaRedeemed', intro: '九颗骷髅挂在颈上，都是俺吞过的取经人。大师兄，你敢说自己没造过杀业？', defeat: '流沙翻涌，真沙僧接过宝杖：「那是俺不愿想起的旧我。多谢大师兄，替俺了断了它。」' },
  { sprite: 'redboy', name: '红孩儿', title: '圣婴大王', fx: 'fire', traits: ['magic'], relic: 'fire-spear', intro: '还记得三昧真火烧得你睁不开眼么？这把火，专烧不肯认输的猴子！', defeat: '火灭了，俺攥着这股烧不尽的旧恨，忽然不知该烧向谁。' },
  { sprite: 'scorpionqueen', name: '蝎子精', title: '倒马毒桩', fx: 'petal', traits: ['drain'], relic: 'scorpion-pipa', intro: '留下吧。不必取经，不必成佛，在这西梁国，做一回不是齐天大圣的人。', defeat: '倒马毒桩崩碎。恨是好斩的，最难斩的是舍不得。' },
  { sprite: 'peng', name: '金翅大鹏', title: '云程万里', fx: 'wing', traits: ['multi', 'swift'], relic: 'twogas-vase', intro: '俺是佛祖的舅父，三界想吃谁便吃谁。你那点取经的念想，在俺眼里不过一口饭。', defeat: '翅再快也飞不出这方塔。原来连绝望，都是俺自个儿生出来的。' },
  { sprite: 'hundredeye', name: '百眼魔君', title: '七情千目', fx: 'eye', traits: ['magic'], relic: 'golden-eye', intro: '千只眼看尽你七情六欲。喜怒哀惧爱恶欲，哪一根丝，是你舍得剪的？', defeat: '金光散尽。看清了，也就不怕了。' },
  { sprite: 'buddha', name: '如来', title: '五指山', fx: 'palm', traits: ['iron'], relic: null, intro: '悟空，你举着这条棒子打上灵山，是要救人，还是要弑佛？', defeat: '法相崩散的刹那，那张脸缓缓回头，竟与你自己有七八分像。' },
];

export const ELITES = {
  4: { sprite: 'bear', hue: -10, sat: 1.3, lum: .8, name: '混世魔王', title: '远古劫主', fx: 'dark', traits: ['swift'], relic: 'chaos-armor', intro: '花果山的猴子，离了金箍棒，你还是不是齐天大圣？', defeat: '玄甲归你。记住，逞强与逞勇之间，差着一整座山。' },
  11: { sprite: 'yin', hue: 185, sat: .8, lum: 1.1, name: '巨灵神将', title: '远古劫主', fx: 'slash', traits: ['iron'], relic: 'giant-edge', intro: '当年天庭拿你，俺是头一个被你打跑的。这一回，俺要讨回那点颜面。', defeat: '神锋认主。旧日的敌人，也能照出今日的你。' },
  17: { sprite: 'dragon', hue: 0, sat: 1.2, lum: .95, name: '九头妖王', title: '远古劫主', fx: 'water', traits: ['multi'], relic: 'nine-dragon-scale', intro: '九颗头颅九张嘴，专说你不敢听的那些话。', defeat: '九首垂地。你既听见了，便不必再怕了。' },
};

export const RELICS = {
  'demon-mirror': { name: '照妖镜', skill: '洞察真形', text: '妖怪脚下显出此战将损的气血；悬停可看它的底细。' },
  'three-point-blade': { name: '三尖两刃刀', skill: '破甲', text: '无视妖怪一成防御。', pierce: .1 },
  'tiger-saber': { name: '虎魄偃月刀', skill: '斩将', text: '对首领与劫主伤害加两成半。', boss: .25 },
  'chaos-armor': { name: '混世玄甲', skill: '镇岳', text: '每场战斗免去第一次受击。', block: 1 },
  'giant-edge': { name: '巨灵神锋', skill: '裂骨', text: '「铁骨」对你失效。', noIron: 1 },
  'nine-dragon-scale': { name: '九首龙鳞', skill: '先机', text: '「迅捷」对你失效。', noSwift: 1 },
  'blackwind-kasaya': { name: '黑风袈裟', skill: '护心', text: '战斗损血减少一成。', ward: .1 },
  'wind-pearl': { name: '定风珠', skill: '定风', text: '妖怪的「连击」只能打出一击；风道可以逆行。', noMulti: 1 },
  'dragon-shield': { name: '白龙鳞盾', skill: '辟法', text: '「妖法」伤害减少两成半。', magicWard: .25 },
  'demon-staff': { name: '降妖宝杖', skill: '伏魔', text: '对寻常妖怪伤害加一成半。', mob: .15 },
  'fire-spear': { name: '火尖枪', skill: '真火', text: '开战先烧去妖怪一成气血；业火不再伤你。', burn: .1, noLava: 1 },
  'scorpion-pipa': { name: '倒马琵琶', skill: '奇毒', text: '妖怪攻击降低百分之六；「煞气」不再伤你。', weak: .06, noAura: 1 },
  'nine-tooth-rake': { name: '九齿钉耙', skill: '横扫', text: '开战先多打一棒。', opening: 1 },
  'twogas-vase': { name: '阴阳二气瓶', skill: '收魂', text: '「吸魂」对你失效；战斗损血再减百分之六。', noDrain: 1, ward: .06 },
  'golden-eye': { name: '金光宝眼', skill: '洞虚', text: '再无视妖怪一成防御。', pierce: .1 },
  'lotus-scripture': { name: '莲台真经', skill: '不灭', text: '战斗损血再减一成。', ward: .1 },
  'tight-fillet': { name: '紧箍', skill: '以痛为锋', text: '攻击加一成半；每场受伤的战斗，额外损血一成。', rage: .15, pain: .1 },
};

export const SKILLS = {
  ding: { glyph: '定', name: '定身法', cost: 1, kind: 'battle', key: '1', text: '「定！」下一战，妖怪头三次出手都打不出来。' },
  fen: { glyph: '分', name: '身外身', cost: 1, kind: 'battle', key: '2', text: '拔毛化作猴兵助阵，下一战伤害翻倍。' },
  po: { glyph: '破', name: '如意棒', cost: 2, kind: 'aim', key: '3', text: '对准身旁一面墙，棒子一长，把它捅穿。' },
  bian: { glyph: '变', name: '七十二变', cost: 2, kind: 'aim', key: '4', text: '变作小虫，从身旁的妖怪或门上越过去，落在它背后。' },
};

export const COMPANIONS = {
  bajie: { sprite: 'bajie', name: '猪八戒', text: '蟠桃药力加一成半。' },
  shaseng: { sprite: 'shasengn', name: '沙悟净', text: '所得功德加两成。' },
  bailong: { sprite: 'bailong', name: '小白龙', text: '初登每一难，得半颗蟠桃的气血。' },
};

// 楼层固定人物。gift 单位：a/d = 当域神铁/龙鳞数，p = 蟠桃数
export const NPCS = {
  1: { sprite: 'taibai', name: '太白金星', head: '前缘', text: '大圣，这塔里每一只妖怪都算得出胜负。先算清，再动棒。老夫把照妖镜留给你，往后，看它们脚下的数字便知。', relic: 'demon-mirror' },
  5: { sprite: 'bodhi', name: '菩提祖师', head: '斜月三星 · 故师一指', text: '悟空，跟头翻得再远，也别忘了从哪儿起的跳。当年教你的头一样本事，还记得么？', skill: 'ding', hair: 2 },
  8: { sprite: 'bodhi', name: '菩提祖师', head: '筋斗云', text: '筋斗教给你，是让你记得走过的路，莫当成逃难的法子。回头看看，也是修行。', cloud: true },
  12: { sprite: 'bajie', name: '猪八戒', head: '西行旧友', text: '猴哥，老猪也想散伙回高老庄……可这一回，就帮你扫开些妖气！', join: 'bajie', gift: { a: 1, p: 2 } },
  14: { sprite: 'bodhi', name: '菩提祖师', head: '梦里传法', text: '一根毫毛是一个你，一万根毫毛，还是一个你。去吧。', skill: 'fen', hair: 1 },
  16: { sprite: 'guanyin', name: '观音菩萨', head: '慈悲为箍', text: '这道金箍约束你，也逼你在疼痛里守住本心。戴与不戴，你自己选。', choice: 'fillet' },
  22: { sprite: 'taibai', name: '太白金星', head: '定海神针', text: '大圣可还记得，这根铁当年是用来量海的？塔墙再厚，厚不过东海。', skill: 'po', hair: 2 },
  24: { sprite: 'taibai', name: '太白金星', head: '天庭信使', text: '此处妖风厉害。天机可借，心机难测。这几把钥匙，收好了。', gift: { y: 2, b: 1 } },
  30: { sprite: 'shasengn', name: '沙悟净', head: '西行旧友', text: '大师兄，流沙河底炼得一身硬骨，分你三分护体罡气。再往前走，你会遇见一个俺不想见的人。', join: 'shaseng', gift: { d: 2, p: 2 } },
  33: { sprite: 'bodhi', name: '菩提祖师', head: '地煞之数', text: '七十二般变化，变虫变鸟都容易。难的是变回来时，还认得自己。', skill: 'bian', hair: 2 },
  35: { sprite: 'guanyin', name: '观音菩萨', head: '杨柳垂露', text: '再给你三根毫毛。能渡劫的，仍是你自己。', hair: 3 },
  41: { sprite: 'fiery-eyes', item: true, name: '八卦炉余火', head: '火眼金睛', text: '炉火当年烧不死俺老孙，只让俺看得更清。', eyes: true },
  45: { sprite: 'bailong', name: '小白龙', head: '西行旧友', text: '大师兄，我曾是纵火烧明珠的逆子，今日只愿做你脚下一片云。', join: 'bailong', gift: { d: 2, r: 1 } },
  60: { sprite: 'bajie', name: '猪八戒', head: '西行旧友', text: '猴哥，前头进得去出不来，三个魔王不好惹。这耙子你拿去使，这几颗桃，老猪……只偷吃了一颗。', relic: 'nine-tooth-rake', gift: { p: 3 } },
  69: { sprite: 'taibai', name: '太白金星', head: '天庭信使', text: '大圣，老夫早说过，这塔是你自己。可明知是心魔，也得一难一难走完。金丹赠你，最后这段路，老夫便不跟了。', gift: { a: 2, d: 2, p: 2 } },
  78: { sprite: 'shasengn', name: '沙悟净', head: '西行旧友', text: '大师兄，流沙河那一战，你替俺斩了那个不愿想起的旧我。师父就在前方，俺只能送你到这里了。', gift: { a: 2, d: 2, p: 2 } },
};

export const EVENTS = {
  7: { title: '无字石碑', text: '碑上本无一字，金箍棒靠近时却显出淡淡佛光，仿佛在问你来此究竟为何。', a: ['以棒叩碑', { a: 2 }], b: ['静坐参悟', { d: 2 }] },
  21: { title: '通天老龟', text: '老龟驮着一只上锁的铜匣，问你可还记得当年托它问佛的那桩心事。', a: ['坦言忘了', { p: 3 }], b: ['撬开铜匣', { a: 2, d: 1, hpLoss: .2 }] },
  28: { title: '月下古井', text: '井底传来龙吟，水面浮着一枚龙宫旧印，像极了你不肯丢下的某段旧事。', a: ['跃入井中', { d: 3, hpLoss: .2 }], b: ['投下功德问路', { hair: 2, gold: -.3 }] },
  49: { title: '灵龟问行藏', text: '宫墙下那只老龟抬头看你：「若有一处不必打打杀杀的地方，大圣可愿留下？」', a: ['「俺还有路要赶」', { a: 3 }], b: ['歇一夜再走', { p: 4 }] },
  56: { title: '尸山古井', text: '井沿上刻满取经人的名字。最末一行空着，字迹的凿痕还新。', a: ['刻上「齐天大圣」', { a: 3, hpLoss: .15 }], b: ['把井封上', { d: 3 }] },
  70: { title: '菩提残影', text: '那道斜月三星的背影一闪而过，只留下半句未尽的口诀。原来故师始终在看着你。', a: ['追上残影', { hair: 3 }], b: ['默记口诀', { a: 2, d: 2 }] },
  77: { title: '灵龟问夙缘', text: '老龟第三次出现。「你托我问佛的那句话，我问了。佛说，答案在你手里那根棒子放下之后。」', a: ['握紧棒子', { a: 4 }], b: ['松一松手', { d: 4 }] },
};

export const RELIC_FLOORS = { 5: 'three-point-blade', 32: 'dragon-shield', 79: 'lotus-scripture' };
export const SHOP_FLOORS = [10, 20, 29, 40, 50, 59, 68, 80];
export const DIFFS = {
  easy: { name: '观音护持', seal: '易', loss: .5, text: '战斗损血减半。想看完故事，选这个。' },
  normal: { name: '取经正道', seal: '中', loss: 1, text: '标准劫数。要算钥匙，也要算血。' },
  hard: { name: '心魔炽盛', seal: '难', loss: 1.2, text: '战斗损血加两成。每一步都要算。' },
};
