const $ = (id) => document.getElementById(id);
const EDITOR_VERSION = await fetch('/api/version', {cache:'no-store'}).then(r => r.json()).then(v => v.editor || '').catch(() => '');
let data,
  baseline,
  revision,
  token,
  busy = false,
  connected = false,
  serviceOutdated = false,
  resourceFormat = null,
  activeCaseId = localStorage.getItem('voocoo-editor-case') || '',
  caseEditing = false,
  activeSeriesEditor = localStorage.getItem('voocoo-editor-series') || 'U',
  activeProductId = localStorage.getItem('voocoo-editor-product') || '',
  caseImageView = localStorage.getItem('voocoo-editor-case-view') || 'thumb',
  heroPreviewMode = 'desktop',
  section = localStorage.getItem('voocoo-editor-section') || 'home.banner',
  saveStatus = '';
const caseListState = { query: '', product: '', brand: '', page: 1 };
const selectedCaseIds = new Set();
const navigation = [
  ['home', '首页', [['home.banner', 'Banner'], ['home.products', '产品展示'], ['home.cases', '案例展示']]],
  ['video', '宣传视频'],
  ['products', '产品', [['products.hero', '页面 Hero'], ['products.series', '系列管理'], ['products.manage', '产品管理'], ['products.images', '产品详情图片']]],
  ['cases', '案例', [['cases.hero', '页面 Hero'], ['cases.manage', '案例管理'], ['cases.filters', '筛选配置', [['cases.filters.products', '产品筛选'], ['cases.filters.brands', '汽车品牌']]]]],
  ['stores', '门店', [['stores.hero', '页面 Hero'], ['stores.manage', '门店管理']]],
  ['brand', '品牌介绍'],
  ['company', '联系我们 / Footer', [['company.info', '公司信息'], ['company.navigation', 'Footer 导航'], ['company.qr', '二维码']]],
  ['seo', 'SEO', [['seo.home', '首页'], ['seo.products', '产品'], ['seo.cases', '案例'], ['seo.stores', '门店']]],
  ['site', '站点设置'],
];
const sectionTitles = Object.fromEntries(navigation.flatMap(([key, title, children = []]) => [[key, title], ...children.flatMap(([childKey, childTitle, grandchildren = []]) => [[childKey, childTitle], ...grandchildren.map(([grandKey, grandTitle]) => [grandKey, grandTitle])])]));
const sectionDefaults = { home: 'home.banner', products: 'products.manage', cases: 'cases.manage', stores: 'stores.manage', company: 'company.info', seo: 'seo.home' };
const heroLayoutDefaults = {
  products: { titleAlign: 'center', titlePositionX: 50, descriptionAlign: 'center', descriptionPositionX: 50, mobileTitleAlign: 'left', mobileTitlePositionX: 0, mobileDescriptionAlign: 'left', mobileDescriptionPositionX: 0, desktopHeroMinHeight: 420, mobileHeroMinHeight: 360, desktopHeroTextPositionY: 100, mobileHeroTextPositionY: 100 },
  cases: { titleAlign: 'left', titlePositionX: 0, descriptionAlign: 'left', descriptionPositionX: 0, mobileTitleAlign: 'left', mobileTitlePositionX: 0, mobileDescriptionAlign: 'left', mobileDescriptionPositionX: 0, desktopHeroMinHeight: 420, mobileHeroMinHeight: 360, desktopHeroTextPositionY: 100, mobileHeroTextPositionY: 100 },
  stores: { titleAlign: 'left', titlePositionX: 0, descriptionAlign: 'left', descriptionPositionX: 0, mobileTitleAlign: 'left', mobileTitlePositionX: 0, mobileDescriptionAlign: 'left', mobileDescriptionPositionX: 0, desktopHeroMinHeight: 420, mobileHeroMinHeight: 360, desktopHeroTextPositionY: 100, mobileHeroTextPositionY: 100 },
};
const sections = {
  home: '首页',
  video: '宣传视频',
  products: '产品',
  cases: '案例',
  stores: '门店',
  brand: '品牌介绍',
  company: '联系我们 / Footer',
  seo: 'SEO',
  site: '站点设置',
};
const labels = {
  heroSlides: 'Hero Banner',
  stories: '首页资讯',
  video: '品牌影片',
  productIntro: '首页产品模块',
  benefits: '产品优点（可增删）',
  enabled: '启用视频',
  showOnHome: '首页展示',
  type: '视频来源',
  sections: '内容 Section',
  id: '唯一 ID',
  eyebrow: '顶部小标题',
  title: '标题',
  highlight: '重点文字',
  subtitle: '副标题',
  description: '简介 / 描述',
  desktopImage: 'PC 图片',
  desktopImageScale: 'PC 图片缩放',
  mobileImage: '手机端图片（Mobile）',
  ctaPrimary: '主按钮文字',
  ctaPrimaryLink: '点击整张 Banner 后跳转链接（空值默认产品页）',
  ctaSecondary: '次按钮文字',
  ctaSecondaryLink: '次按钮链接（空值保留原行为）',
  detail: '原按钮详情名称',
  status: '资料状态',
  name: '名称',
  number: '显示编号',
  englishName: '英文名称',
  category: '系列 / 分类',
  image: '图片',
  tags: '标签',
  features: '产品卖点',
  homeFeatures: '首页产品特点',
  specs: '产品参数',
  value: '参数值',
  detailContent: '详细介绍',
  caseFilterEnabled: '用于案例筛选',
  detailImages: '产品详情图片',
  vehicle: '车型',
  product: '使用产品',
  store: '施工门店',
  date: '日期',
  constructionDate: '施工时间（YYYY.MM）',
  images: '案例图片',
  previewImages: '列表预览图片（最多 3 张）',
  featured: '首页推荐',
  visible: '在案例页显示',
  province: '省份',
  city: '城市',
  address: '地址',
  phone: '联系电话',
  businessHours: '营业时间',
  longitude: '经度',
  latitude: '纬度',
  text: '正文',
  layout: '图片位置',
  companyName: '公司名称',
  email: '邮箱',
  wechat: '微信',
  qrcode: '公众号二维码',
  qrCodes: '二维码 / 社交媒体',
  image: '二维码图片',
  visible: '在网站中显示',
  copyright: '版权信息',
  icp: 'ICP备案',
  brandChinese: '品牌中文',
  brandEnglish: '品牌英文',
  logo: 'Logo',
  innerHeroHeights: '页面顶部高度（桌面端）',
  products: '产品介绍页高度（px）',
  cases: '案例分享页高度（px）',
  textSizes: '文字字号',
  navigation: '导航',
  href: '链接',
  label: '文字',
  poster: '影片封面',
  src: '视频文件',
  canonical: 'Canonical',
  ogImage: 'OG Image',
  home: '首页',
  products: '产品页',
  cases: '案例页',
  stores: '门店页',
  brand: '品牌页',
  contact: '联系我们',
};
const templates = {
  heroSlides: {
    id: '',
    eyebrow: '',
    title: '',
    highlight: '',
    subtitle: '',
    description: '',
    desktopImage: '',
    desktopImageScale: 100,
    mobileImage: '',
    ctaPrimary: '',
    ctaSecondary: '',
    ctaPrimaryLink: '',
    ctaSecondaryLink: '',
    detail: '',
    status: 'placeholder',
  },
  stories: {
    id: '',
    title: '',
    date: '',
    image: '',
    text: '',
    status: 'placeholder',
  },
  products: {
    id: '',
    number: '',
    name: '',
    englishName: '',
    series: '',
    seriesLabel: '',
    subtitle: '',
    category: '',
    description: '',
    image: '',
    mobileImage: '',
    tags: [],
    features: [],
    homeFeatures: [],
    specs: [],
    detailImages: [],
    detailContent: '',
    thickness: '',
    warranty: '',
    material: '',
    coating: '',
    adhesive: '',
    caseFilterEnabled: true,
    status: 'placeholder',
  },
  cases: {
    id: '',
    title: '',
    vehicle: '',
    product: '',
    productId: '',
    brandId: '',
    model: '',
    date: '',
    constructionDate: '',
    description: '',
    images: [],
    previewImages: [],
    featured: false,
    visible: false,
    status: 'placeholder',
  },
  stores: {
    id: '',
    province: '',
    city: '',
    name: '',
    address: '',
    phone: '',
    businessHours: '',
    latitude: null,
    longitude: null,
    image: null,
    status: 'placeholder',
  },
  qrCodes: { id: '', title: '', description: '', image: '', visible: true },
  sections: {
    id: '',
    eyebrow: '',
    title: '',
    text: '',
    image: '',
    layout: 'left',
    status: 'placeholder',
  },
  specs: { name: '', value: '' },
  navigation: { href: '', label: '' },
  tags: '',
  features: '',
  images: '',
  previewImages: '',
  detailImages: '',
  productSeries: { id: '', name: '', englishName: '', description: '', enabled: false, showOnHome: false },
};
function el(tag, text, cls) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
function button(text, fn) {
  const n = el('button', text);
  n.type = 'button';
  if (/^(?:替换|删除|批量上传|新增|上移|下移|应用数量|恢复)/.test(text)) n.dataset.write = 'true';
  n.onclick = fn;
  return n;
}
const dirty = () => JSON.stringify(data) !== JSON.stringify(baseline);
function state(message) {
  $('content').inert = busy;
  $('nav').inert = busy;
  $('state').textContent = message || saveStatus || (dirty() ? '● 有未保存修改' : '● 已保存');
  $('save').disabled = busy || !connected || serviceOutdated || resourceFormat?.writable === false || !dirty();
  document.querySelectorAll('[data-write]').forEach((button) => { button.disabled = busy || !connected || resourceFormat?.writable === false; });
}
function changed() {
  saveStatus = '';
  state();
}
function normalizeProductSeries() {
  for (const product of data.products) {
    if (data.productSeries.some((series) => series.id.toLowerCase() === String(product.series).toLowerCase())) continue;
    const series = data.productSeries.find((item) => item.name === product.seriesLabel) || data.productSeries.find((item) => item.id === activeSeriesEditor);
    if (!series) continue;
    product.series = series.id;
    product.seriesLabel = series.name;
  }
}
function message(text) {
  $('message').textContent = text;
}
function videoFailure(reason) {
  message('视频上传失败：' + reason);
  const dialog = document.querySelector('.video-error') || el('dialog', undefined, 'video-error');
  dialog.replaceChildren();
  const title = el('h3', '视频上传失败'); title.id = 'video-error-title';
  dialog.setAttribute('aria-labelledby', title.id);
  dialog.append(title, el('p', reason), button('确定', () => dialog.close()));
  if (!dialog.isConnected) document.body.append(dialog);
  if (!dialog.open) dialog.showModal();
}
const videoPlaybackError = '该视频无法正常播放。可能是视频编码与浏览器不兼容。建议转换为 MP4（H.264 + AAC）后重新上传。';
async function checkVideo(source) {
  const video = document.createElement('video');
  video.preload = 'auto'; video.muted = true;
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error(videoPlaybackError)), 15000);
      video.onloadeddata = () => { clearTimeout(timer); resolve(); };
      video.onerror = () => { clearTimeout(timer); reject(Error(videoPlaybackError)); };
      video.src = source;
    });
  } finally { video.removeAttribute('src'); video.load(); }
}
async function api(route, body) {
  const r = await fetch(
    '/api/' + route,
    body === undefined
      ? {}
      : {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Editor-Token': token,
          },
          body: JSON.stringify(body),
        },
  ).catch((cause) => { connected = false; updateConnection(); throw Object.assign(Error('无法连接到本地编辑器服务', { cause }), { saveError: { code: 'SERVICE_UNAVAILABLE', message: '无法连接到本地编辑器服务', solution: '请确认「启动唯卡内容编辑器.bat」仍在运行，不要关闭启动窗口，然后重新打开编辑器。' } }); });
  if (route === 'upload-video' && r.status === 413) throw Error('视频文件超过服务器允许的上传大小（50 MB）。请压缩视频后重新上传。');
  const result = await r.json().catch(error => { throw route === 'upload-video' ? Error('视频文件保存失败，请重试。服务器未返回有效响应。') : error; });
  if (route === 'upload-video' && !r.ok) throw Error('视频文件保存失败，请重试。原因：' + (result.error || '服务端拒绝文件'));
  if (!r.ok) throw Object.assign(Error(typeof result.error === 'string' ? result.error : result.error?.message || '本地编辑服务操作失败'), { saveError: typeof result.error === 'object' ? result.error : undefined });
  return result;
}
function updateConnection() { $('connection').textContent = serviceOutdated ? '编辑器服务 · 版本过旧，请重新开启编辑器' : `编辑器服务 · ${connected ? '● 已连接' : '● 连接失败'}`; $('connection').className = connected && !serviceOutdated ? 'connected' : 'disconnected'; state(); }
async function checkConnection() { try { const r = await fetch('/api/health', { cache: 'no-store' }); const body = await r.json(); connected = r.ok && body.ok; serviceOutdated = connected && body.version !== EDITOR_VERSION; resourceFormat = body.resourceFormat; if (resourceFormat?.writable === false) message(`资源格式不兼容，已禁止修改：${resourceFormat.reason}`); } catch { connected = false; serviceOutdated = false; resourceFormat = null; } updateConnection(); return connected && !serviceOutdated; }
let previewRequest = 0;
async function watchPreview(id) {
  const request = ++previewRequest;
  const panel = $('previewStatus');
  panel.hidden = !id;
  if (!id) return;
  panel.textContent = '正在检查预览状态…';
  while (request === previewRequest) {
    try {
      const {job} = await api('preview-status');
      if (request !== previewRequest) return;
      if (!job || job.id !== id) {
        panel.textContent = '其他窗口已更新内容或服务已重启，请重新载入编辑器。';
        return;
      }
      panel.textContent = job.message;
      if (!job.running) return;
    } catch {
      if (request === previewRequest) panel.textContent = '无法获取预览状态，请检查编辑器服务。';
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 1200));
  }
}
function accept(result) {
  void watchPreview(result.previewJob);
  data = result.data;
  data.cases.forEach((item) => { if (typeof item.featured !== 'boolean') item.featured = false; });
  baseline = structuredClone(data);
  revision = result.revision;
  token = result.token || token;
  render();
  state();
}
async function assets() {
  try {
    const entries = await api('assets');
    const panel = el('fieldset');
    panel.append(el('legend', '已上传图片 / 视频资源'));
    for (const item of entries) {
      const row = el('div', undefined, 'actions');
      row.append(
        el(
          'span',
          `${item.path} · ${(item.size / 1048576).toFixed(2)} MB · ${item.references.length} 处引用`,
        ),
        button('删除资源', async () => {
          try {
            if (dirty()) throw Error('请先保存或取消当前修改，再管理资源');
            if (!confirm('将该资源移入备份目录？仍被引用的资源不能删除。'))
              return;
            await api('delete', { path: item.path });
            panel.remove();
            await assets();
            message('资源已移入 content/backups/assets，可恢复。');
          } catch (e) {
            message(e.message);
          }
        }),
      );
      panel.append(row);
    }
    if (!entries.length) panel.append(el('p', '暂无上传图片或视频。'));
    $('content').append(panel);
  } catch (e) {
    message(e.message);
  }
}
async function load() {
  try {
    if (!await checkConnection()) throw Error(serviceOutdated ? '后台版本与页面不一致，请在管理器点击「编辑网站」后刷新页面。' : '本地编辑服务连接失败，请确认「启动唯卡内容编辑器.bat」仍在运行。');
    accept(await api('content'));
    message(
      '已读取本地内容源。空字段允许保存，Placeholder 需人工确认资料后改为已填写。',
    );
  } catch (e) {
    message(e.message);
    state('读取失败');
  }
}
function walk(v, fn, p = []) {
  if (v && typeof v === 'object')
    Object.entries(v).forEach(([k, x]) => walk(x, fn, [...p, k]));
  else fn(v, p);
}
function completion(key) {
  const checks = [];
  function visit(value, path = []) {
    if (Array.isArray(value)) {
      if (
        !value.length &&
        ['products', 'cases', 'stores'].includes(key) &&
        !path.length
      )
        checks.push({ path: key, ok: false, reason: '尚无正式内容' });
      value.forEach((v, i) => visit(v, [...path, String(i)]));
      return;
    }
    if (!value || typeof value !== 'object') return;
    const placeholder = value.status === 'placeholder';
    if ('status' in value)
      checks.push({
        path: [...path, 'status'].join('.'),
        ok: !placeholder,
        reason: 'Placeholder 图片 / 文案待确认',
      });
    for (const [field, item] of Object.entries(value)) {
      if (item && typeof item === 'object') {
        visit(item, [...path, field]);
        continue;
      }
      const required = [
        'title',
        'name',
        'description',
        'address',
        'desktopImage',
        'cover',
        'image',
        'text',
        'brandChinese',
        'brandEnglish',
        'companyName',
      ].includes(field);
      const videoRequired = key === 'video' && ['src', 'poster'].includes(field);
      if (required || videoRequired)
        checks.push({
          path: [...path, field].join('.'),
          ok: !!item && !(placeholder && /Image|image|cover/.test(field)),
          reason: !item ? '未填写' : 'Placeholder 图片待确认',
        });
    }
  }
  visit(key === 'video' ? data.home.video : data[key]);
  if (key === 'company')
    checks.push({
      path: 'phone / email / wechat',
      ok: !!(data.company.phone || data.company.email || data.company.wechat),
      reason: '至少填写一种真实联系方式',
    });
  return checks;
}
function pending(key) {
  return completion(key).filter((item) => !item.ok);
}
function dashboard(root) {
  const cards = el('div', undefined, 'dashboard');
  let total = 0;
  for (const key of Object.keys(sections).filter((k) => k !== 'dashboard')) {
    const todo = pending(key);
    total += todo.length;
    const count = completion(key).length;
    const percent = Math.max(
      0,
      Math.round(100 * (1 - todo.length / Math.max(1, todo.length, count))),
    );
    const card = button(sections[key], () => {
      section = key;
      render();
    });
    card.append(
      el('strong', `${percent}%`),
      el('span', `${todo.length} 项待处理`),
    );
    cards.append(card);
  }
  root.append(cards, el('h3', `待处理：${total} 项（必填空值与 Placeholder）`));
  for (const key of Object.keys(sections).filter((k) => k !== 'dashboard'))
    for (const item of pending(key)) {
      const b = button(
        `${sections[key]} / ${item.path
          .split('.')
          .map(
            (part) =>
              labels[part] ||
              (/^\d+$/.test(part)
                ? String(Number(part) + 1).padStart(2, '0')
                : part),
          )
          .join(' / ')} — ${item.reason}`,
        () => {
          section = key;
          render();
        },
      );
      b.className = 'pending';
      root.append(b);
    }
}
const isImage = (key, path) =>
  /^(image|desktopImage|mobileImage|poster|logo|qrcode|ogImage)$/.test(
    key,
  ) || ['images', 'detailImages'].includes(path.at(-2));
