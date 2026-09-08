const $ = (id) => document.getElementById(id);
let data,
  baseline,
  revision,
  token,
  busy = false,
  section = localStorage.getItem('voocoo-editor-section') || 'dashboard';
const sections = {
  dashboard: '网站内容状态',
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
  enabled: '启用视频',
  type: '视频来源',
  sections: '内容 Section',
  id: '唯一 ID',
  eyebrow: '顶部小标题',
  title: '标题',
  highlight: '重点文字',
  subtitle: '副标题',
  description: '简介 / 描述',
  desktopImage: 'PC 图片',
  mobileImage: '手机端图片（Mobile）',
  ctaPrimary: '主按钮文字',
  ctaPrimaryLink: '主按钮链接（空值保留原行为）',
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
  specs: '产品参数',
  value: '参数值',
  detailContent: '详细介绍',
  detailImages: '详情图',
  vehicle: '车型',
  product: '使用产品',
  store: '施工门店',
  date: '日期',
  cover: '封面图',
  gallery: '详情图片',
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
  copyright: '版权信息',
  icp: 'ICP备案',
  brandChinese: '品牌中文',
  brandEnglish: '品牌英文',
  logo: 'Logo',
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
    subtitle: '',
    category: '',
    description: '',
    image: '',
    mobileImage: '',
    tags: [],
    features: [],
    specs: [],
    detailImages: [],
    detailContent: '',
    status: 'placeholder',
  },
  cases: {
    id: '',
    title: '',
    subtitle: '',
    vehicle: '',
    product: '',
    store: '',
    date: '',
    cover: '',
    gallery: [],
    description: '',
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
  gallery: '',
  detailImages: '',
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
  n.onclick = fn;
  return n;
}
const dirty = () => JSON.stringify(data) !== JSON.stringify(baseline);
function state(message) {
  $('content').inert = busy;
  $('nav').inert = busy;
  $('state').textContent = message || (dirty() ? '● 有未保存修改' : '● 已保存');
  $('save').disabled = busy || !dirty();
}
function changed() {
  state();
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
  ).catch(error => { throw route === 'upload-video' ? Error('视频上传请求失败，请检查网络或重新启动本地编辑器后重试。') : error; });
  if (route === 'upload-video' && r.status === 413) throw Error('视频文件超过服务器允许的上传大小（50 MB）。请压缩视频后重新上传。');
  const result = await r.json().catch(error => { throw route === 'upload-video' ? Error('视频文件保存失败，请重试。服务器未返回有效响应。') : error; });
  if (route === 'upload-video' && !r.ok) throw Error('视频文件保存失败，请重试。原因：' + (result.error || '服务端拒绝文件'));
  if (!r.ok) throw Error(result.error);
  return result;
}
function accept(result) {
  data = result.data;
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
  /^(image|desktopImage|mobileImage|cover|poster|logo|qrcode|ogImage)$/.test(
    key,
  ) || ['gallery', 'detailImages'].includes(path.at(-2));
function refCount(url) {
  let count = 0;
  walk(data, (v) => {
    if (v === url) count++;
  });
  return count;
}
function imageField(parent, key, path, holder, displayLabel = labels[key] || '图片') {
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
      parent[key] = result.path;
      await refresh();
      message(
        '图片已上传；点击保存后网站采用新图片。资料状态请在核对文案后确认。',
      );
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
      parent[key] = '';
      void refresh();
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
function fields(obj, root, path) {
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
    pair.append(images, el('p', '手机端图片独立上传；未填写时自动使用 PC 图片。网站在宽度不超过 800px 时使用手机端图。', 'hint'));
    grid.append(pair);
  }
  for (const [key, value] of Object.entries(obj)) {
    if (pairedImages && [desktopKey, 'mobileImage'].includes(key)) continue;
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
    const label = el('label', undefined, 'field');
    label.append(el('span', labels[key] || key));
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
      input.placeholder = '未填写';
    }
    if (key === 'type') {
      input = el('select'); const option = el('option', '本地文件'); option.value = 'local'; input.append(option);
    }
    input.value = typeof value === 'boolean' ? '' : (value ?? '');
    input.dataset.path = at.join('.');
    input.oninput = () => {
      obj[key] = typeof value === 'boolean' ? input.checked : ['latitude', 'longitude'].includes(key)
        ? input.value === ''
          ? null
          : Number(input.value)
        : input.value;
      changed();
    };
    label.append(input);
    grid.append(label);
  }
}
function array(items, key, root, path) {
  items.forEach((item, index) => {
    const group = el('fieldset');
    group.append(
      el(
        'legend',
        `${key === 'heroSlides' ? 'Banner' : labels[key] || sections[key] || key} ${String(index + 1).padStart(2, '0')} ${item?.name || item?.title || ''}`,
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
    actions.append(
      up,
      down,
      button('删除此项', () => {
        if (confirm('删除此内容项？保存前可取消恢复。')) {
          items.splice(index, 1);
          render();
        }
      }),
    );
    group.append(actions);
    if (item && typeof item === 'object')
      fields(item, group, [...path, String(index)]);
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
    root.append(group);
  });
  if (!items.length)
    root.append(el('p', '暂无内容，可添加客户真实资料。', 'empty'));
  root.append(
    button(`新增${sections[key] || labels[key] || '内容'}`, () => {
      const item = structuredClone(templates[key] ?? '');
      if (item && typeof item === 'object' && 'id' in item) {
        let n = 1;
        while (items.some((x) => x.id === `${key.toLowerCase()}-${n}`)) n++;
        item.id = `${key.toLowerCase()}-${n}`;
      }
      items.push(item);
      render();
    }),
  );
}
function render() {
  if (!data) return;
  if (!sections[section]) section = 'dashboard';
  localStorage.setItem('voocoo-editor-section', section);
  $('title').textContent = sections[section];
  $('nav').replaceChildren();
  for (const [key, title] of Object.entries(sections)) {
    const b = button(title, () => {
      section = key;
      render();
    });
    if (key === section) b.className = 'active';
    $('nav').append(b);
  }
  $('content').replaceChildren();
  if (section === 'dashboard') {
    dashboard($('content'));
    $('content').append(
      button('管理上传资源', () => {
        void assets();
      }),
    );
  } else if (section === 'video')
    fields(data.home.video, $('content'), ['home', 'video']);
  else if (Array.isArray(data[section]))
    array(data[section], section, $('content'), [section]);
  else fields(data[section], $('content'), [section]);
  if (section === 'site') {
    $('content').append(el('h3', '全局联系方式 / Footer（与联系我们共用）'));
    fields(data.company, $('content'), ['company']);
  }
  state();
}
$('save').onclick = async () => {
  busy = true;
  state('● 保存中');
  message('保存中…');
  try {
    const result = await api('save', { data, revision });
    accept(result);
    message(
      '保存成功。' +
        (result.warnings.length
          ? `\nWARN：${result.warnings.length} 项资料尚待完善（详见网站内容状态）。`
          : ''),
    );
  } catch (e) {
    message('保存失败：' + e.message + (data.home.video.src !== baseline.home.video.src ? '。新上传的视频仍保留在“管理上传资源”，可在确认后重试保存或手动回收。' : ''));
    state('● 保存失败（修改已保留）');
  } finally {
    busy = false;
    $('content').inert = false;
    $('nav').inert = false;
    $('save').disabled = !dirty();
  }
};
$('cancel').onclick = () => {
  if (busy) return;
  data = structuredClone(baseline);
  render();
  message(
    '已取消本次修改，恢复上次读取 / 保存状态。上传但未引用的文件会保留。',
  );
};
$('reload').onclick = () => {
  if (!busy && (!dirty() || confirm('放弃未保存修改并重新读取？'))) void load();
};
$('preview').onclick = async () => {
  const win = window.open('about:blank', 'voocoo-preview');
  try {
    const result = await api('preview');
    if (!result.available)
      throw Error(
        '网站开发服务器未运行，请在项目目录另开终端执行 npm run dev，再点击预览。',
      );
    if (win) win.location = result.url;
    else message('请允许弹出窗口，预览地址：' + result.url);
  } catch (e) {
    win?.close();
    message(e.message);
  }
};
$('restore').onclick = async () => {
  if (busy) return;
  if (!confirm('恢复最近一次保存前的内容？当前内容也会先备份。')) return;
  try {
    accept(await api('restore', { revision }));
    message('恢复成功。');
  } catch (e) {
    message(e.message);
  }
};
window.addEventListener('beforeunload', (event) => {
  if (dirty() || busy) {
    event.preventDefault();
  }
});
await load();
