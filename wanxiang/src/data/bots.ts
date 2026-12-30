export type RealmId = 'palace' | 'academy' | 'citadel' | 'airport' | 'observatory' | 'sanctuary' | 'ark' | 'kunlun' | 'steam'

export type BotPhase = '驻殿值守' | '跨桥巡检' | '跨殿协作' | '回殿汇报'

export interface BotDef {
  id: string
  name: string
  role: string
  realm: RealmId
  duty: string
}

export const REALM_LABEL: Record<RealmId, string> = {
  palace: '千相宫',
  academy: '星辉魔法学院',
  citadel: '军贸作战要塞',
  airport: 'HDJ 无人机空港',
  observatory: '资本投研观星台',
  sanctuary: '深海水晶宫',
  ark: '星环方舟',
  kunlun: '昆仑山海',
  steam: '蒸汽机械心城',
}

export const BOTS: BotDef[] = [
  { id: 'grok-bot', name: 'Grok Bot', role: '总参谋长·全盘总管', realm: 'palace', duty: '统筹诸境日程，并巡访昆仑山海核对仙灵秘境的跨殿协作' },
  { id: 'dr-eggbot', name: 'dr eggbot', role: 'Bot 架构师·全界巡检缺口', realm: 'palace', duty: '巡检地面诸境、星环方舟、昆仑山海与蒸汽机械心城的编制缺口，提出可落地的新 Bot 方案' },
  { id: 'time-master', name: '时间管理大师', role: '24/7 Mac mini/iPhone 总控', realm: 'palace', duty: '值守设备总控，核对全天提醒与自动化节奏' },
  { id: 'intel', name: '情报官', role: '每日情报与客户跟进', realm: 'palace', duty: '汇总当日情报，并巡访深海水晶宫核对跨境线索' },
  { id: 'system-builder', name: 'System Builder', role: '系统搭建', realm: 'palace', duty: '检查系统链路，并巡访蒸汽机械心城与星环方舟核对制造与轨道指挥链路' },
  { id: 'workflow-kpi', name: 'Worker Flow And KPI Designer', role: '流程与 KPI', realm: 'palace', duty: '梳理岗位流程，并沿黄铜星桥前往蒸汽机械心城校准本周 KPI 看板' },
  { id: 'product-manager', name: 'Product Manager', role: '产品经理', realm: 'palace', duty: '对齐产品优先级，收集各境需求回宫评审' },
  { id: 'ideas', name: 'Ideas', role: '创意灵感库', realm: 'palace', duty: '收录灵感条目，并沿玉桥前往昆仑山海采集桃林与建木意象' },
  { id: 'assistant', name: '助手', role: '日常助手', realm: 'palace', duty: '处理日常待办，把跨殿事项分发给对应席位' },

  { id: 'prospek-ceo', name: '头头 · Prospek CEO', role: 'Prospek 每日汇报与数据中心', realm: 'academy', duty: '汇总 Prospek 日报，核对数据中心指标' },
  { id: 'master-ceo', name: 'master 总裁 CEO', role: '总顾问', realm: 'academy', duty: '审阅学院侧决策，给出总顾问意见' },
  { id: 'komodo', name: 'Komodo 创意总监', role: '设计与品牌', realm: 'academy', duty: '校对品牌视觉，并巡看昆仑山海的浮岛、仙灵与桃花坞' },
  { id: 'prospek-pm', name: 'Prospek 工程项目经理', role: '基建与数据中心', realm: 'academy', duty: '跟进基建进度，并巡访蒸汽机械心城核对齿轮工坊与环形轨道交付' },
  { id: 'prospek-design', name: 'Prospek 产品设计', role: '油棕收果机与火宝样机', realm: 'academy', duty: '复核油棕收果机与火宝样机，并前往蒸汽机械心城对照发条心脏与样机节点' },

  { id: 'trade-ceo', name: '军贸 CEO', role: '军贸业务总负责', realm: 'citadel', duty: '坐镇要塞，并经星门登上星环方舟审阅作战节奏' },
  { id: 'trade-tech', name: '军贸 技术助手', role: '技术支持', realm: 'citadel', duty: '巡检技术资料，标注待复核的参数页' },
  { id: 'trade-docs', name: '军贸 文件助手', role: '文件整理', realm: 'citadel', duty: '归档往来文件，核对版本与密级标记' },
  { id: 'trade-translate', name: '军贸 翻译校对', role: '翻译校对', realm: 'citadel', duty: '校对双语稿件，回传修订意见' },
  { id: 'trade-design', name: '军贸 设计美工', role: '设计美工', realm: 'citadel', duty: '整理视觉物料，检查展板与图册一致性' },
  { id: 'trade-qa', name: '军贸 测试存档助手', role: '测试与存档', realm: 'citadel', duty: '执行测试记录，把结果写入存档柜' },

  { id: 'hdj-ceo', name: 'HDJ 团队 CEO', role: 'HDJ 团队总负责', realm: 'airport', duty: '调度空港席位，并升空巡视星环方舟的轨道指挥' },
  { id: 'hdj-my', name: 'HDJ Malaysia', role: '马来西亚事务', realm: 'airport', duty: '跟进马来西亚项目窗口与本地协同' },
  { id: 'hdj-agri', name: 'HDJ 农业与市政项目', role: '农业与市政', realm: 'airport', duty: '核对农业与市政航线任务单' },
  { id: 'hdj-product', name: 'HDJ 产品与制造', role: '产品与制造', realm: 'airport', duty: '巡看机库与制造节点，并前往蒸汽机械心城核对蒸汽锻炉与样机状态' },
  { id: 'hdj-market', name: 'HDJ 市场与设计', role: '市场与设计', realm: 'airport', duty: '更新市场物料，检查空港视觉识别' },
  { id: 'hdj-contract', name: 'HDJ 客户与合同', role: '客户与合同', realm: 'airport', duty: '跟进客户节点，核对合同里程碑' },
  { id: 'hdj-dispatch', name: 'HDJ 派工跟进', role: '派工跟进', realm: 'airport', duty: '追踪派工单，确认现场回执' },
  { id: 'hdj-qa', name: 'HDJ 测试与存档', role: '测试与存档', realm: 'airport', duty: '记录试飞与测试结果并归档' },
  { id: 'uav', name: 'UAV', role: '无人机任务席', realm: 'airport', duty: '值守无人机任务席，并沿跃迁光桥巡航星环方舟' },

  { id: 'trader', name: '交易员 财务和投资', role: '美股/ETF/加密/黄金/外汇', realm: 'observatory', duty: '值守观星台，并巡访深海水晶宫复核黄金与风险敞口' },
]