function refCount(url) {
  let count = 0;
  walk(data, (v) => {
    if (v === url) count++;
  });
  return count;
}
function imageField(parent, key, path, holder, displayLabel = labels[key] || '图片') {
  const caseImage = path[0] === 'cases' && path[2] === 'images';
  function setImage(value) {
    const old = parent[key]; parent[key] = value;
    if (caseImage) {
      const item = data.cases[Number(path[1])];
      item.previewImages = [...new Set(item.previewImages.map((src) => src === old && !parent.includes(old) ? value : src).filter(Boolean))];
    }
  }
  const box = el('div', undefined, 'field');
  box.append(el('span', displayLabel));
  const preview = el('img', undefined, 'image-preview');
  preview.alt = '当前图片预览';
  const info = el('span', '未填写', 'hint');
  const hint = el('span', '', 'hint');
  const warning = el('span', '', 'warn');
  box.append(preview, info, hint, warning);
  let serial = 0;
  async function refresh() {
    const seq = ++serial;
    const value = parent[key];
    preview.hidden = !value;
    if (!value) {
      warning.textContent = '';
      preview.removeAttribute('src');
      info.textContent = '未填写';
      hint.textContent =
        key === 'mobileImage' ? '当前使用 PC 图片作为移动端 fallback' : '';
      return;
    }
    info.textContent = value.split('/').at(-1);
    warning.textContent = '';
    preview.onload = () => {
      if (seq !== serial) return;
      info.textContent = `${value.split('/').at(-1)} · ${preview.naturalWidth} × ${preview.naturalHeight}`;
      if (
        key === 'desktopImage' &&
        (preview.naturalWidth / preview.naturalHeight < 1.5 ||
          preview.naturalWidth / preview.naturalHeight > 4)
      )
        warning.textContent = 'WARN：当前图片比例可能不适合 PC Hero。';
    };
    preview.src = value;
    if (path[0] === 'cases' && /^https:\/\//i.test(value)) {
      hint.textContent = '远程图片 URL';
      return;
    }
    try {
      const meta = await api('asset?path=' + encodeURIComponent(value));
      if (seq === serial) {
        hint.textContent = `${(meta.size / 1048576).toFixed(2)} MB · ${meta.references.length} 处已保存引用 · ${value.startsWith('/assets/content/') ? '✓ 已填写图片' : '⚠ 原有素材，请确认 Placeholder 状态'}`;
      }
    } catch (e) {
      hint.textContent = e.message;
    }
  }
  const file = el('input');
  file.type = 'file';
  file.accept = '.jpg,.jpeg,.png,.webp,.avif';
  file.hidden = true;
  file.setAttribute('aria-label', `${displayLabel}选择文件`);
  file.dataset.imagePath = path.join('.');
  file.onchange = async () => {
    const chosen = file.files[0];
    if (!chosen) return;
    try {
      if (chosen.size > 20 * 1048576) throw Error('图片超过 20 MB');
      const extension = chosen.name.split('.').at(-1).toLowerCase();
      if (!['jpg', 'jpeg', 'png', 'webp', 'avif'].includes(extension))
        throw Error('不支持的图片类型');
      const old = parent[key];
      if (
        old &&
        (refCount(old) > 1 || (path[0] === 'products' && key === 'image') || ['logo', 'qrcode'].includes(key) || (path[0] === 'brand' && key === 'image')) &&
        !confirm(
          '该图片可能被多个页面引用，是否继续替换？将生成新文件，不覆盖原图；共用当前字段的页面会同步更新。',
        )
      )
        return;
      busy = true;
      state('图片读取中');
      const local = URL.createObjectURL(chosen);
      preview.onload = null;
      preview.hidden = false;
      preview.src = local;
      try {
        await preview.decode();
        info.textContent = `${chosen.name} · ${preview.naturalWidth} × ${preview.naturalHeight}`;
        hint.textContent = `${(chosen.size / 1048576).toFixed(2)} MB · 上传中`;
      } finally {
        URL.revokeObjectURL(local);
      }
      busy = true;
      state('图片上传中');
      const bytes = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(chosen);
      });
      const name = path
        .join('-')
        .replace(/([a-z])([A-Z])/g, '$1-$2')
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '-')
        .slice(0, 65);
      const result = await api('upload', { name, extension, bytes });
      setImage(result.path);
      await refresh();
      if (caseImage) render();
      message('图片已上传，当前修改待保存。');
    } catch (e) {
      message(e.message);
      await refresh();
    } finally {
      busy = false;
      state();
      file.value = '';
    }
  };
  const actions = el('div', undefined, 'actions');
  actions.append(
    button('替换图片', () => file.click()),
    button('清空图片字段', () => {
      setImage('');
      if (caseImage) render(); else void refresh();
      changed();
    }),
    button('删除资源文件', async () => {
      try {
        if (!parent[key]) throw Error('没有图片');
        if (refCount(parent[key]))
          throw Error(
            `该资源仍被 ${refCount(parent[key])} 个内容项使用。请先清空字段并保存。`,
          );
        await api('delete', { path: parent[key] });
        void refresh();
      } catch (e) {
        message(e.message);
      }
    }),
  );
  // Removing a reference never deletes the original file; deletion is separately guarded by the API.
  box.append(actions, file);
  holder.append(box);
  void refresh();
}
function videoField(parent, key, path, holder) {
  const box = el('div', undefined, 'field wide');
  box.append(el('span', '视频文件（MP4 / WebM）'));
  const preview = el('video', undefined, 'video-preview');
  preview.controls = true;
  preview.preload = 'metadata';
  preview.onerror = () => videoFailure(videoPlaybackError);
  const info = el('span', '未上传正式视频', 'hint');
  const hint = el('span', '首页仅在点击播放后加载视频，不会自动播放或预载完整文件。', 'hint');
  const warning = el('span', '', 'warn');
  box.append(preview, info, hint, el('span', '视频文件建议控制在 50MB 以内，支持 MP4 / WebM。推荐使用 MP4（H.264）格式，以获得更好的浏览器兼容性。', 'hint'), warning);
  let serial = 0;
  async function refresh() {
    const seq = ++serial;
    const value = parent[key];
    preview.hidden = !value;
    if (!value) { preview.removeAttribute('src'); preview.load(); info.textContent = '未上传正式视频'; warning.textContent = ''; return; }
    if (preview.getAttribute('src') !== value) preview.src = value;
    try {
      const meta = await api('asset?path=' + encodeURIComponent(value));
      if (seq !== serial) return;
      info.textContent = `${value.split('/').at(-1)} · ${(meta.size / 1048576).toFixed(2)} MB · ${meta.references.length} 处已保存引用`;
      warning.textContent = meta.size > 20 * 1024 * 1024 ? 'WARN：该视频文件较大，可能显著影响网站带宽和首屏加载，建议压缩后再用于正式网站。' : '';
    } catch (e) { hint.textContent = e.message; }
  }
  const file = el('input');
  file.type = 'file'; file.accept = '.mp4,.webm,video/mp4,video/webm'; file.hidden = true;
  file.setAttribute('aria-label', '选择宣传视频'); file.dataset.videoPath = path.join('.');
  file.onchange = async () => {
    const chosen = file.files[0]; if (!chosen) return;
    let local;
    try {
      if (chosen.size > 50 * 1024 * 1024) throw Error(`当前视频大小：${(chosen.size / 1048576).toFixed(1)} MB。网站编辑器的视频文件大小上限为 50 MB。请压缩视频后重新上传。`);
      const extension = chosen.name.split('.').at(-1).toLowerCase();
      if (!['mp4', 'webm'].includes(extension) || (chosen.type && !/^video\/(mp4|webm)(?:;|$)/.test(chosen.type))) throw Error('当前视频格式不支持。请使用 MP4 或 WebM 格式。');
      if (parent[key] && !confirm('将上传一个新视频文件，不覆盖原视频。是否继续？')) return;
      busy = true; state('视频上传中');
      const bytes = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reader.onabort = () => reject(Error('无法读取该视频文件。文件可能已损坏或浏览器无法访问，请重新选择视频。'));
        try { reader.readAsDataURL(chosen); } catch { reader.onerror(); }
      });
      local = URL.createObjectURL(chosen);
      await checkVideo(local);
      const result = await api('upload-video', { name: 'home-brand-video', extension, bytes });
      await checkVideo(result.path);
      parent[key] = result.path; parent.type = 'local'; parent.enabled = true;
      const enabled = document.querySelector('[data-path="home.video.enabled"]');
      if (enabled) enabled.checked = true;
      await refresh();
      message('视频已上传；点击保存后首页会读取新视频。');
    } catch (e) { videoFailure(e.message || '视频文件保存失败，请重试。'); }
    finally { if (local) URL.revokeObjectURL(local); busy = false; state(); file.value = ''; }
  };
  const actions = el('div', undefined, 'actions');
  actions.append(
    button('替换视频', () => file.click()),
    button('删除视频', () => { const old = parent[key]; if (!old) return; const refs = refCount(old); if (!confirm(refs > 1 ? `该视频仍被 ${refs} 个内容项引用。将只清空当前首页视频，保留资源。是否继续？` : '清空首页视频并回退为暂无视频状态？')) return; parent[key] = ''; void refresh(); changed(); }),
    button('删除视频资源', async () => { try { const old = parent[key]; if (!old) { await assets(); return; } if (refCount(old)) throw Error(`该视频仍被 ${refCount(old)} 个内容项引用。请先清空字段并保存。`); await api('delete', { path: old }); parent[key] = ''; await refresh(); changed(); } catch (e) { message(e.message); } }),
  );
  box.append(actions, file); holder.append(box); void refresh();
}
function heroPreview(item, index, path) {
  const preview = el('section', undefined, 'hero-page-preview');
  preview.style.backgroundImage = item.desktopImage ? `linear-gradient(90deg,#000d 0%,#0008 42%,#0001 80%),url("${item.desktopImage}")` : 'linear-gradient(120deg,#080808,#252525)';
  const copy = el('div', undefined, 'hero-page-preview-copy');
  const add = (tag, key, fallback, cls) => {
    const node = el(tag, item[key] || '未填写', cls);
    node.dataset.pagePreview = [...path, key].join('.');
    node.style.fontSize = `${data.site.textSizes[node.dataset.pagePreview] || fallback}px`;
    copy.append(node);
  };
  add('small', 'eyebrow', 11, 'hero-preview-eyebrow');
  add('h3', 'title', 52, 'hero-preview-title');
  add('strong', 'highlight', 52, 'hero-preview-highlight');
  add('p', item.subtitle ? 'subtitle' : 'description', 17, 'hero-preview-description');
  preview.append(copy);
  return preview;
}
function heroImageScaleField(item, path, root) {
  const label = el('label', undefined, 'field wide');
  const value = el('span', `PC 图片缩放：${item.desktopImageScale ?? 100}%`);
  const input = el('input');
  input.type = 'range'; input.min = '100'; input.max = '150'; input.step = '1'; input.value = String(item.desktopImageScale ?? 100);
  input.oninput = () => {
    item.desktopImageScale = Number(input.value);
    value.textContent = `PC 图片缩放：${input.value}%`;
    changed();
  };
  label.append(value, input, el('small', '100% 为原始比例；仅影响桌面端 Banner，手机端保持独立显示。', 'hint'));
  root.append(label);
}
function fields(obj, root, path, skip = [], allowTextStyle = true) {
  const grid = el('div', undefined, 'fields');
  root.append(grid);
  const desktopKey = 'desktopImage' in obj ? 'desktopImage' : 'image';
  const pairedImages = 'mobileImage' in obj && desktopKey in obj;
  if (pairedImages) {
    const pair = el('fieldset', undefined, 'field wide image-pair');
    pair.append(el('legend', '图片 · PC / 手机端'));
    const images = el('div', undefined, 'fields');
    imageField(obj, desktopKey, [...path, desktopKey], images, 'PC 图片（桌面端）');
    imageField(obj, 'mobileImage', [...path, 'mobileImage'], images, '手机端图片（Mobile）');
    pair.append(images, el('p', '手机端仅轮播已上传的手机端图片；未上传手机图的轮播项不会在手机端显示。若所有轮播项均未上传手机图，则使用 PC 图片作为兜底。', 'hint'));
    grid.append(pair);
    heroImageScaleField(obj, path, grid);
  }
  for (const [key, value] of Object.entries(obj)) {
    if (skip.includes(key)) continue;
    if (path[0] === 'products' && ['series', 'seriesLabel'].includes(key)) continue;
    if (key === 'textSizes') continue;
    if (path.slice(0, 2).join('.') === 'home.heroSlides' && ['ctaPrimary', 'ctaSecondary', 'ctaSecondaryLink', 'detail'].includes(key)) continue;
    if (pairedImages && [desktopKey, 'mobileImage', 'desktopImageScale'].includes(key)) continue;
    const at = [...path, key];
    if (path.join('.') === 'home.video' && key === 'src') { videoField(obj, key, at, grid); continue; }
    if (Array.isArray(value)) {
      const group = el('fieldset');
      group.className = 'field wide';
      group.append(el('legend', labels[key] || key));
      array(value, key, group, at);
      grid.append(group);
      continue;
    }
    if (value && typeof value === 'object') {
      const group = el('fieldset');
      group.className = 'field wide';
      group.append(el('legend', labels[key] || key));
      fields(value, group, at);
      grid.append(group);
      continue;
    }
    if (isImage(key, at)) {
      imageField(obj, key, at, grid);
      continue;
    }
    const label = el('label', undefined, typeof value === 'boolean' ? 'field editor-switch' : 'field');
    label.append(el('span', path[0] === 'productSeries' && key === 'enabled' ? '是否启用' : labels[key] || key));
    let input;
    if (typeof value === 'boolean') {
      input = el('input'); input.type = 'checkbox'; input.checked = value;
    } else if (['status', 'layout'].includes(key)) {
      input = el('select');
      for (const [v, t] of key === 'status'
        ? [
            ['placeholder', '⚠ Placeholder'],
            ['published', '✓ 已填写（人工确认）'],
          ]
        : [
            ['left', '图片在右 / 文案在左'],
            ['right', '图片在左 / 文案在右'],
          ]) {
        const option = el('option', t);
        option.value = v;
        input.append(option);
      }
    } else {
      input = el(
        /description|text|detailContent|subtitle/.test(key)
          ? 'textarea'
          : 'input',
      );
      if (['latitude', 'longitude'].includes(key)) {
        input.type = 'number';
        input.step = 'any';
      }
      if (path.join('.') === 'site.innerHeroHeights') {
        input.type = 'number'; input.min = '360'; input.max = '520'; input.step = '10';
      }
      input.placeholder = '未填写';
    }
    if (key === 'type') {
      input = el('select'); const option = el('option', '本地文件'); option.value = 'local'; input.append(option);
    }
    input.value = typeof value === 'boolean' ? '' : (value ?? '');
    input.dataset.path = at.join('.');
    input.oninput = () => {
      if (key === 'featured' && input.checked && data.cases.filter((item) => item.featured && item !== obj).length >= 3) {
        input.checked = false;
        message('首页最多推荐 3 个案例，请先取消其他推荐案例。');
        return;
      }
      const nextValue = typeof value === 'boolean' ? input.checked : ['latitude', 'longitude'].includes(key) || path.join('.') === 'site.innerHeroHeights'
        ? input.value === ''
          ? null
          : Number(input.value)
        : input.value;
      if (path[0] === 'productSeries' && key === 'id') {
        const oldId = String(obj.id).toLowerCase();
        const newId = String(nextValue).toLowerCase();
        data.products.forEach((product) => { if (product.series.toLowerCase() === oldId) product.series = newId; });
        data.home.productIntro.seriesImages.forEach((item) => { if (item.series.toLowerCase() === oldId) item.series = newId; });
        activeSeriesEditor = newId;
      }
      if (path[0] === 'productSeries' && key === 'name')
        data.products.forEach((product) => { if (product.series.toLowerCase() === String(obj.id).toLowerCase()) product.seriesLabel = String(nextValue); });
      obj[key] = nextValue;
      if (path[0] === 'cases' && key === 'id') activeCaseId = nextValue;
      const textPreview = label.querySelector('.text-preview');
      if (textPreview) textPreview.textContent = input.value || '文字预览';
      document.querySelectorAll(`[data-page-preview="${at.join('.')}"]`).forEach((node) => { node.textContent = input.value || '未填写'; });
      changed();
    };
    label.append(input);
    if (path[0] === 'productSeries' && key === 'enabled') label.append(el('small', '开启后才会出现在正式产品页。', 'hint'));
    if (path[0] === 'productSeries' && key === 'showOnHome') label.append(el('small', '还需同时开启“是否启用”，才会出现在首页。', 'hint'));
    const visualText = typeof value === 'string' && !['id', 'status', 'href', 'canonical', 'ogImage', 'src', 'image', 'desktopImage', 'mobileImage', 'poster', 'logo', 'qrcode', 'ctaPrimaryLink', 'ctaSecondaryLink', 'constructionDate'].includes(key);
    if (visualText && allowTextStyle) {
      const size = el('input');
      size.type = 'number'; size.min = '8'; size.max = '160'; size.step = '1';
      size.value = data.site.textSizes[at.join('.')] || '';
      size.dataset.fontSizePath = at.join('.');
      size.placeholder = '默认'; size.setAttribute('aria-label', `${labels[key] || key}字号`);
      size.oninput = () => {
        const amount = Number(size.value);
        if (size.value && Number.isFinite(amount)) data.site.textSizes[at.join('.')] = Math.min(160, Math.max(8, amount));
        else delete data.site.textSizes[at.join('.')];
        preview.style.fontSize = size.value ? `${data.site.textSizes[at.join('.')]}px` : '';
        document.querySelectorAll(`[data-page-preview="${at.join('.')}"]`).forEach((node) => { node.style.fontSize = `${data.site.textSizes[at.join('.')] || ({ eyebrow: 11, title: 52, highlight: 52, subtitle: 17, description: 17, ctaPrimary: 14, ctaSecondary: 14 }[key] || 16)}px`; });
        changed();
      };
      const preview = el('output', value || '文字预览', 'text-preview');
      if (size.value) preview.style.fontSize = `${size.value}px`;
      const sizeLabel = el('label', '字号 px ', 'font-size-control'); sizeLabel.append(size);
      label.append(sizeLabel, preview);
    }
    grid.append(label);
  }
}
function array(items, key, root, path) {
  if (key === 'previewImages' && path[0] === 'cases') {
    const photos = data.cases[Number(path[1])].images;
    const box = el('div', undefined, 'case-preview-picker');
    box.append(el('p', '未指定时自动使用图片排序前 3 张。可从当前案例照片选择最多 3 张。', 'hint'));
    if (!photos.length) box.append(el('p', '请先上传案例图片。', 'empty'));
    photos.forEach((src, index) => {
      const label = el('label', undefined, 'case-preview-choice'); const check = el('input'); check.type = 'checkbox'; check.checked = items.includes(src); check.onchange = () => { if (check.checked) { if (items.length >= 3) { check.checked = false; message('列表预览最多选择 3 张图片。'); return; } items.push(src); } else items.splice(items.indexOf(src), 1); changed(); }; const image = el('img'); image.src = src; image.alt = `图片 ${index + 1}`; label.append(check, image, el('span', String(index + 1).padStart(2, '0'))); box.append(label);
    });
    root.append(box); return;
  }
  const fixedQrCodes = key === 'qrCodes' && path.join('.') === 'company.qrCodes';
  const name = sections[key] || labels[key] || '内容';
  const makeItem = () => {
    const item = structuredClone(templates[key] ?? '');
    if (item && typeof item === 'object' && 'id' in item) {
      let n = 1;
      while (items.some((x) => x.id === `${key.toLowerCase()}-${n}`)) n++;
      item.id = `${key.toLowerCase()}-${n}`;
    }
    return item;
  };
  const add = () => { items.push(makeItem()); render(); };
  const toolbar = el('div', undefined, 'actions list-toolbar');
  toolbar.dataset.listPath = path.join('.');
  toolbar.append(el('strong', fixedQrCodes ? '固定 3 个二维码' : `当前 ${items.length} 项`));
  if (!fixedQrCodes) toolbar.append(button(`新增${name}`, add));
  if (!fixedQrCodes) {
  const label = el('label', '数量 ');
  const count = el('input');
  count.type = 'number'; count.min = '0'; count.max = '1000'; count.step = '1';
  count.value = String(items.length);
  count.setAttribute('aria-label', `${name}数量`);
  label.append(count);
  toolbar.append(label, button('应用数量', () => {
    const target = Number(count.value);
    if (!count.value.trim() || !Number.isInteger(target) || target < 0 || target > 1000) {
      message('请输入 0–1000 的整数数量。'); return;
    }
    if (target < items.length && !confirm(`将删除末尾 ${items.length - target} 项，保留前 ${target} 项。保存前可取消恢复，素材文件不会删除。是否继续？`)) return;
    while (items.length < target) items.push(makeItem());
    items.splice(target);
    render();
  }));
  }
  root.append(toolbar, el('p', fixedQrCodes ? '可分别修改名称与图片，调整顺序后点击保存即可同步到网站 Footer。' : '可新增、删除及排序。增加数量会创建空白项；减少数量会从末尾删除。点击保存后网站生效。', 'hint'));
  if (key === 'images' && path[0] === 'cases') {
    const batch = el('input'); batch.type = 'file'; batch.accept = '.jpg,.jpeg,.png,.webp,.avif'; batch.multiple = true; batch.hidden = true;
    batch.onchange = async () => { const files = [...batch.files]; try { for (const file of files) { if (file.size > 20 * 1048576) throw Error(`${file.name} 超过 20 MB`); const extension = file.name.split('.').at(-1).toLowerCase(); if (!['jpg','jpeg','png','webp','avif'].includes(extension)) throw Error(`${file.name} 类型不支持`); const bytes = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]); reader.onerror = reject; reader.readAsDataURL(file); }); const result = await api('upload', { name: `case-${path[1]}-${items.length + 1}`, extension, bytes }); items.push(result.path); } message(`已加入 ${files.length} 张案例图片；点击保存后生效。`); render(); } catch (e) { message(e.message); } finally { batch.value = ''; } };
    root.append(button('批量上传图片', () => batch.click()), batch);
    if (items.length > 30) root.append(el('p', '当前案例图片较多，可能增加页面加载时间，建议优化图片体积或拆分案例。', 'warn'));
  }
  items.forEach((item, index) => {
    const group = el('fieldset');
    group.append(
      el(
        'legend',
        `${fixedQrCodes ? '二维码' : key === 'heroSlides' ? 'Banner' : labels[key] || sections[key] || key} ${String(index + 1).padStart(2, '0')} ${item?.name || item?.title || ''}`,
      ),
    );
    const actions = el('div', undefined, 'actions');
    const up = button('上移', () => {
      [items[index - 1], items[index]] = [items[index], items[index - 1]];
      render();
    });
    up.disabled = index === 0;
    const down = button('下移', () => {
      [items[index + 1], items[index]] = [items[index], items[index + 1]];
      render();
    });
    down.disabled = index === items.length - 1;
    actions.append(up, down);
    if (!fixedQrCodes) actions.append(
      button('删除此项', () => {
        if (key === 'carBrands') {
          const used = data.cases.filter((entry) => entry.brandId === item.id).length;
          if (used) return message(`该品牌仍被 ${used} 个案例使用，请先修改这些案例。`);
        }
        if (confirm('删除此内容项？保存前可取消恢复。')) {
          items.splice(index, 1);
          if (key === 'images' && path[0] === 'cases') {
            const item = data.cases[Number(path[1])];
            item.previewImages = item.previewImages.filter((src) => items.includes(src));
            for (const src of items) if (item.previewImages.length < 3 && !item.previewImages.includes(src)) item.previewImages.push(src);
          }
          render();
        }
      }),
    );
    group.append(actions);
    if (item && typeof item === 'object')
      fields(item, group, [...path, String(index)], fixedQrCodes ? ['id', 'description', 'visible'] : key === 'carBrands' ? ['id'] : []);
    else if (isImage(String(index), [...path, String(index)]))
      imageField(items, index, [...path, String(index)], group);
    else {
      const input = el('input');
      input.value = item;
      input.setAttribute('aria-label', labels[key] || key);
      input.oninput = () => {
        items[index] = input.value;
        changed();
      };
      group.append(input);
    }
    if (key === 'heroSlides' && item && typeof item === 'object') group.append(heroPreview(item, index, [...path, String(index)]));
    root.append(group);
  });
  if (!items.length)
    root.append(el('p', '暂无内容，可添加客户真实资料。', 'empty'));
  if (!fixedQrCodes) root.append(button(`新增${name}`, add));
}
function caseImageManager(item, caseIndex, root) {
  const images = item.images;
  const title = `CASE ${String(caseIndex + 1).padStart(2, '0')} · ${item.title || '未命名案例'}`;
  root.append(el('h3', `${title} · ${images.filter(Boolean).length} PHOTOS`), el('p', `添加图片至：${title}`, 'hint'));
  const file = el('input'); file.type = 'file'; file.accept = '.jpg,.jpeg,.png,.webp,.avif'; file.multiple = true; file.hidden = true;
  const upload = button('批量上传图片', () => { if (!connected) return message('本地编辑服务连接失败，请确认「启动唯卡内容编辑器.bat」仍在运行。'); file.click(); });
  file.onchange = async () => {
    const files = [...file.files]; if (!files.length) return;
    let success = 0; const failures = [];
    busy = true; state('● 图片上传中');
    try {
      for (const [number, chosen] of files.entries()) {
        message(`正在上传 ${number + 1} / ${files.length}`);
        try {
          if (chosen.size > 20 * 1048576) throw Error('超过 20 MB');
          const extension = chosen.name.split('.').at(-1).toLowerCase();
          if (!['jpg', 'jpeg', 'png', 'webp', 'avif'].includes(extension)) throw Error('格式不支持');
          const bytes = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]); reader.onerror = () => reject(Error('无法读取文件')); reader.readAsDataURL(chosen); });
          const result = await api('upload', { name: `case-${caseIndex + 1}-${images.length + success + 1}`, extension, bytes });
          const empty = images.findIndex((value) => !value); if (empty >= 0) images[empty] = result.path; else images.push(result.path); success++;
        } catch (error) { failures.push(`${chosen.name}：${error.message}`); }
      }
      message(failures.length ? `已上传 ${success} 张；失败 ${failures.length} 张：${failures.join('；')}` : `已上传 ${success} 张图片，当前修改待保存。`);
      render();
    } finally { busy = false; file.value = ''; state(); }
  };
  const view = el('div', undefined, 'actions');
  const thumb = button('缩略图', () => { caseImageView = 'thumb'; localStorage.setItem('voocoo-editor-case-view', caseImageView); render(); });
  const expanded = button('展开全部', () => { caseImageView = 'expanded'; localStorage.setItem('voocoo-editor-case-view', caseImageView); render(); });
  if (caseImageView === 'thumb') thumb.className = 'primary'; else expanded.className = 'primary'; view.append(upload, file, el('span', '视图：', 'hint'), thumb, expanded); root.append(view);
  const remote = el('div', undefined, 'case-image-url actions');
  const url = el('input'); url.type = 'url'; url.placeholder = 'https://…/image.webp'; url.setAttribute('aria-label', '案例图片 URL');
  remote.append(url, button('添加图片 URL', () => {
    const value = url.value.trim();
    try { if (new URL(value).protocol !== 'https:') throw Error(); }
    catch { return message('请输入有效的 HTTPS 图片 URL。'); }
    images.push(value); changed(); render();
  })); root.append(remote);
  const grid = el('div', undefined, `case-image-grid ${caseImageView}`); root.append(grid);
  images.forEach((src, imageIndex) => {
    const card = el('section', undefined, 'case-image-card'); card.append(el('strong', String(imageIndex + 1).padStart(2, '0')));
    const actions = el('div', undefined, 'actions');
    const up = button('上移', () => { if (!imageIndex) return; [images[imageIndex - 1], images[imageIndex]] = [images[imageIndex], images[imageIndex - 1]]; render(); }); up.disabled = imageIndex === 0;
    const down = button('下移', () => { if (imageIndex === images.length - 1) return; [images[imageIndex + 1], images[imageIndex]] = [images[imageIndex], images[imageIndex + 1]]; render(); }); down.disabled = imageIndex === images.length - 1;
    actions.append(up, down, button('删除', () => { if (!confirm('删除该图片项？')) return; const removed = images.splice(imageIndex, 1)[0]; item.previewImages = item.previewImages.filter((value) => value !== removed); for (const value of images) if (item.previewImages.length < 3 && value && !item.previewImages.includes(value)) item.previewImages.push(value); render(); }));
    card.append(actions); imageField(images, imageIndex, ['cases', String(caseIndex), 'images', String(imageIndex)], card, `图片 ${String(imageIndex + 1).padStart(2, '0')}`); grid.append(card);
  });
  if (!images.length) grid.append(el('p', '暂无图片，可批量上传或添加图片 URL。', 'empty'));
}
const brandSorter = new Intl.Collator('zh-Hans-u-co-pinyin', { sensitivity: 'base' });
function brandDialog(brand) {
  const dialog = el('dialog', undefined, 'compact-dialog');
  const editing = Boolean(brand);
  const label = el('label', '品牌名称'); const input = el('input'); input.value = brand?.name || ''; label.append(input);
  const actions = el('div', undefined, 'actions');
  actions.append(button('取消', () => { dialog.close(); dialog.remove(); }), button('保存', () => {
    const name = input.value.trim(); if (!name) return message('品牌名称不能为空。');
    if (editing) brand.name = name;
    else { let n = 1; while (data.carBrands.some((item) => item.id === `brand-${n}`)) n++; data.carBrands.push({ id: `brand-${n}`, name }); }
    changed(); dialog.close(); dialog.remove(); render();
  }));
  dialog.append(el('h3', editing ? '编辑品牌' : '新增品牌'), label, actions); document.body.append(dialog); dialog.showModal(); input.focus();
}
function brandManager(root) {
  let query = '';
  const shell = el('section', undefined, 'compact-manager');
  const draw = () => {
    shell.replaceChildren();
    const toolbar = el('div', undefined, 'manager-toolbar'); const search = el('input'); search.placeholder = '搜索品牌……'; search.value = query; search.oninput = () => { query = search.value; draw(); document.querySelector('.manager-toolbar input')?.focus(); };
    toolbar.append(search, button('+ 新增品牌', () => brandDialog())); shell.append(el('h3', '汽车品牌'), toolbar);
    const table = el('div', undefined, 'manager-table'); table.append(el('div', '品牌名称　　排序　　使用案例数　　操作', 'manager-head'));
    const brands = [...data.carBrands].sort((a, b) => brandSorter.compare(a.name, b.name)).filter((brand) => brand.name.includes(query));
    brands.forEach((brand, index) => {
      const count = data.cases.filter((item) => item.brandId === brand.id).length; const row = el('div', undefined, 'manager-row');
      row.append(el('strong', brand.name), el('span', String(index + 1).padStart(2, '0')), el('span', String(count)));
      const actions = el('span', undefined, 'row-actions'); actions.append(button('编辑', () => brandDialog(brand)), button('删除', () => { if (count) return message(`该品牌仍被 ${count} 个案例使用，请先修改相关案例后再删除。`); if (!confirm(`删除品牌“${brand.name}”？`)) return; data.carBrands.splice(data.carBrands.indexOf(brand), 1); changed(); draw(); })); row.append(actions); table.append(row);
    });
    if (!brands.length) table.append(el('p', '没有匹配品牌。', 'empty')); shell.append(table);
  };
  draw(); root.append(shell);
}
function productFilterManager(root) {
  const shell = el('section', undefined, 'compact-manager'); shell.append(el('h3', '案例产品筛选'), el('p', '直接读取正式产品；新增产品后会自动出现在这里。', 'hint'));
  const table = el('div', undefined, 'manager-table'); table.append(el('div', '系列　　　　产品　　　　　　　　　用于案例筛选', 'manager-head'));
  data.products.forEach((product) => { const row = el('label', undefined, 'manager-row product-filter-row'); const series = data.productSeries.find((item) => item.id.toLowerCase() === product.series.toLowerCase()); const checkbox = el('input'); checkbox.type = 'checkbox'; checkbox.checked = product.caseFilterEnabled !== false; checkbox.onchange = () => { product.caseFilterEnabled = checkbox.checked; changed(); }; row.append(el('span', series?.name || product.seriesLabel), el('strong', product.name || product.id), checkbox); table.append(row); });
  shell.append(table); root.append(shell);
}
function homeCaseManager(root) {
  const shell = el('section', undefined, 'compact-manager'); shell.append(el('h3', '首页案例展示'), el('p', '控制案例页显示及首页推荐，案例内容仍在“案例管理”中编辑。', 'hint'));
  const table = el('div', undefined, 'manager-table'); table.append(el('div', '案例　　　　　　　　　案例页显示　　首页推荐', 'manager-head'));
  data.cases.forEach((item) => { const row = el('div', undefined, 'manager-row home-case-row'); const visible = el('input'); visible.type = 'checkbox'; visible.checked = item.visible; visible.onchange = () => { item.visible = visible.checked; changed(); }; const featured = el('input'); featured.type = 'checkbox'; featured.checked = Boolean(item.featured); featured.onchange = () => { item.featured = featured.checked; changed(); }; row.append(el('strong', item.title || item.id), visible, featured); table.append(row); });
  shell.append(table); root.append(shell);
}
function productImagesManager(root) {
  if (!data.products.some((item) => item.id === activeProductId)) activeProductId = data.products[0]?.id || '';
  const tabs = el('div', undefined, 'case-tabs editor-sticky-tabs'); data.products.forEach((item) => { const tab = button(item.name || item.id, () => { activeProductId = item.id; localStorage.setItem('voocoo-editor-product', item.id); render(); }); if (item.id === activeProductId) tab.className = 'active'; tabs.append(tab); }); root.append(tabs);
  const index = data.products.findIndex((item) => item.id === activeProductId); if (index < 0) return;
  const form = el('fieldset', undefined, 'editor-card'); form.append(el('legend', `产品详情图片 · ${data.products[index].name || data.products[index].id}`)); fields({ detailImages: data.products[index].detailImages }, form, ['products', String(index)]); root.append(form);
}
function caseManager(root) {
  const index = data.cases.findIndex((item) => item.id === activeCaseId);
  if (!caseEditing || index < 0) {
    caseEditing = false;
    const shell = el('section', undefined, 'compact-manager case-manager');
    const toolbar = el('div', undefined, 'manager-toolbar case-manager-toolbar');
    const search = el('input'); search.type = 'search'; search.placeholder = '搜索车型、品牌、产品、案例编号'; search.setAttribute('aria-label', '搜索案例'); search.value = caseListState.query;
    const products = new Map(data.products.map((item) => [item.id, item.name]));
    const brands = new Map(data.carBrands.map((item) => [item.id, item.name]));
    const selectFilter = (name, key, entries) => {
      const select = el('select'); select.setAttribute('aria-label', name); select.append(el('option', name)); select.firstChild.value = '';
      for (const [id, name] of entries) { const option = el('option', name); option.value = id; select.append(option); }
      select.value = caseListState[key];
      select.onchange = () => { caseListState[key] = select.value; caseListState.page = 1; selectedCaseIds.clear(); draw(); };
      return select;
    };
    const open = (item) => { activeCaseId = item.id; caseEditing = true; localStorage.setItem('voocoo-editor-case', activeCaseId); render(); };
    const add = button('+ 新增案例', () => { const item = structuredClone(templates.cases); let n = 1; while (data.cases.some((entry) => entry.id === `cases-${n}`)) n++; item.id = `cases-${n}`; data.cases.push(item); open(item); });
    add.dataset.write = 'true';
    toolbar.append(search, selectFilter('全部产品', 'product', products), selectFilter('全部品牌', 'brand', [...brands].sort((a, b) => brandSorter.compare(a[1], b[1]))), add);
    const summary = el('p', undefined, 'hint'); summary.setAttribute('aria-live', 'polite');
    const selection = el('div', undefined, 'case-selection-actions'); const selectedCount = el('span', '已选择 0 项'); selectedCount.setAttribute('aria-live', 'polite');
    const table = el('div', undefined, 'manager-table case-manager-table');
    const pagination = el('div', undefined, 'actions case-manager-pagination'); pagination.setAttribute('aria-label', '案例管理分页');
    const caseName = (item) => item.title || item.model || item.vehicle || item.id;
    const remove = (ids) => {
      const removed = new Set(ids); data.cases = data.cases.filter((item) => !removed.has(item.id));
      selectedCaseIds.clear();
      if (removed.has(activeCaseId)) { activeCaseId = ''; caseEditing = false; localStorage.setItem('voocoo-editor-case', activeCaseId); }
      changed(); draw();
    };
    const draw = () => {
      const existing = new Set(data.cases.map((item) => item.id)); for (const id of selectedCaseIds) if (!existing.has(id)) selectedCaseIds.delete(id);
      const query = caseListState.query.trim().toLocaleLowerCase();
      const matches = data.cases.map((item, index) => ({ item, index })).filter(({ item, index }) =>
        (!caseListState.product || item.productId === caseListState.product) &&
        (!caseListState.brand || item.brandId === caseListState.brand) &&
        (!query || [item.id, item.title, item.model, item.vehicle, item.product, products.get(item.productId), brands.get(item.brandId), String(index + 1).padStart(2, '0')].filter(Boolean).join(' ').toLocaleLowerCase().includes(query)));
      const pages = Math.max(1, Math.ceil(matches.length / 25));
      caseListState.page = Math.min(caseListState.page, pages);
      const pageItems = matches.slice((caseListState.page - 1) * 25, caseListState.page * 25);
      summary.textContent = `共 ${data.cases.length} 个案例，匹配 ${matches.length} 个；每页 25 条。`;
      selectedCount.textContent = `已选择 ${selectedCaseIds.size} 项`;
      const batchDelete = button('批量删除', () => { if (!selectedCaseIds.size) return; if (!confirm(`确定永久删除已选择的 ${selectedCaseIds.size} 个案例吗？\n此操作不可撤销。`)) return; remove(selectedCaseIds); }); batchDelete.className = 'danger'; batchDelete.disabled = !selectedCaseIds.size; selection.replaceChildren(selectedCount, batchDelete);
      const head = el('div', undefined, 'manager-head case-manager-row');
      const all = el('input'); all.type = 'checkbox'; all.setAttribute('aria-label', '全选当前页');
      const selectedOnPage = pageItems.filter(({ item }) => selectedCaseIds.has(item.id)).length;
      all.checked = Boolean(pageItems.length) && selectedOnPage === pageItems.length; all.indeterminate = selectedOnPage > 0 && selectedOnPage < pageItems.length;
      all.onchange = () => { if (all.checked) pageItems.forEach(({ item }) => selectedCaseIds.add(item.id)); else pageItems.forEach(({ item }) => selectedCaseIds.delete(item.id)); draw(); };
      head.append(all); ['编号', '案例 / 车型 / 品牌', '使用产品', '施工时间', '操作'].forEach((title) => head.append(el('span', title)));
      table.replaceChildren(head);
      for (const { item, index } of pageItems) {
        const row = el('div', undefined, 'manager-row case-manager-row');
        const title = el('div'); title.append(el('strong', item.title || item.model || '未命名案例'), el('div', [brands.get(item.brandId), item.model || item.vehicle, item.id].filter(Boolean).join(' · '), 'hint'));
        const checkbox = el('input'); checkbox.type = 'checkbox'; checkbox.checked = selectedCaseIds.has(item.id); checkbox.setAttribute('aria-label', `选择案例 ${caseName(item)}`); checkbox.onchange = () => { if (checkbox.checked) selectedCaseIds.add(item.id); else selectedCaseIds.delete(item.id); draw(); };
        const actions = el('span', undefined, 'row-actions'); const deleteCase = button('删除', () => { if (!confirm(`确定删除案例「${caseName(item)}」吗？\n此操作不可撤销。`)) return; remove([item.id]); }); deleteCase.className = 'danger'; deleteCase.dataset.write = 'true'; actions.append(button('编辑', () => open(item)), deleteCase);
        row.append(checkbox, el('span', String(index + 1).padStart(2, '0')), title, el('span', products.get(item.productId) || item.product || '未关联'), el('span', item.constructionDate || item.date || '未填写'), actions); table.append(row);
      }
      if (!matches.length) table.append(el('p', '没有匹配案例，请调整搜索或筛选条件。', 'empty'));
      const previous = button('上一页', () => { caseListState.page--; draw(); }); previous.disabled = caseListState.page === 1;
      const next = button('下一页', () => { caseListState.page++; draw(); }); next.disabled = caseListState.page === pages;
      pagination.replaceChildren(previous, el('span', `第 ${caseListState.page} / ${pages} 页`), next);
      table.scrollTop = 0;
    };
    search.oninput = () => { caseListState.query = search.value; caseListState.page = 1; selectedCaseIds.clear(); draw(); };
    shell.append(toolbar, summary, selection, table, pagination); root.append(shell); draw(); return;
  }
  root.append(button('返回案例列表', () => { caseEditing = false; render(); }));
  const item = data.cases[index], form = el('fieldset'); form.append(el('legend', `当前：CASE ${String(index + 1).padStart(2, '0')} · ${item.title || '未命名案例'}`), el('p', '首页最多展示 3 个推荐案例；未设置时自动使用排序最前的 3 个有效案例。', 'hint'));
  const actions = el('div', undefined, 'actions'); const deleteCurrent = button('删除当前案例', () => { const caseName = item.title || item.model || item.vehicle || item.id; if (!confirm(`确定删除案例「${caseName}」吗？\n此操作不可撤销。`)) return; data.cases.splice(index, 1); activeCaseId = ''; caseEditing = false; localStorage.setItem('voocoo-editor-case', activeCaseId); changed(); render(); }); deleteCurrent.className = 'danger'; deleteCurrent.dataset.write = 'true'; actions.append(button('案例上移', () => { if (!index) return; [data.cases[index - 1], data.cases[index]] = [data.cases[index], data.cases[index - 1]]; render(); }), button('案例下移', () => { if (index === data.cases.length - 1) return; [data.cases[index + 1], data.cases[index]] = [data.cases[index], data.cases[index + 1]]; render(); }), deleteCurrent); form.append(actions);
  const relations = el('fieldset'); relations.append(el('legend', '案例筛选关联'));
  const makeSelect = (labelText, value, entries, onChange) => { const label = el('label', labelText); const select = el('select'); select.append(el('option', '未关联')); select.firstChild.value = ''; entries.forEach(([id, name]) => { const option = el('option', name); option.value = id; if (id === value) option.selected = true; select.append(option); }); select.onchange = () => { onChange(select.value); changed(); }; label.append(select); relations.append(label); };
  makeSelect('使用产品', item.productId, data.products.map((product) => [product.id, product.name]), (value) => { item.productId = value; item.product = data.products.find((product) => product.id === value)?.name || item.product; });
  makeSelect('汽车品牌', item.brandId, data.carBrands.map((brand) => [brand.id, brand.name]).sort((a, b) => new Intl.Collator('zh-Hans-u-co-pinyin').compare(a[1], b[1])), (value) => { item.brandId = value; });
  const modelLabel = el('label', '具体车型'); const model = el('input'); model.value = item.model; model.oninput = () => { item.model = model.value; changed(); }; modelLabel.append(model); relations.append(modelLabel); form.append(relations); fields(item, form, ['cases', String(index)], ['images', 'product', 'vehicle', 'productId', 'brandId', 'model']); caseImageManager(item, index, form); root.append(form);
}
function seriesHighlightsEditor(root) {
  const defaults = [{ bigChar: '高', title: '高透亮泽', english: 'HIGH GLOSS' }, { bigChar: '耐', title: '耐久防护', english: 'DURABLE PROTECTION' }, { bigChar: '自', title: '自修复涂层', english: 'SELF-HEALING COATING' }, { bigChar: '精', title: '精准贴合', english: 'PRECISION FIT' }];
  const items = data.home.productIntro.seriesImages || [];
  const seriesList = data.productSeries || [];
  const tabs = el('div', undefined, 'case-tabs');
  for (const series of seriesList) { const tab = button(series.englishName || series.name, () => { activeSeriesEditor = series.id; localStorage.setItem('voocoo-editor-series', series.id); render(); }); if (series.id === activeSeriesEditor || series.id.toUpperCase() === activeSeriesEditor) tab.className = 'active'; tabs.append(tab); }
  root.append(el('h3', '产品卖点'), tabs);
  const item = items.find((entry) => entry.series.toLowerCase() === activeSeriesEditor.toLowerCase());
  if (!item) return root.append(el('p', '当前系列配置尚未建立。', 'empty'));
  if (!Array.isArray(item.highlights) || item.highlights.length !== 4) item.highlights = structuredClone(defaults);
  const hero = el('fieldset'); hero.append(el('legend', '首页系列主视觉'));
  hero.append(el('p', '系列首页图片作为系列资料保留；当前首页产品区不显示独立主视觉图。手机图为空时自动使用 PC 图。', 'hint'));
  fields(item, hero, ['home', 'productIntro', 'seriesImages', String(items.indexOf(item))], ['series', 'text', 'highlights']);
  root.append(hero);
  item.highlights.forEach((highlight, index) => { const group = el('fieldset'); group.append(el('legend', `卖点 ${String(index + 1).padStart(2, '0')}`)); fields(highlight, group, ['home', 'productIntro', 'seriesImages', String(items.indexOf(item)), 'highlights', String(index)]); root.append(group); });
}
function seriesDialog(series, index) {
  const count = data.products.filter((product) => product.series.toLowerCase() === series.id.toLowerCase()).length;
  const dialog = el('dialog', undefined, 'series-delete-dialog');
  dialog.append(el('h3', '删除系列'), el('p', `当前系列包含 ${count} 个产品，删除系列会同时影响这些产品及网站对应展示，是否继续？`));
  const actions = el('div', undefined, 'actions');
  actions.append(button('取消', () => dialog.close()), button('确认删除', () => { data.productSeries.splice(index, 1); data.home.productIntro.seriesImages = data.home.productIntro.seriesImages.filter((item) => item.series.toLowerCase() !== series.id.toLowerCase()); data.products = data.products.filter((product) => product.series.toLowerCase() !== series.id.toLowerCase()); activeSeriesEditor = data.productSeries[0]?.id || ''; dialog.close(); dialog.remove(); render(); }));
  dialog.append(actions); document.body.append(dialog); dialog.showModal();
}
function heroLayoutEditor(root, page) {
  const hero = data.site.pageHeroes[page];
  const defaults = heroLayoutDefaults[page];
  const value = (key) => hero[key] ?? defaults[key];
  const clamp = (amount) => Math.min(100, Math.max(0, Number(amount) || 0));
  const height = (amount, mobile) => Math.min(mobile ? 520 : 720, Math.max(mobile ? 260 : 320, Number(amount) || defaults[mobile ? 'mobileHeroMinHeight' : 'desktopHeroMinHeight']));
  const card = el('fieldset', undefined, 'editor-card hero-layout-editor'); card.append(el('legend', '页面 Hero'));
  const content = el('div', undefined, 'fields');
  for (const [key, label, multiline] of [['eyebrow', '英文标签', false], ['title', '主标题', false], ['description', '页面简介', true]]) {
    const field = el('label', undefined, 'field'); field.append(el('span', label)); const input = el(multiline ? 'textarea' : 'input'); input.value = hero[key] || ''; input.oninput = () => { hero[key] = input.value; changed(); preview(); }; field.append(input); content.append(field);
  }
  card.append(content);
  const controls = el('div', undefined, 'hero-layout-controls');
  const layoutControl = (name, alignKey, positionKey) => {
    const row = el('section', undefined, 'hero-layout-control'); row.append(el('strong', name));
    const actions = el('div', undefined, 'actions');
    for (const [align, text, position] of [['left', '左对齐', 0], ['center', '居中', 50]]) { const action = button(text, () => { hero[alignKey] = align; hero[positionKey] = position; changed(); render(); }); if (value(alignKey) === align) action.className = 'active'; actions.append(action); }
    const range = el('input'); range.type = 'range'; range.min = '0'; range.max = '100'; range.value = String(clamp(value(positionKey))); const output = el('output', `${range.value}%`); range.oninput = () => { hero[positionKey] = clamp(range.value); output.textContent = `${hero[positionKey]}%`; changed(); preview(); };
    const slider = el('label', undefined, 'hero-position-slider'); slider.append(el('span', '水平位置'), range, output); row.append(actions, slider); return row;
  };
  const mode = heroPreviewMode === 'mobile'; const layoutKeys = mode ? { titleAlign: 'mobileTitleAlign', titlePositionX: 'mobileTitlePositionX', descriptionAlign: 'mobileDescriptionAlign', descriptionPositionX: 'mobileDescriptionPositionX' } : { titleAlign: 'titleAlign', titlePositionX: 'titlePositionX', descriptionAlign: 'descriptionAlign', descriptionPositionX: 'descriptionPositionX' };
  controls.append(el('h3', mode ? '手机端布局' : '桌面端布局'), layoutControl('标题布局（英文标签跟随）', layoutKeys.titleAlign, layoutKeys.titlePositionX), layoutControl('简介布局', layoutKeys.descriptionAlign, layoutKeys.descriptionPositionX));
  const heightKey = mode ? 'mobileHeroMinHeight' : 'desktopHeroMinHeight';
  const heightControl = el('section', undefined, 'hero-layout-control'); heightControl.append(el('strong', 'Hero 高度'));
  const heightRange = el('input'); heightRange.type = 'range'; heightRange.min = mode ? '260' : '320'; heightRange.max = mode ? '520' : '720'; heightRange.value = String(height(value(heightKey), mode));
  const heightOutput = el('output', `${heightRange.value}px`); heightRange.oninput = () => { hero[heightKey] = height(heightRange.value, mode); heightOutput.textContent = `${hero[heightKey]}px`; changed(); preview(); };
  const heightSlider = el('label', undefined, 'hero-position-slider'); heightSlider.append(el('span', 'Hero 高度'), heightRange, heightOutput); heightControl.append(heightSlider, el('p', `矮 ${heightRange.min}px — 高 ${heightRange.max}px。设置最低高度，长文案会自动撑高；保留上下留白。`, 'hint')); controls.append(heightControl);
  const textPositionKey = mode ? 'mobileHeroTextPositionY' : 'desktopHeroTextPositionY';
  const row = el('section', undefined, 'hero-layout-control'); row.append(el('strong', '标题组垂直位置'));
  const range = el('input'); range.type = 'range'; range.min = '0'; range.max = '100'; range.step = '1'; range.value = String(clamp(value(textPositionKey)));
  const output = el('output', `${range.value}%`);
  range.oninput = () => { hero[textPositionKey] = clamp(range.value); output.textContent = `${hero[textPositionKey]}%`; changed(); preview(); };
  const slider = el('label', undefined, 'hero-position-slider'); slider.append(el('span', '标题组垂直位置'), range, output);
  row.append(slider, el('p', '0% 偏上 · 50% 居中 · 100% 偏下。整组文字一起移动，上下保留安全留白；与 Hero 高度独立。', 'hint')); controls.append(row);
  const reset = button('恢复默认布局', () => { const keys = mode ? ['mobileTitleAlign', 'mobileTitlePositionX', 'mobileDescriptionAlign', 'mobileDescriptionPositionX', 'mobileHeroMinHeight'] : ['titleAlign', 'titlePositionX', 'descriptionAlign', 'descriptionPositionX', 'desktopHeroMinHeight']; keys.push(textPositionKey); Object.assign(hero, Object.fromEntries(keys.map((key) => [key, defaults[key]]))); changed(); render(); }); reset.dataset.write = 'true'; card.append(controls, reset, el('p', `仅恢复${mode ? '手机' : '桌面'}端布局和高度，保留另一端设置及全部文案。`, 'hint'));
  const previewCard = el('section', undefined, 'hero-layout-preview'); previewCard.append(el('h3', '效果预览'));
  const previewActions = el('div', undefined, 'actions'); for (const [modeName, label] of [['desktop', '桌面预览'], ['mobile', '手机预览']]) { const action = button(label, () => { heroPreviewMode = modeName; render(); }); if (heroPreviewMode === modeName) action.className = 'active'; previewActions.append(action); }
  const frame = el('div', undefined, `hero-layout-preview-frame ${heroPreviewMode} positioned`); const titleBlock = el('div', undefined, 'hero-layout-preview-title'); const eyebrow = el('p'); const title = el('h2'); const descriptionBlock = el('div', undefined, 'hero-layout-preview-description'); const description = el('p'); titleBlock.append(eyebrow, title); descriptionBlock.append(description); frame.append(titleBlock, descriptionBlock); previewCard.append(previewActions, frame); root.append(card, previewCard);
  function preview() { const mobile = heroPreviewMode === 'mobile'; const pick = (desktop, mobileKey) => mobile ? value(mobileKey) : value(desktop); frame.style.minHeight = `${height(value(mobile ? 'mobileHeroMinHeight' : 'desktopHeroMinHeight'), mobile)}px`; frame.style.setProperty('--hero-text-position-y', String(clamp(value(textPositionKey)))); eyebrow.textContent = hero.eyebrow ?? ''; title.textContent = hero.title ?? ''; description.textContent = hero.description ?? ''; titleBlock.style.left = `${clamp(pick('titlePositionX', 'mobileTitlePositionX'))}%`; titleBlock.style.transform = `translateX(-${clamp(pick('titlePositionX', 'mobileTitlePositionX'))}%)`; titleBlock.style.textAlign = pick('titleAlign', 'mobileTitleAlign'); descriptionBlock.style.left = `${clamp(pick('descriptionPositionX', 'mobileDescriptionPositionX'))}%`; descriptionBlock.style.transform = `translateX(-${clamp(pick('descriptionPositionX', 'mobileDescriptionPositionX'))}%)`; descriptionBlock.style.textAlign = pick('descriptionAlign', 'mobileDescriptionAlign'); }
  preview();
}
function legacyHomeFeatures(product) {
  return [['厚度', product.thickness], ['质保', product.warranty], ['涂层', product.coating], ['基材', product.material], ['胶水', product.adhesive]]
    .filter(([, description]) => Boolean(description))
    .map(([title, description], index) => ({ id: `${product.id}-legacy-feature-${index}`, title, description }));
}
function editableHomeFeatures(product) {
  if (!Array.isArray(product.homeFeatures)) product.homeFeatures = legacyHomeFeatures(product).map((item) => ({ ...item }));
  return product.homeFeatures;
}
function homeFeaturesEditor(product, root) {
  const items = Array.isArray(product.homeFeatures) ? product.homeFeatures : legacyHomeFeatures(product);
  const group = el('fieldset', undefined, 'editor-card home-features-editor');
  group.append(el('legend', `04 · 首页产品特点（${items.length}/6）`), el('p', '首页和产品列表共用这里的特点。修改后请点击保存，等待预览同步完成再刷新页面。旧产品首次修改时会自动转为新结构，原固定参数保留兼容。', 'hint'));
  const grid = el('div', undefined, 'home-feature-list');
  items.forEach((item, index) => {
    const card = el('div', undefined, 'home-feature-item');
    const title = el('label', undefined, 'field'); title.append(el('span', '名称'));
    const titleInput = el('input'); titleInput.value = item.title; titleInput.placeholder = '例如：质保';
    titleInput.oninput = () => { editableHomeFeatures(product)[index].title = titleInput.value; changed(); };
    title.append(titleInput);
    const description = el('label', undefined, 'field'); description.append(el('span', '内容'));
    const descriptionInput = el('textarea'); descriptionInput.value = item.description; descriptionInput.placeholder = '例如：10年';
    descriptionInput.oninput = () => { editableHomeFeatures(product)[index].description = descriptionInput.value; changed(); };
    description.append(descriptionInput);
    const actions = el('div', undefined, 'actions');
    actions.append(button('上移', () => { const features = editableHomeFeatures(product); if (index) [features[index - 1], features[index]] = [features[index], features[index - 1]]; render(); }), button('下移', () => { const features = editableHomeFeatures(product); if (index < features.length - 1) [features[index + 1], features[index]] = [features[index], features[index + 1]]; render(); }), button('删除', () => { editableHomeFeatures(product).splice(index, 1); render(); }));
    card.append(el('strong', `特点 ${index + 1}`), title, description, actions); grid.append(card);
  });
  group.append(grid);
  const add = button('+ 新增特点', () => { const features = editableHomeFeatures(product); if (features.length >= 6) return; let n = features.length + 1; let id = `${product.id}-feature-${n}`; while (features.some((item) => item.id === id)) id = `${product.id}-feature-${++n}`; features.push({ id, title: '', description: '' }); render(); });
  add.disabled = items.length >= 6; group.append(add);
  if (items.length >= 6) group.append(el('small', '最多 6 项特点。', 'hint'));
  root.append(group);
}
function productManager(root, mode = 'products') {
  const seriesList = data.productSeries || [];
  if (!seriesList.some((item) => item.id === activeSeriesEditor)) activeSeriesEditor = seriesList[0]?.id || '';
  const tabs = el('div', undefined, 'case-tabs editor-sticky-tabs');
  seriesList.forEach((item) => { const tab = button(item.name || item.id, () => { activeSeriesEditor = item.id; localStorage.setItem('voocoo-editor-series', item.id); activeProductId = ''; render(); }); if (item.id === activeSeriesEditor) tab.className = 'active'; tabs.append(tab); });
  tabs.append(button('+ 新增系列', () => { let n = 1, id = 'series-1'; while (seriesList.some((item) => item.id === id)) id = `series-${++n}`; const item = structuredClone(templates.productSeries); item.id = id; item.name = `新系列 ${n}`; item.englishName = `SERIES ${n}`; seriesList.push(item); data.home.productIntro.seriesImages.push({ series: id, image: '', mobileImage: '', text: '', highlights: [] }); activeSeriesEditor = id; render(); }));
  root.append(tabs);
  const index = seriesList.findIndex((item) => item.id === activeSeriesEditor); if (index < 0) return;
  const series = seriesList[index];
  const info = el('fieldset', undefined, 'editor-card'); info.append(el('legend', '01 · 系列基础信息'));
  const actions = el('div', undefined, 'actions');
  actions.append(button('复制系列', () => { let n = 2, id = `${series.id}-copy`; while (seriesList.some((item) => item.id === id)) id = `${series.id}-copy-${n++}`; const copy = structuredClone(series); copy.id = id; copy.name = `${series.name} 副本`; copy.enabled = false; copy.showOnHome = false; seriesList.splice(index + 1, 0, copy); const visual = data.home.productIntro.seriesImages.find((item) => item.series.toLowerCase() === series.id.toLowerCase()); if (visual) data.home.productIntro.seriesImages.push({ ...structuredClone(visual), series: id }); for (const product of data.products.filter((item) => item.series.toLowerCase() === series.id.toLowerCase())) { const duplicate = structuredClone(product); duplicate.id = `${product.id}-${id}`.toLowerCase().replace(/[^a-z0-9-]/g, ''); duplicate.series = id; duplicate.seriesLabel = copy.name; data.products.push(duplicate); } activeSeriesEditor = id; render(); }), button('系列上移', () => { if (index) [seriesList[index - 1], seriesList[index]] = [seriesList[index], seriesList[index - 1]]; render(); }), button('系列下移', () => { if (index < seriesList.length - 1) [seriesList[index + 1], seriesList[index]] = [seriesList[index], seriesList[index + 1]]; render(); }), button('删除系列', () => seriesDialog(series, index))); info.append(actions); fields(series, info, ['productSeries', String(index)]); if (mode === 'series') { root.append(info); return; }
  const products = data.products.filter((item) => item.series.toLowerCase() === series.id.toLowerCase());
  if (!products.some((item) => item.id === activeProductId)) activeProductId = products[0]?.id || '';
  const productTabs = el('div', undefined, 'case-tabs'); products.forEach((item) => { const tab = button(item.name || item.id, () => { activeProductId = item.id; localStorage.setItem('voocoo-editor-product', item.id); render(); }); if (item.id === activeProductId) tab.className = 'active'; productTabs.append(tab); }); productTabs.append(button('+ 新增产品', () => { const item = structuredClone(templates.products); let n = 1; while (data.products.some((entry) => entry.id === `product-${n}`)) n++; item.id = `product-${n}`; item.series = series.id; item.seriesLabel = series.name; item.status = 'placeholder'; data.products.push(item); activeProductId = item.id; render(); })); root.append(el('h3', '02 · 产品管理'), productTabs);
  const productIndex = data.products.findIndex((item) => item.id === activeProductId); if (productIndex < 0) return;
  const product = data.products[productIndex], form = el('fieldset', undefined, 'editor-card'); form.append(el('legend', `03 · 产品编辑 · ${product.name || '未命名产品'}`));
  const productActions = el('div', undefined, 'actions'); productActions.append(button('产品上移', () => { const all = data.products, previous = all.slice(0, productIndex).map((item, i) => [item, i]).filter(([item]) => item.series.toLowerCase() === series.id.toLowerCase()).at(-1); if (previous) [all[previous[1]], all[productIndex]] = [all[productIndex], all[previous[1]]]; render(); }), button('产品下移', () => { const all = data.products, next = all.slice(productIndex + 1).findIndex((item) => item.series.toLowerCase() === series.id.toLowerCase()); if (next >= 0) [all[productIndex + 1 + next], all[productIndex]] = [all[productIndex], all[productIndex + 1 + next]]; render(); }), button('删除当前产品', () => { if (confirm('删除当前产品？保存前可取消恢复。')) { data.products.splice(productIndex, 1); activeProductId = ''; render(); } })); form.append(productActions); fields(product, form, ['products', String(productIndex)], ['homeFeatures', 'thickness', 'warranty', 'material', 'coating', 'adhesive']); root.append(form); homeFeaturesEditor(product, root);
}
function renderNavigation() {
  $('nav').replaceChildren();
  const addItems = (items, parent, depth = 1) => items.forEach(([key, title, children]) => {
    const item = el('div', undefined, `nav-item depth-${depth}`); const activeBranch = section === key || section.startsWith(key + '.');
    const b = button(children?.length ? `${activeBranch ? '▾' : '▸'} ${title}` : title, () => { if (children?.length) group.hidden = !group.hidden; else { section = key; render(); } });
    if (section === key) b.className = 'active'; else if (activeBranch) b.className = 'branch-active'; item.append(b); parent.append(item);
    let group; if (children?.length) { group = el('div', undefined, 'nav-group'); group.hidden = !activeBranch; item.append(group); addItems(children, group, depth + 1); }
  });
  addItems(navigation, $('nav'));
}
function render() {
  if (!data) return;
  section = sectionDefaults[section] || section;
  if (!sectionTitles[section]) section = 'home.banner';
  localStorage.setItem('voocoo-editor-section', section);
  $('title').textContent = sectionTitles[section];
  renderNavigation();
  $('content').replaceChildren();
  if (section === 'cases.manage')
    caseManager($('content'));
  else if (section === 'home.cases')
    homeCaseManager($('content'));
  else if (section === 'cases.filters.brands')
    brandManager($('content'));
  else if (section === 'cases.filters.products')
    productFilterManager($('content'));
  else if (section === 'products.manage')
    productManager($('content'));
  else if (section === 'products.images')
    productImagesManager($('content'));
  else if (section === 'products.series')
    productManager($('content'), 'series');
  else if (section === 'products.hero')
    heroLayoutEditor($('content'), 'products');
  else if (section === 'cases.hero')
    heroLayoutEditor($('content'), 'cases');
  else if (section === 'stores.hero')
    heroLayoutEditor($('content'), 'stores');
  else if (section === 'video')
    fields(data.home.video, $('content'), ['home', 'video']);
  else if (section === 'company.info')
    fields(data.company, $('content'), ['company'], ['qrcode', 'qrCodes']);
  else if (section === 'company.navigation')
    array(data.site.navigation, 'navigation', $('content'), ['site', 'navigation']);
  else if (section === 'company.qr')
    fields({ qrCodes: data.company.qrCodes }, $('content'), ['company']);
  else if (section === 'home.banner')
    fields({ heroSlides: data.home.heroSlides }, $('content'), ['home']);
  else if (section === 'home.products')
    seriesHighlightsEditor($('content'));
  else if (section === 'stores.manage')
    array(data.stores, 'stores', $('content'), ['stores']);
  else if (section.startsWith('seo.')) {
    const key = section.split('.')[1]; fields(data.seo[key], $('content'), ['seo', key]);
  }
  else if (section === 'brand') fields(data.brand, $('content'), ['brand']);
  else if (section === 'site') fields(data.site, $('content'), ['site'], ['pageHeroes', 'innerHeroHeights']);
  if (section === 'site') {
    $('content').append(el('h3', '全局联系方式 / Footer（与联系我们共用）'));
    fields(data.company, $('content'), ['company'], ['qrcode', 'qrCodes']);
  }
  state();
}
$('save').onclick = async () => {
  normalizeProductSeries();
  busy = true;
  saveStatus = '';
  state('● 保存中');
  message('正在保存内容…');
  try {
    const result = await api('save', { data, revision });
    accept(result);
    saveStatus = '';
    message(
      '保存成功。' +
        (result.warnings.length
          ? `\nWARN：${result.warnings.length} 项资料尚待完善（详见网站内容状态）。`
          : ''),
    );
  } catch (e) {
    console.error('[editor-save]', e);
    const failure = e.saveError || { code: 'SAVE_UNKNOWN', message: '发生未识别的保存错误', solution: '请查看编辑器启动窗口中的错误信息，或重新启动编辑器后再试。' };
    message(`${failure.code === 'SERVICE_UNAVAILABLE' ? '无法连接到本地编辑器服务' : '保存失败'}\n原因：${failure.message}\n解决方法：${failure.solution}\n错误编号：${failure.code}${data.home.video.src !== baseline.home.video.src ? '\n新上传的视频仍保留在“管理上传资源”，可在确认后重试保存或手动回收。' : ''}`);
    saveStatus = `● ${failure.code === 'SERVICE_UNAVAILABLE' ? '服务连接失败' : failure.message}`;
  } finally {
    busy = false;
    $('content').inert = false;
    $('nav').inert = false;
    state();
  }
};
$('reconnect').onclick = async () => { await checkConnection(); message(serviceOutdated ? '编辑器界面已更新，但当前服务仍是旧版本。请重新开启编辑器后再保存。' : connected ? '编辑器服务已连接。' : '本地编辑服务连接失败，请确认「启动唯卡内容编辑器.bat」仍在运行。'); };
window.addEventListener('beforeunload', (event) => {
  if (dirty() || busy) {
    event.preventDefault();
  }
});
await load();
window.setInterval(() => { void checkConnection(); }, 30000);

