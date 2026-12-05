import type {IndexEntry, LearningPath} from '../src/schema.js';

export const fixtureEntries: IndexEntry[] = [
  {
    repo: 'someone/calculus-notes',
    title: 'Calculus',
    description: 'Single-variable and multivariable calculus, with LaTeX sources and PDFs.',
    descriptionZh: '单变量与多变量微积分，含 LaTeX 源文件与 PDF。',
    url: '/notes/math/calculus/',
    kind: 'notes',
    group: 'Course Notes',
    subject: 'Mathematics',
    course: 'Calculus',
    path: 'notes/math/calculus/2025-fall/someone/index.md',
  },
  {
    repo: 'someone/linear-algebra-notes',
    title: 'Linear Algebra',
    description: 'Vector spaces, matrices, linear maps, eigenvalues, and Jordan form.',
    descriptionZh: '向量空间、矩阵、线性映射、特征值与 Jordan 标准形。',
    url: '/notes/math/linear-algebra/',
    kind: 'notes',
    group: 'Course Notes',
    subject: 'Mathematics',
    course: 'Linear Algebra',
    path: 'notes/math/linear-algebra/2025-fall/someone/index.md',
  },
  {
    repo: 'someone/chem-notes',
    title: 'General Chemistry',
    description: 'Chemical thermodynamics, electrochemistry, and chemical kinetics.',
    descriptionZh: '化学热力学、电化学与化学动力学。',
    url: '/notes/chemistry/general-chemistry/',
    kind: 'notes',
    group: 'Course Notes',
    subject: 'Chemistry',
    course: 'General Chemistry',
  },
  {
    repo: 'someone/web-forager',
    title: 'web-forager',
    description: 'Read the public web politely, and hand an agent one clean record it can trust.',
    descriptionZh: '礼貌地读取公开网页，为 Agent 返回一条干净的记录。',
    url: '/tools/web-forager/',
    kind: 'tool',
    group: 'Tools',
    subject: '',
    course: 'AI Tools',
  },
];

export const fixturePaths: LearningPath[] = [
  {
    id: 'math-foundation',
    title: 'Mathematics foundation',
    titleZh: '数学基础',
    keywords: ['calculus', 'linear algebra', 'foundation', '微积分', '线性代数', '数学基础'],
    summary: 'Start with calculus and linear algebra; every later analysis course assumes both.',
    steps: [
      {url: '/notes/math/calculus/', why: 'Limits, derivatives, integrals - the calculation base.'},
      {url: '/notes/math/linear-algebra/', why: 'Vector spaces and matrices, shared by everything after.'},
    ],
  },
  {
    id: 'ai-tools',
    title: 'AI toolchain',
    titleZh: 'AI 工具链',
    keywords: ['ai', 'tool', 'agent', '工具', '自动化'],
    summary: 'Begin with skill orchestration, then add web access.',
    steps: [{url: '/tools/web-forager/', why: 'A reliable way to read the web.'}],
  },
];

export function fixtureSnapshotFiles(): {index: string; paths: string} {
  return {
    index: JSON.stringify({generatedAt: '2026-12-05T00:00:00.000Z', entries: fixtureEntries}),
    paths: JSON.stringify({paths: fixturePaths}),
  };
}
