import ts from 'typescript';
import {
  readFile,
  writeFile,
  mkdir,
  rename,
  rm,
  realpath,
} from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

import { dataRoot, programRoot } from '../../scripts/data-paths.mjs';
import { assertResourceWritable } from '../../scripts/resource-format.mjs';
const defaultProject = dataRoot;
export const project = path.resolve(
  defaultProject,
);
export const source = path.join(project, 'content/site-data.ts');
const summariesSource = path.join(project, 'content/case-summaries.ts');
export const backups = path.join(project, 'content/backups');
export const revision = (text) =>
  createHash('sha256').update(text).digest('hex');
const normalizeHeroHeight = (value, fallback, minimum, maximum) =>
  Math.min(maximum, Math.max(minimum, Number.isFinite(value) ? value : fallback));
// Parse data literals only. Never execute the contents of a content file.
function literal(node) {
  if (
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node) ||
    ts.isParenthesizedExpression(node)
  )
    return literal(node.expression);
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    return node.text;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (node.kind === ts.SyntaxKind.NullKeyword) return null;
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (
    ts.isPrefixUnaryExpression(node) &&
    node.operator === ts.SyntaxKind.MinusToken
  )
    return -literal(node.operand);
  if (ts.isArrayLiteralExpression(node)) return node.elements.map(literal);
  if (ts.isObjectLiteralExpression(node))
    return Object.fromEntries(
      node.properties.map((p) => {
        if (
          !ts.isPropertyAssignment(p) ||
          (!ts.isIdentifier(p.name) && !ts.isStringLiteral(p.name))
        )
          throw Error('内容仅支持普通对象属性');
        if (['__proto__', 'constructor', 'prototype'].includes(p.name.text))
          throw Error('非法属性');
        return [p.name.text, literal(p.initializer)];
      }),
    );
  throw Error(
    '内容源包含不能安全编辑的表达式，请先适配：' + node.getText().slice(0, 60),
  );
}
export function parse(text) {
  const file = ts.createSourceFile(source, text, ts.ScriptTarget.Latest, true);
  if (file.parseDiagnostics.length) throw Error('内容 TypeScript 语法错误');
  const data = {},
    declarations = [];
  for (const statement of file.statements) {
    if (
      ts.isTypeAliasDeclaration(statement) ||
      ts.isInterfaceDeclaration(statement) ||
      ts.isImportDeclaration(statement)
    )
      declarations.push(statement.getText(file));
    else if (ts.isVariableStatement(statement)) {
      for (const d of statement.declarationList.declarations) {
        if (!ts.isIdentifier(d.name) || !d.initializer)
          throw Error('不支持的声明');
        data[d.name.text] = literal(d.initializer);
      }
    } else throw Error('内容源只能包含类型、导入和数据声明');
  }
  return { data, declarations };
}
export function serialize(data, declarations) {
  return (
    declarations.join('\n\n') +
    '\n\n' +
    Object.entries(data)
      .map(
        ([key, value]) =>
          `export const ${key}: ${key === 'stores' ? 'Store[]' : `SiteContent[${JSON.stringify(key)}]`} = ${JSON.stringify(value, null, 2)};`,
      )
      .join('\n\n') +
    '\n'
  );
}
export function serializeCaseSummaries(cases) {
  const summaries = cases.map(({ id, title, vehicle, productId, brandId, model, date, constructionDate, images, previewImages, visible, featured }) => ({
    id, title, vehicle, productId, brandId, model, date, constructionDate,
    coverImage: previewImages[0] || previewPath(images[0]) || '',
    previewImages: (previewImages.length ? previewImages : images).slice(0, 3).map(previewPath),
    photoCount: images.length, visible, featured: Boolean(featured),
  }));
  return `export type CaseSummary = {\n  id: string; title: string; vehicle: string; productId: string; brandId: string;\n  model: string; date: string; constructionDate: string; coverImage: string;\n  previewImages: string[]; photoCount: number; visible: boolean; featured: boolean;\n};\n\n// Generated from content/site-data.ts by the local content editor. Keep only\n// fields needed by client-rendered case cards and the homepage.\nexport const caseSummaries: CaseSummary[] = ${JSON.stringify(summaries, null, 2)};\n`;
}
function previewPath(url = '') {
  return url.startsWith('/assets/content/') && !/^https?:\/\//.test(url)
    ? url.replace(/\.(?:jpe?g|png|webp|avif)$/i, '.preview.webp')
    : url;
}
export async function read() {
  const text = await readFile(source, 'utf8');
  const parsed = parse(text);
  parsed.data.cases?.forEach((item) => { if (typeof item.featured !== 'boolean') item.featured = false; if (typeof item.productId !== 'string') item.productId = ''; if (typeof item.brandId !== 'string') item.brandId = ''; if (typeof item.model !== 'string') item.model = ''; });
  Object.values(parsed.data.site?.pageHeroes || {}).forEach((hero) => { hero.desktopHeroMinHeight = normalizeHeroHeight(hero.desktopHeroMinHeight, 420, 320, 720); hero.mobileHeroMinHeight = normalizeHeroHeight(hero.mobileHeroMinHeight, 360, 260, 520); });
  Object.values(parsed.data.site?.pageHeroes || {}).forEach((hero) => {
    for (const key of ['desktopHeroTextPositionY', 'mobileHeroTextPositionY']) hero[key] = Number.isFinite(hero[key]) ? Math.min(100, Math.max(0, hero[key])) : 100;
  });
  if (!Array.isArray(parsed.data.carBrands)) parsed.data.carBrands = [];
  return { ...parsed, revision: revision(text), text };
}
export async function assetFile(url) {
  if (
    !/^\/assets\/[a-zA-Z0-9_./-]+$/.test(url) ||
    url.includes('..') ||
    url.includes('//')
  )
    throw Error('非法素材路径');
  const base = await realpath(path.join(project, 'public/assets'));
  const target = await realpath(path.join(project, 'public', url));
  if (!target.startsWith(base + path.sep)) throw Error('素材路径越界');
  return target;
}
export function references(data, url, prefix = '') {
  if (typeof data === 'string') return data === url ? [prefix] : [];
  if (!data || typeof data !== 'object') return [];
  return Object.entries(data).flatMap(([key, value]) =>
    references(value, url, prefix ? `${prefix}.${key}` : key),
  );
}
export async function validate(data, original) {
  function shape(value, model, at) {
    if (/\.stores\.\d+\.(image|latitude|longitude)$/.test(at)) {
      if (
        value !== null &&
        typeof value !== (at.endsWith('.image') ? 'string' : 'number')
      )
        throw Error(`${at}: 类型错误`);
      return;
    }
    if (model === null) {
      if (
        value !== null &&
        typeof value !== (at.endsWith('.image') ? 'string' : 'number')
      )
        throw Error(`${at}: 类型错误`);
      return;
    }
    if (Array.isArray(model)) {
      if (!Array.isArray(value)) throw Error(`${at}: 应为列表`);
      if (value.length > 1000) throw Error('列表过长');
      value.forEach((item, i) => {
        if (model.length) shape(item, model[0], `${at}.${i}`);
      });
      return;
    }
    if (typeof model === 'object') {
      if (!value || typeof value !== 'object' || Array.isArray(value))
        throw Error(`${at}: 应为对象`);
      const optionalProductFields = /^content\.products\.\d+$/.test(at) ? ['homeFeatures', 'caseFilterEnabled'] : [];
      if (Object.keys(value).filter((key) => !optionalProductFields.includes(key)).sort().join() !== Object.keys(model).filter((key) => !optionalProductFields.includes(key)).sort().join())
        throw Error(`${at}: 字段结构不匹配`);
      for (const key of Object.keys(model).filter(key => !optionalProductFields.includes(key)))
        shape(value[key], model[key], `${at}.${key}`);
    } else if (typeof value !== typeof model) throw Error(`${at}: 类型错误`);
  }
  shape(data, original, 'content');
  for (const [page, hero] of Object.entries(data.site.pageHeroes || {})) {
    if (![hero.desktopHeroTextPositionY, hero.mobileHeroTextPositionY].every((value) => Number.isFinite(value) && value >= 0 && value <= 100)) throw Error(`${page}: Hero 标题组垂直位置应在 0 到 100 之间`);
    if (!['left', 'center'].includes(hero.titleAlign) || !['left', 'center'].includes(hero.descriptionAlign) || !['left', 'center'].includes(hero.mobileTitleAlign) || !['left', 'center'].includes(hero.mobileDescriptionAlign)) throw Error(`${page}: Hero 对齐方式错误`);
    if (![hero.titlePositionX, hero.descriptionPositionX, hero.mobileTitlePositionX, hero.mobileDescriptionPositionX].every((value) => typeof value === 'number' && value >= 0 && value <= 100)) throw Error(`${page}: Hero 水平位置应在 0 到 100 之间`);
    if (!(typeof hero.desktopHeroMinHeight === 'number' && hero.desktopHeroMinHeight >= 320 && hero.desktopHeroMinHeight <= 720)) throw Error(`${page}: 桌面 Hero 高度应在 320 到 720 之间`);
    if (!(typeof hero.mobileHeroMinHeight === 'number' && hero.mobileHeroMinHeight >= 260 && hero.mobileHeroMinHeight <= 520)) throw Error(`${page}: 手机 Hero 高度应在 260 到 520 之间`);
  }
  const pending = [];
  async function walk(value, at = '') {
    if (Array.isArray(value)) {
      const ids = value
        .filter((v) => v && typeof v === 'object' && 'id' in v)
        .map((v) => v.id);
      if (
        ids.some((id) => !/^[a-z0-9-]+$/.test(id)) ||
        new Set(ids).size !== ids.length
      )
        throw Error(`${at}: ID 必须唯一且仅含英文小写、数字和连字符`);
      return Promise.all(value.map((v, i) => walk(v, `${at}.${i}`)));
    }
    if (value && typeof value === 'object')
      return Promise.all(
        Object.entries(value).map(([k, v]) => walk(v, at ? `${at}.${k}` : k)),
      );
    if (typeof value === 'number' && !Number.isFinite(value))
      throw Error(`${at}: 非法数字`);
    if (typeof value !== 'string') return;
    const key = at.split('.').at(-1);
    if (value.length > 100000) throw Error(`${at}: 内容过长`);
    if (key === 'status' && !['published', 'placeholder'].includes(value))
      throw Error('非法内容状态');
    if (key === 'status' && value === 'placeholder')
      pending.push(`${at}: Placeholder`);
    if (
      [
        'name',
        'title',
        'description',
        'address',
        'image',
        'desktopImage',
      ].includes(key) &&
      !value.trim()
    )
      pending.push(`${at}: 未填写`);
    const isAsset =
      /^(image|desktopImage|mobileImage|poster|logo|qrcode|ogImage)$/.test(
        key,
      ) || /\.(images|previewImages|detailImages)\.\d+$/.test(at) || at === 'home.video.src';
    if (isAsset && value) {
      const remoteCaseImage = /^cases\.\d+\.(images|previewImages)\.\d+$/.test(at) && value.startsWith('https://');
      if (remoteCaseImage) {
        const url = new URL(value);
        if (!url.hostname || url.username || url.password || /[\s<>"'\\]/.test(value)) throw Error(`${at}: 非法案例图片 URL`);
      } else {
        try { await assetFile(value); }
        catch (error) { throw Error(`${at}: 图片不存在或无法读取（${value}）`, { cause: error }); }
      }
    }
    if (
      (key.endsWith('Link') || ['href', 'canonical', 'src'].includes(key)) &&
      value
    ) {
      if (
        !/^(\/(?!\/)|#[\w-]|https:\/\/)/.test(value) ||
        /[\\\s<>"']|\.\.|localhost|127\.0\.0\.1/i.test(value)
      )
        throw Error(`${at}: 非法链接`);
    if (at === 'home.video.src' && !/^\/assets\/videos\/[a-z0-9.-]+\.(mp4|webm)$/.test(value)) throw Error('视频必须是本地 MP4 或 WebM 素材路径');
    if (at === 'home.video.type' && value !== 'local') throw Error('当前仅支持本地视频');
    }
  }
  await walk(data);
  for (const store of data.stores) {
    const keys = [
      'id',
      'province',
      'city',
      'name',
      'address',
      'phone',
      'email',
      'businessHours',
      'latitude',
      'longitude',
      'image',
      'status',
    ];
    if (Object.keys(store).sort().join() !== keys.sort().join())
      throw Error('门店字段结构错误');
    for (const k of keys.filter(
      (k) => !['latitude', 'longitude', 'image'].includes(k),
    ))
      if (typeof store[k] !== 'string') throw Error('门店字段类型错误');
    for (const [k, limit] of [
      ['latitude', 90],
      ['longitude', 180],
    ])
      if (
        store[k] !== null &&
        (typeof store[k] !== 'number' || Math.abs(store[k]) > limit)
      )
        throw Error('经纬度不合法');
    if (store.image !== null && typeof store.image !== 'string')
      throw Error('门店图片类型错误');
  }
  const seriesIds = new Set(data.productSeries.map((series) => series.id.toLowerCase()));
  if (!data.productSeries.every((series) => /^[a-z0-9-]+$/.test(series.id) && typeof series.name === 'string' && typeof series.englishName === 'string' && typeof series.description === 'string' && typeof series.enabled === 'boolean' && typeof series.showOnHome === 'boolean')) throw Error('系列字段错误');
  for (const p of data.products) {
    if (!seriesIds.has(p.series.toLowerCase())) throw Error(`${p.id}: 产品系列 “${p.series}” 不存在`);
    if (!['seriesLabel', 'thickness', 'warranty', 'material', 'coating', 'adhesive'].every((key) => typeof p[key] === 'string')) throw Error('产品参数字段错误');
    if (p.caseFilterEnabled !== undefined && typeof p.caseFilterEnabled !== 'boolean') throw Error('案例产品筛选字段错误');
    if (p.homeFeatures !== undefined && (!Array.isArray(p.homeFeatures) || p.homeFeatures.length > 6 || !p.homeFeatures.every((item) => item && typeof item.id === 'string' && typeof item.title === 'string' && typeof item.description === 'string'))) throw Error('首页产品特点字段错误');
    if (
      ![p.tags, p.features, p.detailImages].every(
        (a) => Array.isArray(a) && a.every((v) => typeof v === 'string'),
      )
    )
      throw Error('产品列表字段错误');
    if (
      !p.specs.every(
        (v) =>
          v &&
          Object.keys(v).sort().join() === 'name,value' &&
          typeof v.name === 'string' &&
          typeof v.value === 'string',
      )
    )
      throw Error('参数应为名称、值');
  }
  for (const c of data.cases) {
    if (c.visible && !c.title.trim()) throw Error(`cases.${data.cases.indexOf(c)}.title: 显示中的案例必须填写名称`);
    if (!['productId', 'brandId', 'model'].every((key) => typeof c[key] === 'string')) throw Error('案例筛选字段类型错误');
    if (c.productId && !data.products.some((product) => product.id === c.productId)) throw Error('案例关联产品不存在');
    if (c.brandId && !data.carBrands.some((brand) => brand.id === c.brandId)) throw Error('案例关联品牌不存在');
    if (c.constructionDate && !/^\d{4}\.\d{2}$/.test(c.constructionDate)) throw Error('施工时间格式应为 YYYY.MM');
    if (!Array.isArray(c.images) || !c.images.every((v) => typeof v === 'string')) throw Error('案例图库类型错误');
    if (!Array.isArray(c.previewImages) || !c.previewImages.every((v) => typeof v === 'string')) throw Error('案例预览图类型错误');
    if (c.previewImages.length > 3 || c.previewImages.some((v) => !c.images.includes(v))) throw Error('案例预览图必须来自案例图片且不超过 3 张');
    if (c.visible && !c.images.length) throw Error('显示中的案例至少需要一张图片');
  }
  return pending;
}
let saving = false;
export async function save(data, expected, { beforeRename } = {}) {
  assertResourceWritable(project);
  if (saving) throw Error('正在保存，请稍后');
  saving = true;
  const temp = source + '.tmp';
  const summariesTemp = summariesSource + '.tmp';
  try {
    const current = await read();
    if (current.revision !== expected)
      throw Error('文件已被其他窗口修改，请重新读取后编辑');
    const warnings = await validate(data, current.data);
    const text = serialize(data, current.declarations);
    const summariesText = serializeCaseSummaries(data.cases);
    parse(text);
    const options = {
      noEmit: true,
      strict: true,
      skipLibCheck: true,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      types: [],
    };
    const host = ts.createCompilerHost(options);
    const originalRead = host.readFile.bind(host);
    const originalExists = host.fileExists.bind(host);
    host.fileExists = filename => path.resolve(filename) === path.join(project, 'content/types.ts') || originalExists(filename);
    host.readFile = (filename) =>
      path.resolve(filename) === source ? text : path.resolve(filename) === path.join(project, 'content/types.ts') ? originalRead(path.join(programRoot, 'content/types.ts')) : originalRead(filename);
    const diagnostics = ts.getPreEmitDiagnostics(
      ts.createProgram([source], options, host),
    );
    if (diagnostics.length)
      throw Error(
        '内容类型校验失败：' +
          ts.flattenDiagnosticMessageText(diagnostics[0].messageText, ' '),
      );
    assertResourceWritable(project);
    await writeFile(temp, text, { flag: 'wx' });
    await writeFile(summariesTemp, summariesText, { flag: 'wx' });
    if (beforeRename) await beforeRename();
    if (revision(await readFile(source, 'utf8')) !== current.revision)
      throw Error('保存期间源文件发生变化');
    assertResourceWritable(project);
    await mkdir(backups, { recursive: true });
    await writeFile(
      path.join(backups, `site-data.${new Date().toISOString().replace(/[:.]/g, '-')}.bak`),
      current.text,
      { flag: 'wx' },
    );
    assertResourceWritable(project);
    const previousSummaries = await readFile(summariesSource).catch(e => { if (e.code !== 'ENOENT') throw e; });
    await rename(temp, source);
    try {
    await rename(summariesTemp, summariesSource);
    // The editor must only report success after the actual content source can
    // be parsed back from disk; never trust the in-memory request payload.
    const verified = await read();
    if (JSON.stringify(verified.data) !== JSON.stringify(data))
      throw Error('内容写入后回读不一致，未确认保存成功');
    return { data: verified.data, revision: verified.revision, warnings };
    } catch (error) {
      await writeFile(source, current.text);
      if (previousSummaries) await writeFile(summariesSource, previousSummaries);
      else await rm(summariesSource, { force: true });
      throw error;
    }
  } finally {
    await rm(temp, { force: true });
    await rm(summariesTemp, { force: true });
    saving = false;
  }
}