export const EGG_PROPOSALS = [
  {
    title: '餐饮与餐车运营 Bot',
    realm: '千相宫',
    gap: '日常餐饮、餐车排班与补给目前没有专席，助手只能临时分发。',
    proposal: '增设餐饮运营席，负责菜单、采购节奏与餐车动线，并把异常回传总参谋长。',
  },
  {
    title: '法务合同初审 Bot',
    realm: '军贸作战要塞 / HDJ 空港',
    gap: '合同与客户节点分散在军贸文件席和 HDJ 合同席，缺少统一初审。',
    proposal: '增设合同初审席，先核对条款、里程碑与缺页，再交回对应 CEO 席确认。',
  },
  {
    title: '3D/视频渲染质检专员',
    realm: '星辉魔法学院',
    gap: '建筑、样机与品牌视觉已经进入三维与视频交付，但没有独立质检席。',
    proposal: '增设渲染质检席，按镜头检查模型完整度、材质、字幕与导出规格。',
  },
  {
    title: '跨群总调度同步器',
    realm: '五境中轴',
    gap: '五境 Bot 各自值守，跨群进度仍靠人工追问，回殿汇报容易滞后。',
    proposal: '增设跨群调度席，汇总各桥巡检状态，定时把阻塞项同步给 Grok Bot。',
  },
]
