export interface DefaultMasterTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  params: {
    colorScheme: {
      background: string;
      textColor: string;
      headingColor: string;
      accentColor: string;
      secondaryColor: string;
    };
    typography: {
      headingFont: string;
      bodyFont: string;
      headingSize: string;
      bodySize: string;
    };
    layout: {
      alignment: string;
      margins: string;
      contentStyle: string;
    };
    visualStyle: {
      style: string;
      cornerRadius: string;
      shadow: string;
    };
  };
}

export const DEFAULT_TEMPLATES: DefaultMasterTemplate[] = [
  {
    id: 'builtin_1',
    name: '深蓝商务',
    description: '深蓝色渐变背景，白色文字，适合正式商务场合',
    category: '商务',
    params: {
      colorScheme: { background: '#0A1628', textColor: '#E2E8F0', headingColor: '#FFFFFF', accentColor: '#3B82F6', secondaryColor: '#94A3B8' },
      typography: { headingFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC', headingSize: '36px', bodySize: '16px' },
      layout: { alignment: 'left', margins: '48px', contentStyle: 'clean' },
      visualStyle: { style: 'gradient', cornerRadius: '0', shadow: 'subtle' },
    },
  },
  {
    id: 'builtin_2',
    name: '极简白',
    description: '纯白背景，灰色文字，极简干净的设计风格',
    category: '商务',
    params: {
      colorScheme: { background: '#FFFFFF', textColor: '#4A5568', headingColor: '#1A202C', accentColor: '#3182CE', secondaryColor: '#A0AEC0' },
      typography: { headingFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC', headingSize: '34px', bodySize: '15px' },
      layout: { alignment: 'left', margins: '56px', contentStyle: 'clean' },
      visualStyle: { style: 'minimal', cornerRadius: '0', shadow: 'none' },
    },
  },
  {
    id: 'builtin_3',
    name: '商务灰',
    description: '浅灰背景，深蓝点缀，低调专业的商务风格',
    category: '商务',
    params: {
      colorScheme: { background: '#F7F8FA', textColor: '#4A5568', headingColor: '#1E293B', accentColor: '#1E40AF', secondaryColor: '#94A3B8' },
      typography: { headingFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC', headingSize: '32px', bodySize: '15px' },
      layout: { alignment: 'left', margins: '48px', contentStyle: 'standard' },
      visualStyle: { style: 'flat', cornerRadius: '4px', shadow: 'subtle' },
    },
  },
  {
    id: 'builtin_4',
    name: '稳重蓝',
    description: '深蓝到中蓝渐变，白色文字，专业稳重的科技感',
    category: '商务',
    params: {
      colorScheme: { background: '#1A365D', textColor: '#E2E8F0', headingColor: '#FFFFFF', accentColor: '#4299E1', secondaryColor: '#A0C4E8' },
      typography: { headingFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC', headingSize: '36px', bodySize: '16px' },
      layout: { alignment: 'center', margins: '40px', contentStyle: 'standard' },
      visualStyle: { style: 'gradient', cornerRadius: '6px', shadow: 'subtle' },
    },
  },
  {
    id: 'builtin_5',
    name: '高端黑',
    description: '深黑底色，金色点缀，奢华高端的设计调性',
    category: '商务',
    params: {
      colorScheme: { background: '#1A1A2E', textColor: '#E8E0D0', headingColor: '#F5E6C8', accentColor: '#C9A96E', secondaryColor: '#7A7A8A' },
      typography: { headingFont: 'Noto Serif SC', bodyFont: 'Noto Sans SC', headingSize: '38px', bodySize: '16px' },
      layout: { alignment: 'center', margins: '56px', contentStyle: 'clean' },
      visualStyle: { style: 'minimal', cornerRadius: '0', shadow: 'none' },
    },
  },
  {
    id: 'builtin_6',
    name: '金融绿',
    description: '深绿色调，金色点缀，适合金融投资领域',
    category: '商务',
    params: {
      colorScheme: { background: '#0D2818', textColor: '#D4EDDA', headingColor: '#FFFFFF', accentColor: '#2D8A4E', secondaryColor: '#8FCB9E' },
      typography: { headingFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC', headingSize: '34px', bodySize: '15px' },
      layout: { alignment: 'left', margins: '48px', contentStyle: 'clean' },
      visualStyle: { style: 'flat', cornerRadius: '4px', shadow: 'subtle' },
    },
  },
  {
    id: 'builtin_7',
    name: '渐变紫',
    description: '深紫到紫罗兰渐变，现代感强，适合创新项目',
    category: '创意',
    params: {
      colorScheme: { background: '#2D1B69', textColor: '#E9D8FD', headingColor: '#FFFFFF', accentColor: '#9F7AEA', secondaryColor: '#B794F4' },
      typography: { headingFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC', headingSize: '36px', bodySize: '16px' },
      layout: { alignment: 'center', margins: '48px', contentStyle: 'standard' },
      visualStyle: { style: 'gradient', cornerRadius: '8px', shadow: 'prominent' },
    },
  },
  {
    id: 'builtin_8',
    name: '活力橙',
    description: '暖橙色搭配白色，活力四射的创意风格',
    category: '创意',
    params: {
      colorScheme: { background: '#FFF7ED', textColor: '#5A3E2B', headingColor: '#C2410C', accentColor: '#EA580C', secondaryColor: '#FDBA74' },
      typography: { headingFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC', headingSize: '34px', bodySize: '15px' },
      layout: { alignment: 'left', margins: '40px', contentStyle: 'card-based' },
      visualStyle: { style: 'flat', cornerRadius: '12px', shadow: 'subtle' },
    },
  },
  {
    id: 'builtin_9',
    name: '多彩撞色',
    description: '多色撞色设计，明亮活泼，适合创意提案',
    category: '创意',
    params: {
      colorScheme: { background: '#FFFFFF', textColor: '#2D3748', headingColor: '#1A202C', accentColor: '#FF6B6B', secondaryColor: '#4ECDC4' },
      typography: { headingFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC', headingSize: '36px', bodySize: '16px' },
      layout: { alignment: 'center', margins: '40px', contentStyle: 'card-based' },
      visualStyle: { style: 'material', cornerRadius: '8px', shadow: 'prominent' },
    },
  },
  {
    id: 'builtin_10',
    name: '柔和粉彩',
    description: '马卡龙色系，柔和温暖，适合内部沟通或社媒',
    category: '创意',
    params: {
      colorScheme: { background: '#FFFBEB', textColor: '#5D4E37', headingColor: '#92400E', accentColor: '#F472B6', secondaryColor: '#A7F3D0' },
      typography: { headingFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC', headingSize: '32px', bodySize: '15px' },
      layout: { alignment: 'center', margins: '48px', contentStyle: 'clean' },
      visualStyle: { style: 'minimal', cornerRadius: '16px', shadow: 'subtle' },
    },
  },
  {
    id: 'builtin_11',
    name: '霓虹暗色',
    description: '深色背景 + 霓虹配色，科技感极强',
    category: '创意',
    params: {
      colorScheme: { background: '#0D0D2B', textColor: '#CFD8E3', headingColor: '#FFFFFF', accentColor: '#00FF88', secondaryColor: '#7B61FF' },
      typography: { headingFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC', headingSize: '38px', bodySize: '16px' },
      layout: { alignment: 'left', margins: '48px', contentStyle: 'clean' },
      visualStyle: { style: '3d', cornerRadius: '4px', shadow: 'prominent' },
    },
  },
  {
    id: 'builtin_12',
    name: '医疗蓝',
    description: '浅蓝洁净背景，深蓝点缀，适合医疗健康领域',
    category: '专业',
    params: {
      colorScheme: { background: '#E8F4F8', textColor: '#2D3748', headingColor: '#1A202C', accentColor: '#2B6CB0', secondaryColor: '#63B3ED' },
      typography: { headingFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC', headingSize: '32px', bodySize: '15px' },
      layout: { alignment: 'left', margins: '40px', contentStyle: 'clean' },
      visualStyle: { style: 'flat', cornerRadius: '8px', shadow: 'subtle' },
    },
  },
  {
    id: 'builtin_13',
    name: '学术古典',
    description: '米白底色 + 深棕文字，传统学术风格的正式文档',
    category: '专业',
    params: {
      colorScheme: { background: '#F8F5F0', textColor: '#4A3B32', headingColor: '#2D1B14', accentColor: '#8B4513', secondaryColor: '#A0897A' },
      typography: { headingFont: 'Noto Serif SC', bodyFont: 'Noto Serif SC', headingSize: '34px', bodySize: '15px' },
      layout: { alignment: 'left', margins: '56px', contentStyle: 'dense' },
      visualStyle: { style: 'minimal', cornerRadius: '0', shadow: 'none' },
    },
  },
  {
    id: 'builtin_14',
    name: '自然绿',
    description: '浅绿背景，深绿文字，生态环保主题',
    category: '专业',
    params: {
      colorScheme: { background: '#F0FDF4', textColor: '#365314', headingColor: '#14532D', accentColor: '#22C55E', secondaryColor: '#86EFAC' },
      typography: { headingFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC', headingSize: '32px', bodySize: '15px' },
      layout: { alignment: 'left', margins: '48px', contentStyle: 'clean' },
      visualStyle: { style: 'flat', cornerRadius: '8px', shadow: 'subtle' },
    },
  },
  {
    id: 'builtin_15',
    name: '政务红',
    description: '深红搭配深蓝，庄重严肃的政府风格',
    category: '专业',
    params: {
      colorScheme: { background: '#FFFFFF', textColor: '#333333', headingColor: '#B71C1C', accentColor: '#C62828', secondaryColor: '#1A237E' },
      typography: { headingFont: 'Noto Serif SC', bodyFont: 'Noto Sans SC', headingSize: '34px', bodySize: '16px' },
      layout: { alignment: 'center', margins: '48px', contentStyle: 'standard' },
      visualStyle: { style: 'flat', cornerRadius: '0', shadow: 'none' },
    },
  },
  {
    id: 'builtin_16',
    name: '高端铂金',
    description: '银灰搭配金色，低调奢华的商务调性',
    category: '商务',
    params: {
      colorScheme: { background: '#1C1C1C', textColor: '#D4D4D4', headingColor: '#F5F5F5', accentColor: '#C9A96E', secondaryColor: '#6B6B6B' },
      typography: { headingFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC', headingSize: '36px', bodySize: '15px' },
      layout: { alignment: 'left', margins: '56px', contentStyle: 'clean' },
      visualStyle: { style: 'minimal', cornerRadius: '0', shadow: 'subtle' },
    },
  },
  {
    id: 'builtin_17',
    name: '玻璃态',
    description: '毛玻璃效果，半透明层次感，现代UI趋势',
    category: '现代',
    params: {
      colorScheme: { background: '#F0F4FF', textColor: '#2D3748', headingColor: '#1A202C', accentColor: '#667EEA', secondaryColor: '#A0AEC0' },
      typography: { headingFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC', headingSize: '34px', bodySize: '15px' },
      layout: { alignment: 'center', margins: '40px', contentStyle: 'card-based' },
      visualStyle: { style: 'glass', cornerRadius: '16px', shadow: 'prominent' },
    },
  },
  {
    id: 'builtin_18',
    name: '毛玻璃暗',
    description: '暗色毛玻璃效果，高级科技感',
    category: '现代',
    params: {
      colorScheme: { background: '#0F172A', textColor: '#CBD5E1', headingColor: '#F1F5F9', accentColor: '#38BDF8', secondaryColor: '#64748B' },
      typography: { headingFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC', headingSize: '36px', bodySize: '16px' },
      layout: { alignment: 'left', margins: '48px', contentStyle: 'standard' },
      visualStyle: { style: 'glass', cornerRadius: '12px', shadow: 'prominent' },
    },
  },
  {
    id: 'builtin_19',
    name: '暗色渐变',
    description: '深色蓝紫渐变，充满科技感的现代风格',
    category: '现代',
    params: {
      colorScheme: { background: '#0F0F23', textColor: '#C4C4D4', headingColor: '#E0E0F0', accentColor: '#818CF8', secondaryColor: '#6B7280' },
      typography: { headingFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC', headingSize: '36px', bodySize: '16px' },
      layout: { alignment: 'center', margins: '48px', contentStyle: 'clean' },
      visualStyle: { style: 'gradient', cornerRadius: '6px', shadow: 'subtle' },
    },
  },
  {
    id: 'builtin_20',
    name: '红蓝撞色',
    description: '强烈的红蓝对比，大胆醒目的设计风格',
    category: '现代',
    params: {
      colorScheme: { background: '#FFFFFF', textColor: '#2D3748', headingColor: '#1A202C', accentColor: '#E53E3E', secondaryColor: '#3182CE' },
      typography: { headingFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC', headingSize: '38px', bodySize: '16px' },
      layout: { alignment: 'center', margins: '40px', contentStyle: 'card-based' },
      visualStyle: { style: 'material', cornerRadius: '8px', shadow: 'prominent' },
    },
  },
];
