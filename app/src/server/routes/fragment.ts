import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { db } from '../storage/database.js';
import { AuthRequest } from '../middleware/auth.js';

export const fragmentRouter = Router();

// 20 个内置核心片段
const BUILTIN_FRAGMENTS = [
  // 方案框架
  { label: '项目背景', content: '随着业务的快速发展，现有系统在可扩展性、性能和运维效率方面面临挑战。为支撑未来业务增长，需对系统架构进行全面升级。', category: 'background', language: 'zh' },
  { label: '需求分析', content: '本方案主要满足以下核心需求：1. 高可用性：系统可用性需达到 99.99%；2. 可扩展性：支持水平扩展以应对流量增长；3. 安全性：满足等保三级合规要求；4. 可维护性：降低运维复杂度。', category: 'analysis', language: 'zh' },
  { label: '技术选型原则', content: '技术选型遵循以下原则：1. 成熟稳定：优先选择经过大规模验证的技术栈；2. 生态丰富：具备完善的社区和工具链支持；3. 性能卓越：满足业务性能指标要求；4. 成本可控：综合评估建设和运维成本。', category: 'design', language: 'zh' },
  { label: '架构设计理念', content: '本方案采用微服务架构设计理念，通过服务拆分实现业务模块的独立开发、部署和扩展。各服务通过轻量级 API 通信，降低耦合度，提升系统整体的弹性和可维护性。', category: 'design', language: 'zh' },
  { label: '部署方案概述', content: '基于 Kubernetes 容器编排平台，采用多可用区部署架构，确保服务的高可用性。通过 CI/CD 流水线实现自动化构建、测试和部署，缩短交付周期。', category: 'deployment', language: 'zh' },

  // 技术细节
  { label: 'API 网关设计', content: 'API 网关作为系统统一入口，负责请求路由、认证鉴权、流量控制和协议转换。采用 Kong/APISIX 等成熟网关产品，支持插件化扩展，满足定制化需求。', category: 'technical', language: 'zh' },
  { label: '服务注册与发现', content: '采用 Consul/Nacos 作为注册中心，实现服务的自动注册和健康检查。客户端通过负载均衡策略调用服务实例，支持灰度发布和蓝绿部署。', category: 'technical', language: 'zh' },
  { label: '配置中心', content: '集中管理各服务的配置信息，支持配置的动态刷新和版本管理。通过命名空间实现环境隔离，确保开发、测试、生产环境的配置安全可控。', category: 'technical', language: 'zh' },
  { label: '分布式事务方案', content: '采用 Saga 模式处理跨服务的分布式事务，通过事务协调器保证最终一致性。对于关键业务场景，结合 TCC 模式提供更强的数据一致性保障。', category: 'technical', language: 'zh' },
  { label: '日志与监控', content: '构建统一的日志收集和分析平台，采用 ELK/EFK 技术栈。集成 Prometheus + Grafana 实现指标监控和告警，通过 Jaeger/Zipkin 实现分布式链路追踪。', category: 'technical', language: 'zh' },

  // 安全与运维
  { label: '安全架构', content: '采用纵深防御策略，从网络安全、应用安全、数据安全和运维安全四个维度构建安全体系。实施零信任架构，所有访问均需认证和授权。', category: 'security', language: 'zh' },
  { label: '数据安全方案', content: '数据传输采用 TLS 加密，敏感数据存储使用 AES 加密。实施数据脱敏策略，确保非生产环境不包含真实敏感信息。定期进行安全审计和渗透测试。', category: 'security', language: 'zh' },
  { label: '灾备方案', content: '采用两地三中心灾备架构，主中心故障时自动切换至灾备中心。RPO ≤ 15 分钟，RTO ≤ 30 分钟。定期进行灾备演练，验证方案有效性。', category: 'deployment', language: 'zh' },
  { label: '容量规划', content: '基于业务增长预测和历史数据，制定未来 3-5 年的容量规划。采用弹性伸缩策略，根据负载自动调整资源，在保障性能的同时优化成本。', category: 'deployment', language: 'zh' },
  { label: '运维自动化', content: '通过 Ansible/Terraform 实现基础设施即代码，统一管理云资源和配置。建立自动化运维体系，包括自动扩缩容、自动修复、自动备份等能力。', category: 'operation', language: 'zh' },

  // 交付与质量
  { label: '质量管理策略', content: '建立全链路质量保障体系，包括单元测试、集成测试、性能测试和验收测试。引入代码审查和静态分析工具，确保代码质量和规范一致性。', category: 'quality', language: 'zh' },
  { label: '项目管理计划', content: '采用敏捷开发模式，以两周为一个迭代周期。每个迭代包含需求评审、设计、开发、测试和回顾环节。使用 JIRA/飞书进行任务跟踪和进度管理。', category: 'management', language: 'zh' },
  { label: '风险控制措施', content: '识别项目主要风险并制定应对措施：技术风险通过原型验证降低；进度风险通过缓冲管理控制；人员风险通过知识备份和交叉培训缓解。', category: 'management', language: 'zh' },
  { label: '成本分析', content: '从基础设施、软件许可、人力成本和运维成本四个维度进行 TCO 分析。通过容器化提高资源利用率，预计降低 30% 的总体拥有成本。', category: 'analysis', language: 'zh' },
  { label: '交付物清单', content: '方案交付物包括：1. 架构设计文档；2. 部署运维手册；3. 源代码及构建脚本；4. 测试报告；5. 培训材料。所有交付物通过知识库统一管理。', category: 'management', language: 'zh' },
];

fragmentRouter.post('/seed', (_req: AuthRequest, res) => {
  const existing = db.prepare('SELECT COUNT(*) as cnt FROM fragments').get() as any;
  if (existing.cnt > 0) {
    return res.json({ message: '片段库已存在，跳过初始化', count: existing.cnt });
  }
  const now = Date.now();
  const insert = db.prepare('INSERT INTO fragments (id, label, content, category, language, createdAt) VALUES (?, ?, ?, ?, ?, ?)');
  for (const f of BUILTIN_FRAGMENTS) {
    insert.run(uuid(), f.label, f.content, f.category, f.language, now);
  }
  res.json({ message: '片段库初始化完成', count: BUILTIN_FRAGMENTS.length });
});

fragmentRouter.get('/', (req: AuthRequest, res) => {
  const { category, language } = req.query;
  let sql = 'SELECT id, label, content, category, language FROM fragments WHERE 1=1';
  const params: any[] = [];
  if (category && category !== 'all') { sql += ' AND category = ?'; params.push(category); }
  if (language) { sql += ' AND language = ?'; params.push(language); }
  sql += ' ORDER BY category, label';
  const fragments = db.prepare(sql).all(...params);
  res.json({ fragments });
});

fragmentRouter.post('/', (req: AuthRequest, res) => {
  const { label, content, category, language } = req.body;
  if (!label || !content) return res.status(400).json({ error: 'label 和 content 必填' });
  const id = uuid();
  db.prepare('INSERT INTO fragments (id, label, content, category, language, createdAt) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, label, content, category || 'general', language || 'zh', Date.now());
  res.json({ id, label });
});

fragmentRouter.delete('/:id', (req: AuthRequest, res) => {
  db.prepare('DELETE FROM fragments WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});