async function exchangeTask(fn) {
  if (busy || !connected || !data || serviceOutdated) return message('请先连接新版编辑器');
  if (dirty()) return message('请先保存当前修改，再导入或导出');
  busy=true;
  state('正在处理网站数据…');
  try { await fn(); }
  catch(e) { message(e.message); }
  finally { busy=false; state(); }
}
async function transfer(route,body,type) {
  const response=await fetch('/api/'+route,{method:'POST',headers:{'X-Editor-Token':token,'Content-Type':type},body});
  if (!response.ok) throw Error((await response.json()).error || '文件处理失败');
  return response;
}
for (const zip of [false,true]) {
  $(zip?'exportZip':'exportJson').onclick=()=>exchangeTask(async()=>{
    const r=await transfer('export',JSON.stringify({revision,zip}),'application/json');
    const link=el('a');
    link.href=URL.createObjectURL(await r.blob());
    link.download='唯卡网站数据_'+new Date().toISOString().replace(/[:.]/g,'-')+(zip?'.zip':'.json');
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    message(zip?'已生成 JSON 和交付基线后新增引用的上传素材包。':'已生成网站 JSON，仅包含素材路径。');
  });
}
$('setBase').onclick=()=>exchangeTask(async()=>{
  if (!confirm('仅在交付前，双方内容和素材完全一致时分别操作。重设后，现有素材不再包含在增量 ZIP 中。确定重设？')) return;
  await api('base',{revision});
  message('已将当前保存的内容设为交付基线。');
});
$('importContent').onclick=()=>exchangeTask(async()=>{ $('exchangeFile').click(); });
$('exchangeFile').onchange=()=>exchangeTask(async()=>{
  const input=$('exchangeFile'), file=input.files[0];
  input.value='';
  if (!file) return;
  if (file.size>140*1024**2) throw Error('文件超过 140 MB');
  const r=await transfer('compare',file,'application/octet-stream');
  const plan=await r.json();
  if (plan.revision!==revision) throw Error('本地数据已更新，请刷新编辑器');
  const panel=$('comparePanel');
  panel.replaceChildren(el('h2','导入对比 · '+plan.rows.length+' 项差异'),
    el('p',plan.shared?'已匹配交付基线，默认仅勾选客户单方修改。':'双方基线不同，无法判断修改方，请逐项确认。'));
  if (plan.missing.length) panel.append(el('p','缺少素材，请补齐后导入：'+plan.missing.join('、'),'warning'));
  if (plan.conflicts.length) panel.append(el('p','同名素材冲突：'+plan.conflicts.join('、'),'warning'));
  const table=el('table'), head=el('tr');
  for(const name of ['选择','位置 / 状态','本地','客户']) head.append(el('th',name));
  table.append(head);
  const show=v=>v===undefined?'（无）':typeof v==='string'?v:JSON.stringify(v,null,2);
  const checks=plan.rows.map(row=>{
    const tr=el('tr'), box=el('input'), td=el('td');
    box.type='checkbox'; box.checked=row.status==='客户修改'; td.append(box);
    tr.append(td,el('td',row.label+' · '+row.kind+' · '+row.status),el('td',show(row.a)),el('td',show(row.b)));
    table.append(tr);
    return box;
  });
  const actions=el('div',undefined,'exchange');
  actions.append(button('取消',()=>panel.close()));
  function apply(all) {
    const indices=checks.flatMap((c,i)=>all||c.checked?[i]:[]);
    if (!indices.length) return alert('请先选择差异');
    if (!confirm('将按客户数据应用 '+indices.length+' 项修改（含所选删除或冲突项），保存前自动备份。确认继续？')) return;
    panel.close();
    exchangeTask(async()=>{
      message('正在导入并更新已开启的预览…');
      const result=await api('apply',{id:plan.id,indices,revision});
      accept(result);
      message('已导入 '+indices.length+' 项，原数据已备份。');
    });
  }
  if (checks.length) actions.append(button('导入选中项',()=>apply(false)),button('全部导入',()=>apply(true)));
  panel.append(table,actions);
  panel.showModal();
});
