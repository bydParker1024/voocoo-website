"""Local Windows UI for the existing full and incremental release scripts."""
import hashlib
import json
import os
import queue
import re
import shutil
import subprocess
import sys
sys.dont_write_bytecode = True
import tempfile
import threading
import traceback
import zipfile
from datetime import datetime
from pathlib import Path
import tkinter as tk
from tkinter import filedialog, messagebox, simpledialog, ttk
from tkinter.scrolledtext import ScrolledText
from customer_data import inspect as inspect_customer_data, format_status, empty_target, initialize as initialize_customer_data, migrate as migrate_customer_data
from release_state import state_dir as resource_state_dir, ensure_state_dir, check_state, initialize_legacy


PROJECT = Path(__file__).resolve().parent.parent
LOCAL_DATA = Path(os.environ.get('LOCALAPPDATA', str(Path.home() / 'AppData/Local'))) / 'VooCoo' / 'Weika'
RELEASE = LOCAL_DATA / 'Releases'
LEGACY = PROJECT.parent / '部署网站release'
def state_dir():
    root, _ = current_customer_root()
    if root is None:
        raise ValueError('尚未选择客户数据目录')
    return resource_state_dir(root)

def state_dir_optional():
    try:
        return state_dir()
    except ValueError:
        return None

def settings_file():
    return DATA_SETTINGS.with_name('release-gui-settings.json')
DOC = PROJECT / '增量Release操作说明.md'
VERSION = re.compile(r'^v?[0-9]+(?:\.[0-9]+)*(?:-[a-z0-9]+)?$', re.I)
APP_DISPLAY_VERSION = json.loads((PROJECT / 'scripts/manager-version.json').read_text(encoding='utf-8'))['display']
NODE_HOME = PROJECT / 'runtime/node'
DATA_SETTINGS = Path(os.environ.get('APPDATA', str(Path.home() / 'AppData/Roaming'))) / 'VooCoo' / 'Weika' / 'customer-data.json'


def validate_customer_root(text, write_check=False):
    value = Path(text.strip()).expanduser()
    if not value.is_absolute():
        raise ValueError(f'客户数据目录必须是绝对路径：{text}')
    try:
        root = inspect_customer_data(value, writable=write_check)
    except (OSError, ValueError) as error:
        raise ValueError(f'客户数据目录无效或不可访问：{value}（{error}）') from error
    return root


def current_customer_root():
    override = os.environ.get('WEIKA_DATA_ROOT', '').strip()
    if override:
        return validate_customer_root(override), '环境变量 WEIKA_DATA_ROOT'
    if not DATA_SETTINGS.is_file():
        return None, '尚未配置'
    try:
        saved = json.loads(DATA_SETTINGS.read_text(encoding='utf-8'))
        if not isinstance(saved, dict) or saved.get('version') != 1 or not isinstance(saved.get('dataRoot'), str):
            raise ValueError('配置格式无效')
        return validate_customer_root(saved['dataRoot']), '已保存配置'
    except (OSError, ValueError) as error:
        raise ValueError(f'客户数据目录配置无效：{DATA_SETTINGS}（{error}）；不会回退到程序目录') from error


def save_customer_root(root):
    selected = validate_customer_root(str(root), write_check=True)
    DATA_SETTINGS.parent.mkdir(parents=True, exist_ok=True)
    temporary = DATA_SETTINGS.with_suffix('.json.tmp')
    try:
        temporary.write_text(json.dumps({'version': 1, 'dataRoot': str(selected)}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        temporary.replace(DATA_SETTINGS)
    finally:
        temporary.unlink(missing_ok=True)
    return selected


def valid_version(value):
    return bool(VERSION.fullmatch(value)) and len(value) <= 60


def deployed():
    root, _ = current_customer_root()
    if root is None:
        return None
    return check_state(root)


def suggested(version):
    if not version:
        return '—'
    match = re.match(r'^(.*?)(\d+)$', version)
    return f'{match[1]}{int(match[2]) + 1}' if match else '—'


def node_env():
    env = os.environ.copy()
    env['PYTHONDONTWRITEBYTECODE'] = '1'
    bundled = NODE_HOME / 'node.exe'
    node = str(bundled) if bundled.is_file() else None
    if not node and not env.get('WEIKA_OFFLINE'):
        node = shutil.which('node', path=env.get('PATH', ''))
    if not node:
        raise RuntimeError(f'内置 Node.js 缺失：{bundled}')
    env['WEIKA_PYTHON'] = str(Path(sys.executable).with_name('python.exe'))
    return node, env


def version_conflict(version, roots=()):
    state = state_dir_optional()
    return any(p.exists() for p in (
        RELEASE / version, RELEASE / f'{version}-update', RELEASE / f'{version}-update.staging',
        LEGACY / version, LEGACY / f'incremental-{version}', *((state / f'{version}.json',) if state else ()),
    ) + tuple(item for root in roots for item in (root / version, root / f'{version}.zip', root / f'{version}-update', root / f'{version}-update.staging')))


def size_text(size):
    return f'{size / 1048576:.2f} MiB'


def operations():
    state = state_dir_optional()
    if state is None:
        return []
    file = state / 'gui-history.jsonl'
    if not file.is_file():
        return []
    return [json.loads(line) for line in file.read_text(encoding='utf-8').splitlines() if line.strip()]


def record_operation(version, kind, status, size=None, source=None, output=None):
    root, _ = current_customer_root()
    ensure_state_dir(root)
    entry = {'version': version, 'kind': kind, 'status': status, 'time': datetime.now().isoformat(timespec='minutes'), 'size': size, 'from': source, 'output': str(output) if output else None}
    with (state_dir() / 'gui-history.jsonl').open('a', encoding='utf-8') as file:
        file.write(json.dumps(entry, ensure_ascii=False) + '\n')


def default_settings():
    RELEASE.mkdir(parents=True, exist_ok=True)
    return {'full': str(RELEASE), 'delta': str(RELEASE), 'import': str(LEGACY), 'knownRoots': [str(RELEASE), str(LEGACY)]}


def load_settings():
    result = default_settings()
    try:
        file = settings_file()
    except ValueError:
        return result
    if file.is_file():
        saved = json.loads(file.read_text(encoding='utf-8'))
        if not isinstance(saved, dict):
            raise ValueError('路径配置文件格式无效')
        result.update(saved)
    if any(not isinstance(result.get(key), str) for key in ('full', 'delta', 'import')) or not isinstance(result.get('knownRoots'), list) or any(not isinstance(item, str) for item in result['knownRoots']):
        raise ValueError('路径配置文件格式无效')
    return result


def validate_directory(text, output=True):
    value = Path(text.strip()).expanduser()
    if not value.is_absolute() or not value.is_dir():
        raise ValueError(f'目录必须是已存在的绝对路径：{text}')
    resolved = value.resolve()
    project = PROJECT.resolve()
    state = state_dir_optional()
    state = state.resolve() if state else None
    if output and (resolved == project or resolved in project.parents or project in resolved.parents or (state and (resolved == state or state in resolved.parents))):
        raise ValueError(f'输出目录不能是网站源码、构建目录或发布状态目录：{resolved}')
    if output:
        try:
            with tempfile.NamedTemporaryFile(prefix='.weika-write-test-', dir=resolved, delete=True):
                pass
        except OSError as error:
            raise ValueError(f'输出目录不可写：{resolved}（{error}）') from error
    else:
        try:
            next(resolved.iterdir(), None)
        except OSError as error:
            raise ValueError(f'历史目录不可读取：{resolved}（{error}）') from error
    return resolved


def verify_update_manifest(folder):
    update = json.loads((folder / 'update.json').read_text(encoding='utf-8'))
    target = json.loads((folder / 'manifest.json').read_text(encoding='utf-8'))
    version = folder.name.removesuffix('-update')
    if update.get('format') != 1 or update.get('to') != version or target != update.get('targetManifest') or target.get('version') != version:
        raise ValueError('历史更新包的完整 Manifest 不一致')
    changed = update.get('files')
    if not isinstance(changed, dict):
        raise ValueError('历史更新包缺少文件校验信息')
    archive = folder / (folder.name + '.zip')
    with zipfile.ZipFile(archive) as package:
        expected = {'update.json'} | {'payload/' + rel for rel in changed}
        actual = {name for name in package.namelist() if not name.endswith('/')}
        if actual != expected or len(package.namelist()) != len(set(package.namelist())):
            raise ValueError('历史更新包 ZIP 文件清单不匹配')
        if json.loads(package.read('update.json')) != update:
            raise ValueError('历史更新包 ZIP 元数据不匹配')
        for rel, record in changed.items():
            checksum = hashlib.sha256()
            size = 0
            with package.open('payload/' + rel) as stream:
                while chunk := stream.read(1024 * 1024):
                    checksum.update(chunk)
                    size += len(chunk)
            if size != record['size'] or checksum.hexdigest() != record['sha256']:
                raise ValueError(f'历史更新包文件校验失败：{rel}')
    return update


class Manager:
    def __init__(self, root):
        self.root = root
        self.root.title(f'唯卡网站管理 {APP_DISPLAY_VERSION}')
        self.root.geometry('1000x720')
        self.root.minsize(760, 540)
        self.root.option_add('*Font', ('Microsoft YaHei UI', 10))
        self.events = queue.Queue()
        self.process = None
        self.busy = False
        self.rows = {}
        self.last_output = None
        self.active_operation = None
        self.settings = load_settings()
        self.status = tk.StringVar(value='当前状态：就绪')
        self.summary = tk.StringVar()
        self.local_busy = set()
        self.local_checking = False
        self.local_status = {key: tk.StringVar(value='未启动') for key in ('editor', 'web')}
        self.customer_root_text = tk.StringVar()
        self.resource_badge = tk.StringVar(value='待选择资源')
        self.deployed_badge = tk.StringVar(value='尚未设置')
        self.pending_badge = tk.StringVar(value='无待部署版本')
        self.recent_badge = tk.StringVar(value='暂无生成记录')
        self.deletion_badge = tk.StringVar(value='无待处理清单')
        self.service_badge = tk.StringVar(value='编辑器未启动 · 预览未启动')
        self._layout()
        self.refresh_customer_root()
        self.refresh()
        self.root.after(100, self._poll)
        self.root.after(200, self._refresh_local)
        self.root.protocol('WM_DELETE_WINDOW', self.close)

    def _layout(self):
        style = ttk.Style(self.root)
        style.theme_use('clam')
        style.configure('TFrame', background='#F5F6F8')
        style.configure('TLabel', background='#F5F6F8', foreground='#17202A')
        style.configure('TButton', padding=(12, 7), background='#FFFFFF', foreground='#27313D', borderwidth=1)
        style.map('TButton', background=[('active', '#FFF0E5')])
        style.configure('Accent.TButton', background='#F47B20', foreground='#FFFFFF', padding=(14, 9), borderwidth=0)
        style.map('Accent.TButton', background=[('active', '#D9650C')])
        style.configure('TNotebook', background='#F5F6F8', borderwidth=0)
        style.configure('TNotebook.Tab', padding=(16, 9))
        style.configure('Treeview', rowheight=29)
        outer = ttk.Frame(self.root, padding=20)
        outer.pack(fill='both', expand=True)
        header = ttk.Frame(outer)
        header.pack(fill='x')
        ttk.Label(header, text='唯卡网站管理', font=('Microsoft YaHei UI', 20, 'bold')).pack(side='left')
        ttk.Button(header, text='更换资源目录', command=self.select_customer_root).pack(side='right')
        ttk.Label(outer, textvariable=self.customer_root_text, foreground='#687381').pack(anchor='w', pady=(6, 14))

        overview = self._card(outer)
        overview.pack(fill='x', pady=(0, 16))
        self.overview_card = overview
        tk.Label(overview, text='工作概览', bg='white', fg='#17202A', font=('Microsoft YaHei UI', 12, 'bold')).pack(anchor='w', padx=17, pady=(13, 8))
        badges = tk.Frame(overview, bg='white')
        badges.pack(fill='x', padx=14, pady=(0, 12))
        for index, (label, variable) in enumerate((('资源', self.resource_badge), ('已部署', self.deployed_badge), ('待部署', self.pending_badge), ('最近生成', self.recent_badge), ('删除清单', self.deletion_badge), ('本地服务', self.service_badge))):
            chip = tk.Frame(badges, bg='#F4F6F8', padx=10, pady=7)
            chip.grid(row=index // 3, column=index % 3, sticky='ew', padx=3, pady=3)
            tk.Label(chip, text=label, bg='#F4F6F8', fg='#74808D', font=('Microsoft YaHei UI', 8)).pack(anchor='w')
            tk.Label(chip, textvariable=variable, bg='#F4F6F8', fg='#263443', font=('Microsoft YaHei UI', 9, 'bold')).pack(anchor='w')
        for column in range(3):
            badges.columnconfigure(column, weight=1)

        self.section_title = ttk.Label(outer, text='常用操作', font=('Microsoft YaHei UI', 12, 'bold'))
        self.section_title.pack(anchor='w', pady=(0, 8))
        primary = ttk.Frame(outer)
        primary.pack(fill='x')
        self.primary_actions = primary
        actions = (
            ('✎', '编辑网站', '修改文字、案例和素材', self.local_status['editor'], lambda: self._local_action('editor')),
            ('◉', '预览网站', '在浏览器中检查当前效果', self.local_status['web'], lambda: self._local_action('web')),
            ('↑', '生成更新包', '构建并保存待上传文件', self.recent_badge, self.generate),
        )
        for column, (icon, title, subtitle, state, action) in enumerate(actions):
            card = self._card(primary)
            card.grid(row=0, column=column, sticky='nsew', padx=(0 if column == 0 else 6, 0 if column == 2 else 6))
            primary.columnconfigure(column, weight=1)
            tk.Label(card, text=icon, bg='white', fg='#F47B20', font=('Segoe UI Symbol', 21, 'bold')).pack(anchor='w', padx=17, pady=(12, 0))
            button = ttk.Button(card, text=title + '  →', command=action, style='Accent.TButton' if column == 2 else 'TButton')
            button.pack(fill='x', padx=17, pady=(5, 6))
            if column == 2:
                self.generate_button = button
            tk.Label(card, text=subtitle, bg='white', fg='#687381', font=('Microsoft YaHei UI', 9)).pack(anchor='w', padx=17)
            tk.Label(card, textvariable=state, bg='white', fg='#9B5A23', font=('Microsoft YaHei UI', 9)).pack(anchor='w', padx=17, pady=(8, 13))

        self.pending_button = ttk.Button(outer, text='有待部署更新包 · 确认服务器已部署 →', command=self.confirm, style='Accent.TButton')
        self.pending_button.pack(fill='x', pady=(13, 0))
        tools = ttk.Frame(outer)
        tools.pack(fill='x', pady=(12, 6))
        self.tools_row = tools
        self.advanced_open = False
        self.advanced_toggle = ttk.Button(tools, text='高级操作  ▾', command=self.toggle_advanced)
        self.advanced_toggle.pack(side='left')
        self.open_result_button = ttk.Button(tools, text='打开最近生成的文件夹', command=self.open_last_output, state='disabled')
        self.open_result_button.pack(side='right')
        ttk.Label(outer, textvariable=self.status, foreground='#687381').pack(anchor='w', pady=(0, 5))

        self.advanced = ttk.Frame(outer)
        tabs = ttk.Notebook(self.advanced)
        tabs.pack(fill='both', expand=True)
        release, services, data, history = (ttk.Frame(tabs, padding=12) for _ in range(4))
        for tab, title in ((release, '发布与部署'), (services, '本地运行'), (data, '数据目录'), (history, '历史与日志')):
            tabs.add(tab, text=title)
        self.full_button = self._advanced_row(release, '完整部署包', '首次部署或恢复时使用', '生成完整包', self.full)
        self.delta_button = self._advanced_row(release, '覆盖式增量包', '基于已确认版本生成', '生成增量包', self.incremental)
        self.init_button = self._advanced_row(release, '部署基准', '核对服务器版本后设置', '设置 / 重置', self.baseline)
        self.confirm_button = self._advanced_row(release, '部署确认', '服务器完成上传与检查后使用', '确认已部署', self.confirm)
        self._advanced_row(release, '发布资料', '查看选中版本、删除清单与部署说明', '版本详情', self.details)
        links = ttk.Frame(release); links.pack(fill='x', pady=6)
        for title, action in (('待删除文件', self.show_deletions), ('宝塔说明', lambda: self.open_path(DOC)), ('更新包目录', lambda: self.open_path(Path(self.settings['delta']))), ('完整包目录', lambda: self.open_path(Path(self.settings['full']))), ('路径设置', self.path_settings)):
            ttk.Button(links, text=title, command=action).pack(side='left', padx=3)
        self.editor_button = self._advanced_row(services, '内容编辑器', '修改当前客户资源', '启动编辑器', lambda: self._local_action('editor'))
        self.stop_editor_button = self._advanced_row(services, '停止编辑器', '安全结束本项目服务', '停止', lambda: self._local_action('stop_editor'))
        self.web_button = self._advanced_row(services, '网站预览', '检查当前网站效果', '启动预览', lambda: self._local_action('web'))
        self.stop_web_button = self._advanced_row(services, '停止预览', '安全结束本项目服务', '停止', lambda: self._local_action('stop_web'))
        self._advanced_row(data, '资源目录', '更换当前客户内容', '选择目录', self.select_customer_root)
        self._advanced_row(data, '查看资源', '在文件管理器中打开', '打开目录', self.open_customer_root)
        self._advanced_row(data, '复制资源', '复制到新的空目录', '复制目录', self.copy_customer_root)
        ttk.Label(history, text='历史发布记录', font=('Microsoft YaHei UI', 11, 'bold')).pack(anchor='w', pady=(0, 7))
        table_frame = ttk.Frame(history); table_frame.pack(fill='both', expand=True)
        columns = ('version', 'kind', 'from', 'time', 'size', 'status')
        self.table = ttk.Treeview(table_frame, columns=columns, show='headings', height=5)
        for key, title, width in zip(columns, ('版本号', '类型', '来源版本', '生成时间', '包大小', '状态'), (120, 75, 110, 150, 90, 190)):
            self.table.heading(key, text=title)
            self.table.column(key, width=width, minwidth=70, stretch=True)
        scroll = ttk.Scrollbar(table_frame, orient='vertical', command=self.table.yview)
        self.table.configure(yscrollcommand=scroll.set)
        self.table.pack(side='left', fill='both', expand=True)
        scroll.pack(side='right', fill='y')
        row = ttk.Frame(history); row.pack(fill='x', pady=6)
        for title, action in (('打开选中版本', self.open_selected), ('查看版本详情', self.details), ('查看待删除文件', self.show_deletions)):
            ttk.Button(row, text=title, command=action).pack(side='left', padx=3)
        ttk.Label(history, text='运行日志', font=('Microsoft YaHei UI', 10, 'bold')).pack(anchor='w', pady=(4, 3))
        self.log = ScrolledText(history, height=5, wrap='word', font=('Consolas', 9))
        self.log.pack(fill='both', expand=True)
        self.log.insert('end', '构建和服务日志会显示在这里。\n')

    def _card(self, parent):
        return tk.Frame(parent, bg='white', highlightbackground='#E2E6EA', highlightthickness=1, bd=0)

    def _advanced_row(self, parent, title, detail, action, command):
        row = ttk.Frame(parent)
        row.pack(fill='x', pady=4)
        text = ttk.Frame(row)
        text.pack(side='left', fill='x', expand=True)
        ttk.Label(text, text=title, font=('Microsoft YaHei UI', 10, 'bold')).pack(anchor='w')
        ttk.Label(text, text=detail, foreground='#687381').pack(anchor='w')
        button = ttk.Button(row, text=action, command=command)
        button.pack(side='right')
        return button

    def toggle_advanced(self):
        self.advanced_open = not self.advanced_open
        if self.advanced_open:
            self.overview_card.pack_forget()
            self.section_title.pack_forget()
            self.primary_actions.pack_forget()
            self.advanced_toggle.configure(text='返回概览  ▴')
            self.advanced.pack(fill='both', expand=True)
        else:
            self.advanced.pack_forget()
            self.overview_card.pack(fill='x', pady=(0, 16), before=self.tools_row)
            self.section_title.pack(anchor='w', pady=(0, 8), before=self.tools_row)
            self.primary_actions.pack(fill='x', before=self.tools_row)
            self.advanced_toggle.configure(text='高级操作  ▾')

    def open_last_output(self):
        if self.last_output:
            self.open_path(self.last_output)

    def generate(self):
        if self.busy:
            return
        try:
            selected, _ = current_customer_root()
            if selected is None:
                raise ValueError('请先选择客户资源目录。')
            state = check_state(selected)
            if (resource_state_dir(selected) / 'pending.json').is_file():
                raise ValueError('已有待部署更新包。请先在宝塔完成部署，并点击“确认服务器已部署”。')
            kind = 'delta' if state else 'full'
            folder = filedialog.askdirectory(parent=self.root, title='选择更新包保存目录', initialdir=self.settings[kind])
            if not folder:
                return
            self.settings[kind] = str(validate_directory(folder))
            if state:
                self.incremental()
            else:
                messagebox.showinfo('首次发布', '当前没有已确认的服务器基准，将生成完整部署包。生成后仍需您在宝塔部署。', parent=self.root)
                self.full()
        except Exception as error:
            messagebox.showerror('无法生成更新包', str(error), parent=self.root)

    def _log(self, line):
        self.log.insert('end', line.rstrip() + '\n')
        self.log.see('end')

    def roots(self):
        return list(dict.fromkeys(Path(p) for p in [self.settings['full'], self.settings['delta'], self.settings['import'], *self.settings['knownRoots'], str(RELEASE), str(LEGACY)]))

    def refresh(self):
        state = None
        active_state_dir = state_dir_optional()
        try:
            state = deployed()
            version = state['version'] if state else None
            info = f'服务器已确认版本：{version or "尚未设置"}'
            pending_file = active_state_dir / 'pending.json' if active_state_dir else None
            has_pending = bool(pending_file and pending_file.is_file())
            self.deployed_badge.set(version or '尚未设置')
            if has_pending:
                pending_version = json.loads(pending_file.read_text(encoding='utf-8')).get('version', '未知')
                info += f'\n更新包 {pending_version} 已生成，尚未确认服务器部署。'
                self.pending_badge.set(str(pending_version) + ' · 待确认')
                self.pending_button.pack(fill='x', pady=4, before=self.tools_row)
                deletion = next((root / f'{pending_version}-update' / 'server-delete-list.txt' for root in self.roots() if (root / f'{pending_version}-update' / 'server-delete-list.txt').is_file()), None)
                self.deletion_badge.set('需手动处理' if deletion and deletion.read_text(encoding='utf-8').strip() else '无待处理清单')
            else:
                self.pending_button.pack_forget()
                self.pending_badge.set('无待部署版本')
                self.deletion_badge.set('无待处理清单')
            self.summary.set(info)
            self.delta_button.configure(state='normal' if version and not self.busy else 'disabled')
            self.generate_button.configure(state='disabled' if self.busy else 'normal')
            self.init_button.configure(state='disabled' if self.busy else 'normal')
        except Exception as error:
            version = None
            self.deployed_badge.set('需要检查')
            self.pending_badge.set('状态不可用')
            self.summary.set(f'当前部署版本：基准损坏或不一致（{error}）\n增量更新：暂不可用。请检查 release-state，勿直接重建或覆盖。')
            self.delta_button.configure(state='disabled')
            self.generate_button.configure(state='disabled')
            self.init_button.configure(state='disabled' if self.busy else 'normal')
        self.confirm_button.configure(state='disabled' if self.busy else 'normal')
        self.full_button.configure(state='disabled' if self.busy else 'normal')
        for item in self.table.get_children():
            self.table.delete(item)
        self.rows.clear()
        try:
            journal = operations()
        except Exception as error:
            journal = []
            self._log(f'发布记录读取失败：{error}')
        recent = {entry['version']: entry for entry in journal if entry.get('status') == '已生成'}
        self.recent_badge.set(next(reversed(recent), '暂无生成记录'))
        folders = []
        missing_roots = []
        for parent in self.roots():
            if parent.is_dir():
                folders.extend(p for p in parent.iterdir() if p.is_dir() and p.name != 'release-state' and not p.name.endswith('.staging'))
            else:
                missing_roots.append(str(parent))
        if missing_roots:
            self.summary.set(self.summary.get() + '\n历史目录无法访问，请在路径设置中重新关联：' + ', '.join(missing_roots[:2]))
        for p in sorted(folders, key=lambda x: x.stat().st_mtime, reverse=True):
            update_file = p / 'update.json'
            delta = p.name.endswith('-update') and update_file.is_file()
            try:
                metadata = json.loads(update_file.read_text(encoding='utf-8')) if delta else {}
            except Exception:
                metadata = {}
            ver = metadata.get('to', p.name[:-7] if delta else p.name)
            if not valid_version(ver):
                continue
            zip_file = p / f'{ver}-update.zip'
            report = p / 'release-report.txt'
            kind = '增量' if delta else '完整'
            historical = bool(active_state_dir and (active_state_dir / f'{ver}.json').is_file())
            incompatible = delta and version and (metadata.get('from') != version or metadata.get('baseManifestSha256') != state['manifestSha256']) and not historical
            row_status = '已确认部署' if ver == version else '旧格式，禁止确认' if delta and metadata.get('format') != 2 else '基准不匹配，禁止确认' if incompatible else '历史版本' if historical else '已生成，未部署确认' if (delta and zip_file.is_file()) or ver in recent else '状态未知'
            if delta and not zip_file.is_file():
                row_status = '生成失败'
            size = size_text(zip_file.stat().st_size) if zip_file.is_file() else size_text(recent[ver]['size']) if ver in recent and recent[ver].get('size') is not None else '—'
            date = datetime.fromtimestamp(p.stat().st_mtime).strftime('%Y-%m-%d %H:%M')
            item = self.table.insert('', 'end', values=(ver, kind, metadata.get('from', '—'), date, size, row_status))
            self.rows[item] = (p, metadata)
        present = {self.table.set(item, 'version') for item in self.table.get_children()}
        for entry in reversed(journal):
            if entry.get('status') == '生成失败' and entry.get('version') not in present:
                item = self.table.insert('', 'end', values=(entry['version'], entry['kind'], entry.get('from') or '—', entry['time'].replace('T', ' '), '—', '生成失败'))
                self.rows[item] = (Path(entry['output']) if entry.get('output') else RELEASE / entry['version'], {})
                present.add(entry['version'])

    def _require_version(self, title, initial=''):
        value = simpledialog.askstring(title, '请输入版本号（例如 v1.21）：', initialvalue=initial, parent=self.root)
        if value is None:
            return None
        value = value.strip()
        if not valid_version(value):
            messagebox.showerror('版本号无效', '只允许 v1.21 等数字点分版本，可带简短后缀。现有 Release 未受影响。', parent=self.root)
            return None
        if version_conflict(value, self.roots()):
            messagebox.showerror('版本已存在', f'{value} 已有输出或版本记录，已拒绝覆盖。请选择新版本。', parent=self.root)
            return None
        return value

    def _run_command(self, args, env):
        self.events.put(('log', '执行：' + ' '.join(map(str, args))))
        flags = (subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.CREATE_NO_WINDOW) if os.name == 'nt' else 0
        self.process = subprocess.Popen(args, cwd=PROJECT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf-8', errors='replace', bufsize=1, creationflags=flags)
        last_line = ''
        reason = ''
        for line in self.process.stdout:
            self.events.put(('log', line))
            if line.strip():
                last_line = line.strip()
                if not reason and re.search(r'Error:|错误：|Could not resolve|Cannot find module|failed to load config', line, re.I):
                    reason = line.strip()
        code = self.process.wait()
        self.process = None
        if code:
            raise RuntimeError(f'命令退出码 {code}：{reason or last_line or "请查看上方日志"}')

    def _remember(self, *args, **kwargs):
        try:
            record_operation(*args, **kwargs)
        except Exception as error:
            self.events.put(('log', f'操作已完成，但历史日志写入失败：{error}'))

    def _run_job(self, label, job, operation=None):
        if self.busy:
            return
        self.busy = True
        self.active_operation = operation
        self.full_button.configure(state='disabled')
        self.delta_button.configure(state='disabled')
        self.init_button.configure(state='disabled')
        self.confirm_button.configure(state='disabled')
        self.status.set('当前状态：' + label)
        def worker():
            try:
                result = job()
                self.events.put(('done', result))
            except Exception as error:
                self.events.put(('error', str(error)))
        threading.Thread(target=worker, daemon=True).start()

    def _build(self, version, incremental):
        node, env = node_env()
        selected_root, _ = current_customer_root()
        if selected_root is None:
            raise ValueError('尚未选择客户数据目录')
        env['WEIKA_DATA_ROOT'] = str(selected_root)
        selected_state = resource_state_dir(selected_root)
        if incremental:
            baseline = check_state(selected_root)
            if not baseline or self.server_proof != (baseline['version'], baseline['manifestSha256']):
                raise ValueError('当前资源目录的发布基准尚未完成核对')
        output_root = validate_directory(self.settings['delta' if incremental else 'full'])
        target = output_root / (f'{version}-update' if incremental else version)
        if version_conflict(version, self.roots()):
            raise FileExistsError(f'版本 {version} 已存在，拒绝覆盖。')
        self.events.put(('log', '正在生成生产构建...'))
        self._run_command([node, 'scripts/run-workspace-build.mjs'], env)
        if not incremental:
            self.events.put(('log', '正在生成完整部署包...'))
            self._run_command([node, 'scripts/package-deployment-release.mjs', str(target), str(output_root)], env)
            size = sum(f.stat().st_size for f in target.rglob('*') if f.is_file())
            zip_path = output_root / f'{version}.zip'
            try:
                with zipfile.ZipFile(zip_path, 'x', compression=zipfile.ZIP_DEFLATED, compresslevel=6, allowZip64=True) as archive:
                    for file in target.rglob('*'):
                        if file.is_file():
                            archive.write(file, file.relative_to(target).as_posix())
                with zipfile.ZipFile(zip_path) as archive:
                    if archive.testzip() or 'index.html' not in archive.namelist():
                        raise RuntimeError('完整 ZIP 校验失败')
            except Exception:
                zip_path.unlink(missing_ok=True)
                raise
            self._remember(version, '完整', '已生成', size, output=target)
            return f'完整部署包已生成：{zip_path}\n文件总量：{size_text(size)}。上传 ZIP 并在网站根目录解压后，再人工确认部署。', target
        identity = str(PROJECT.resolve()) + '\0' + str(selected_root.resolve())
        key = hashlib.sha256(identity.lower().encode('utf-8')).hexdigest()[:20]
        temp = LOCAL_DATA / 'build-workspaces' / key / 'temporary-release' / f'incremental-{version}'
        if temp.exists():
            raise FileExistsError(f'临时构建目录已存在：{temp}')
        self.events.put(('log', '正在打包最终静态产物...'))
        self._run_command([node, 'scripts/package-deployment-release.mjs', str(temp)], env)
        self.events.put(('log', '正在计算 SHA-256 差异...'))
        self._run_command([node, 'scripts/incremental-release.mjs', 'package', version, str(temp), str(output_root), '--confirmed', *self.server_proof], env)
        stage = Path(str(target) + '.staging')
        zip_path = target / f'{version}-update.zip'
        self.events.put(('log', '正在压缩更新文件...'))
        try:
            with zipfile.ZipFile(zip_path, 'x', compression=zipfile.ZIP_DEFLATED, compresslevel=6, allowZip64=True) as archive:
                for file in stage.rglob('*'):
                    if file.is_file():
                        archive.write(file, file.relative_to(stage).as_posix())
            with zipfile.ZipFile(zip_path) as archive:
                if archive.testzip():
                    raise RuntimeError('ZIP 完整性校验失败，版本未确认部署。')
            self.events.put(('log', '正在校验 ZIP、完整构建及可用的历史完整基准...'))
            verify_env = {**env, 'PYTHONIOENCODING': 'utf-8'}
            self._run_command([sys.executable, 'scripts/verify-overlay-release.py', str(zip_path), str(selected_state),
                               *(str(root) for root in self.roots()), '--source', str(temp)], verify_env)
            self._run_command([node, 'scripts/incremental-release.mjs', 'finalize', version, str(output_root)], env)
        except Exception:
            shutil.rmtree(target, ignore_errors=True)
            shutil.rmtree(stage, ignore_errors=True)
            raise
        shutil.rmtree(stage)
        shutil.rmtree(temp)
        metadata = json.loads((target / 'update.json').read_text(encoding='utf-8'))
        counts = f"新增 {len(metadata['added'])}，修改 {len(metadata['changed'])}，删除 {len(metadata['deleted'])}"
        self._remember(version, '增量', '已生成', zip_path.stat().st_size, metadata['from'], target)
        warning = '\n此次更新涉及删除文件。直接解压只能更新网页，无法删除服务器上的旧文件，请根据清单手动清理。未清理前不算完整同步。' if metadata['deleted'] else '\n本地模拟验证：与最新构建完整一致。'
        return f'覆盖式更新包已验证：{zip_path}\n{counts}；ZIP 大小：{size_text(zip_path.stat().st_size)}\n可在宝塔网站根目录直接解压覆盖。{warning}\n当前部署基准保持不变。', target

    def full(self):
        version = self._require_version('生成完整部署包')
        if version:
            self._run_job('正在生成完整部署包', lambda: self._build(version, False), (version, '完整'))

    def incremental(self):
        try:
            state = deployed()
            if not state:
                raise ValueError('尚未初始化可信部署基准。')
        except Exception as error:
            messagebox.showerror('无法生成增量包', f'{error}\n现有 Release 未受影响。请先检查或初始化基准。', parent=self.root)
            return
        if not messagebox.askokcancel('人工核对服务器基准', f"请确认您已在宝塔核对当前服务器版本 {state['version']} 和发布文件清单，且与本地记录一致。\n\n软件不会自动检查线上服务器，也不能证明线上文件完整。", parent=self.root):
            return
        self.server_proof = (state['version'], state['manifestSha256'])
        version = self._require_version(f"从 {state['version']} 生成增量包", suggested(state['version']))
        if version:
            self._run_job('正在生成增量更新包', lambda: self._build(version, True), (version, '增量'))

    def path_settings(self):
        if self.busy:
            return
        window = tk.Toplevel(self.root)
        window.title('路径设置')
        window.geometry('790x250')
        window.transient(self.root)
        window.grab_set()
        frame = ttk.Frame(window, padding=14)
        frame.pack(fill='both', expand=True)
        labels = {'full': '完整部署包输出目录', 'delta': '增量更新包输出目录', 'import': '历史 Release / 基准导入目录'}
        values = {key: tk.StringVar(value=self.settings[key]) for key in labels}
        for row, (key, label) in enumerate(labels.items()):
            ttk.Label(frame, text=label).grid(row=row, column=0, sticky='w', pady=7)
            ttk.Entry(frame, textvariable=values[key]).grid(row=row, column=1, sticky='ew', padx=8)
            ttk.Button(frame, text='浏览', command=lambda k=key: values[k].set(filedialog.askdirectory(parent=window, initialdir=values[k].get()) or values[k].get())).grid(row=row, column=2)
        frame.columnconfigure(1, weight=1)
        ttk.Label(frame, text=f'部署状态保存在当前资源目录：{state_dir_optional() or "尚未选择"}；改输出路径不会移动发布状态。', wraplength=700).grid(row=3, column=0, columnspan=3, sticky='w', pady=8)
        def save():
            try:
                selected = {key: str(validate_directory(values[key].get(), output=key != 'import')) for key in labels}
                known = list(dict.fromkeys([*self.settings['knownRoots'], self.settings['full'], self.settings['delta'], self.settings['import'], *selected.values()]))
                missing = [p for p in known if not Path(p).is_dir()]
                if missing and messagebox.askyesno('历史目录重关联', '以下历史目录已无法访问：\n' + '\n'.join(missing[:4]) + '\n\n已选择新目录后，是否移除这些失效的路径索引？不会删除任何文件。', parent=window):
                    known = [p for p in known if p not in missing]
                updated = {**selected, 'knownRoots': known}
                settings_file().parent.mkdir(parents=True, exist_ok=True)
                temporary = settings_file().with_suffix('.json.tmp')
                temporary.write_text(json.dumps(updated, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
                temporary.replace(settings_file())
                self.settings = updated
                self.refresh()
                window.destroy()
            except Exception as error:
                messagebox.showerror('路径设置失败', str(error), parent=window)
        ttk.Button(frame, text='保存路径设置', command=save).grid(row=4, column=1, sticky='e', pady=10)

    def baseline(self):
        try:
            current = deployed()
        except Exception as error:
            messagebox.showerror('状态损坏', f'{error}\n请先核对状态备份，不能在损坏状态上直接重置。', parent=self.root)
            return
        window = tk.Toplevel(self.root)
        window.title('设置/重置部署基准')
        window.geometry('730x300')
        window.transient(self.root)
        window.grab_set()
        frame = ttk.Frame(window, padding=14)
        frame.pack(fill='both', expand=True)
        old = current['version'] if current else '未初始化'
        ttk.Label(frame, text=f'当前已确认部署版本：{old}').pack(anchor='w', pady=5)
        mode = tk.StringVar(value='full')
        selected = tk.StringVar()
        ttk.Radiobutton(frame, text='从历史完整 Release 目录计算并校验 Manifest', variable=mode, value='full').pack(anchor='w', pady=4)
        row = ttk.Frame(frame)
        row.pack(fill='x')
        ttk.Entry(row, textvariable=selected).pack(side='left', fill='x', expand=True)
        ttk.Button(row, text='浏览', command=lambda: selected.set(filedialog.askdirectory(parent=window, initialdir=self.settings['import']) or selected.get())).pack(side='left', padx=6)
        candidates = []
        for root in self.roots():
            if root.is_dir():
                candidates.extend(p for p in root.glob('*-update') if (p / 'update.json').is_file() and (p / 'manifest.json').is_file() and (p / (p.name + '.zip')).is_file())
        ttk.Radiobutton(frame, text='从现有工具生成的历史完整 Manifest 选择', variable=mode, value='manifest').pack(anchor='w', pady=(12, 4))
        choice = ttk.Combobox(frame, values=[str(p) for p in candidates], state='readonly')
        choice.pack(fill='x')
        if candidates:
            choice.current(0)
        ttk.Label(frame, text='重置仅改变本地发布基准，不会回滚服务器。若线上有手工修改、部分更新或版本混用，请先核实文件状态。', wraplength=690).pack(anchor='w', pady=12)
        def apply():
            source = Path(selected.get() if mode.get() == 'full' else choice.get())
            version = source.name if mode.get() == 'full' else source.name.removesuffix('-update')
            if not valid_version(version) or not source.is_dir() or (mode.get() == 'full' and not (source / 'index.html').is_file()):
                messagebox.showerror('来源无效', '请选择实际完整 Release 目录，或列表中的可信完整 Manifest。', parent=window)
                return
            warning = f'旧基准：{old}\n新基准：{version}\n来源：{source}\n\n请确认服务器当前文件与新版本完整 Manifest 一致。此操作不会修改服务器。'
            if not messagebox.askokcancel('确认部署基准', warning + '\n\n软件不会自动检查线上服务器。', parent=window):
                return
            window.destroy()
            def job():
                node, env = node_env()
                selected_root, _ = current_customer_root()
                env['WEIKA_DATA_ROOT'] = str(selected_root)
                if mode.get() == 'manifest':
                    self.events.put(('log', '正在校验历史更新包 ZIP 与完整 Manifest...'))
                    verify_update_manifest(source)
                self._run_command([node, 'scripts/incremental-release.mjs', 'reset', version, '--confirmed', mode.get(), str(source)], env)
                self._remember(version, '基准', '已确认部署', source=old)
                new_state = check_state(selected_root)
                incompatible = 0
                for root in self.roots():
                    if root.is_dir():
                        for folder in root.glob('*-update'):
                            info = folder / 'update.json'
                            if info.is_file() and (folder / (folder.name + '.zip')).is_file():
                                try:
                                    data = json.loads(info.read_text(encoding='utf-8'))
                                except Exception:
                                    data = {}
                                if data.get('from') != version or data.get('baseManifestSha256') != new_state['manifestSha256']:
                                    incompatible += 1
                warning = f'\n警告：{incompatible} 个已有更新包与新基准不兼容，界面将禁止确认。' if incompatible else ''
                return f'本地部署基准已切换：{old} → {version}。旧状态已备份。请核对服务器状态文件。{warning}', resource_state_dir(selected_root)
            self._run_job('正在设置部署基准', job)
        ttk.Button(frame, text='检查并设置基准', command=apply).pack(anchor='e')

    def confirm(self):
        try:
            state = deployed()
            if not state:
                raise ValueError('尚未建立基准')
            pending_file = state_dir() / 'pending.json'
            pending_record = json.loads(pending_file.read_text(encoding='utf-8')) if pending_file.is_file() else None
            candidates = {}
            for root in self.roots():
                if not root.is_dir():
                    continue
                for folder in root.glob('*-update'):
                    file = folder / 'update.json'
                    if file.is_file() and (folder / (folder.name + '.zip')).is_file():
                        data = json.loads(file.read_text(encoding='utf-8'))
                        if data.get('format') == 2 and data.get('from') == state['version'] and data.get('baseManifestSha256') == state['manifestSha256'] and data.get('to') == folder.name[:-7] and pending_record and pending_record.get('version') == data['to'] and pending_record.get('baseManifestSha256') == state['manifestSha256'] and pending_record.get('updateSha256') == hashlib.sha256(file.read_bytes()).hexdigest():
                            candidates[data['to']] = folder
            if not candidates:
                raise ValueError('没有与当前基准匹配的待确认增量包')
        except Exception as error:
            messagebox.showerror('无法确认部署', f'{error}。请先检查版本记录和更新包。', parent=self.root)
            return
        selected = self.table.selection()
        selected_folder = self.rows[selected[0]][0] if selected else None
        version = next((name for name, folder in candidates.items() if folder == selected_folder), None)
        if version is None:
            version = max(candidates, key=lambda name: (candidates[name].stat().st_mtime, name))
        deleted = candidates[version] / 'server-delete-list.txt'
        pending = deleted.read_text(encoding='utf-8').splitlines()
        prompt = f'待确认版本：{version}\n待删除文件：{len(pending)}\n请确认线上网站正常、删除清单已经处理。\n只有线上更新完成且验证正常后才能确认。软件不会自动检查服务器。'
        if not messagebox.askokcancel('确认版本已部署', prompt, parent=self.root):
            return
        deletion_proof = '--deletions-cleared' if pending else None
        def job():
            node, env = node_env()
            selected_root, _ = current_customer_root()
            env['WEIKA_DATA_ROOT'] = str(selected_root)
            if check_state(selected_root) != state:
                raise ValueError('发布基准已变化，拒绝确认')
            self._run_command([sys.executable, 'scripts/verify-overlay-release.py', str(candidates[version] / f'{version}-update.zip'), str(resource_state_dir(selected_root)), *(str(root) for root in self.roots()), '--package-only'], {**env, 'PYTHONIOENCODING': 'utf-8'})
            self._run_command([node, 'scripts/incremental-release.mjs', 'confirm', version, '--confirmed', str(candidates[version].parent), *([deletion_proof] if deletion_proof else [])], env)
            self._remember(version, '增量', '已确认部署', source=state['version'])
            return f'已确认部署版本：{version}。后续增量将以该版本完整 Manifest 为基准。', candidates[version]
        self._run_job('正在确认部署版本', job)

    def _selected(self):
        selected = self.table.selection()
        if not selected:
            messagebox.showinfo('请选择版本', '请先在历史列表中选中一行。', parent=self.root)
            return None
        return self.rows[selected[0]]

    def open_selected(self):
        row = self._selected()
        if row:
            self.open_path(row[0])

    def details(self):
        row = self._selected()
        if not row:
            return
        folder, data = row
        text = f'目录：{folder}\n'
        if data:
            text += f"来源：{data.get('from')}\n目标：{data.get('to')}\n新增：{len(data.get('added', []))}\n修改：{len(data.get('changed', []))}\n删除：{len(data.get('deleted', []))}\n目标完整 Manifest 文件数：{len(data.get('targetManifest', {}).get('files', {}))}"
        else:
            text += '历史完整包；部署状态仅以 release-state 为准。'
        messagebox.showinfo('版本详情', text, parent=self.root)

    def show_deletions(self):
        row = self._selected()
        if row:
            file = row[0] / 'server-delete-list.txt'
            if file.is_file():
                self.open_path(file)
            else:
                messagebox.showinfo('待删除文件', '选中版本没有新格式删除清单。', parent=self.root)

    def open_path(self, path):
        try:
            if not path.exists():
                raise FileNotFoundError(path)
            os.startfile(path)
        except Exception as error:
            messagebox.showerror('无法打开', str(error), parent=self.root)

    def refresh_customer_root(self, status=None):
        try:
            folder, source = current_customer_root()
            label = ('…' + str(folder)[-78:]) if folder and len(str(folder)) > 79 else str(folder) if folder else '尚未选择客户资源目录'
            self.resource_badge.set('有效' if folder else '待选择')
            if folder:
                compatibility = format_status(folder)
                self.resource_badge.set('有效' if compatibility['writable'] else '需要检查')
                if not compatibility['writable']:
                    label += f"；已禁止修改：{compatibility['reason']}"
                content = (folder / 'content/site-data.ts').read_text(encoding='utf-8')
                match = re.search(r'export const cases\s*:[^=]*=\s*', content)
                cases, _ = json.JSONDecoder().raw_decode(content[match.end():])
                visible = sum(bool(item.get('visible') and item.get('images')) for item in cases)
                label += f'；案例 {len(cases)} 个，网站展示 {visible} 个'
                if visible == 0:
                    label += '；请核对资源目录或案例显示设置'
        except ValueError as error:
            label = str(error)
            self.resource_badge.set('需要检查')
        if status:
            for key, name in (('editor', '编辑器'), ('web', '网页')):
                if status.get(key) == 'running':
                    label += f"；{name}正在使用：{status.get(key + 'DataRoot') or '旧版进程无法确认，请重启'}"
        self.customer_root_text.set(label)

    def open_customer_root(self):
        try:
            folder, _ = current_customer_root()
            if not folder:
                raise ValueError('尚未选择客户数据目录')
            self.open_path(folder)
        except ValueError as error:
            messagebox.showerror('无法打开数据目录', str(error), parent=self.root)

    def select_customer_root(self):
        if self.busy or self.local_busy:
            messagebox.showerror('暂不能切换', '请等待当前操作结束。', parent=self.root)
            return
        if os.environ.get('WEIKA_DATA_ROOT', '').strip():
            messagebox.showerror('环境变量优先', '当前管理器设置了 WEIKA_DATA_ROOT。请先移除该环境变量并重新打开管理器，再选择持久数据目录。', parent=self.root)
            return
        try:
            status = json.loads(self._powershell(PROJECT / 'scripts' / 'local-dev-status.ps1'))
            if status.get('editor') != 'stopped' or status.get('web') != 'stopped':
                raise ValueError('请先关闭内容编辑器并在管理器中停止网页，再切换数据目录。正在运行的服务不会自动改用新目录。')
            try:
                current, _ = current_customer_root()
            except ValueError:
                current = None
            selected = filedialog.askdirectory(parent=self.root, initialdir=str(current or PROJECT.parent), title='选择已有客户数据目录')
            if not selected:
                return
            folder = Path(selected)
            if not any(folder.iterdir()):
                empty_target(folder)
                if not messagebox.askyesno('初始化客户数据目录', f'所选文件夹为空：\n{folder}\n\n将写入经过整理的唯卡初始内容和必要资源，不复制当前客户数据。确认初始化？', parent=self.root):
                    return
                operation = 'initialize'
            else:
                folder = validate_customer_root(selected, write_check=True)
                if not messagebox.askyesno('切换客户数据目录', f'将读取已有目录：\n{folder}\n\n不会复制、清空或覆盖目录中的客户数据。确认保存此选择？', parent=self.root):
                    return
                operation = 'existing'
            status = json.loads(self._powershell(PROJECT / 'scripts' / 'local-dev-status.ps1'))
            if status.get('editor') != 'stopped' or status.get('web') != 'stopped':
                raise ValueError('选择期间本地服务已启动。请先停止编辑器和网页，再重新选择。')
            if operation == 'initialize':
                folder = initialize_customer_data(folder)
            if operation == 'existing' and format_status(folder)['state'] == 'legacy':
                answer = messagebox.askokcancel('手动备份确认', '此操作将为资源目录建立管理信息。请先关闭相关编辑程序，并自行完整复制资源文件夹作为备份。\n\n点击确定表示您已自行备份；软件不会验证备份。', parent=self.root)
                initialize_legacy(folder, answer)
            check_state(folder)
            save_customer_root(folder)
            self.settings = load_settings()
            self.refresh_customer_root()
            self.refresh()
            self._log(f'客户数据目录已选择：{folder}。请启动编辑器和网页。')
        except Exception as error:
            messagebox.showerror('选择数据目录失败', str(error), parent=self.root)

    def copy_customer_root(self):
        if self.busy or self.local_busy:
            messagebox.showerror('暂不能迁移', '请等待当前操作结束。', parent=self.root)
            return
        if os.environ.get('WEIKA_DATA_ROOT', '').strip():
            messagebox.showerror('环境变量优先', '请先移除 WEIKA_DATA_ROOT 并重新打开管理器。', parent=self.root)
            return
        try:
            status = json.loads(self._powershell(PROJECT / 'scripts' / 'local-dev-status.ps1'))
            if status.get('editor') != 'stopped' or status.get('web') != 'stopped':
                raise ValueError('请先停止内容编辑器和网页，再复制客户数据。')
            source, _ = current_customer_root()
            if source is None:
                raise ValueError('尚未选择当前客户数据目录')
            selected = filedialog.askdirectory(parent=self.root, initialdir=str(source.parent), title='选择空的迁移目标目录')
            if not selected:
                return
            target = empty_target(selected)
            if not messagebox.askyesno('复制客户数据', f'将完整复制当前数据：\n{source}\n\n到空目录：\n{target}\n\n确认复制？原目录不会删除，只有校验成功后才切换。', parent=self.root):
                return
            status = json.loads(self._powershell(PROJECT / 'scripts' / 'local-dev-status.ps1'))
            if status.get('editor') != 'stopped' or status.get('web') != 'stopped':
                raise ValueError('确认期间服务已启动，请停止后重试。')
            target = migrate_customer_data(source, target)
            save_customer_root(target)
            self.settings = load_settings()
            self.refresh_customer_root()
            self.refresh()
            self._log(f'客户数据已完整复制并切换：{target}；原目录保留：{source}')
        except Exception as error:
            messagebox.showerror('复制客户数据失败', str(error), parent=self.root)

    def _local_script(self, name):
        scripts = {'editor': 'start-editor.ps1', 'stop_editor': 'stop-editor.ps1', 'web': 'start-dev.ps1', 'stop_web': 'stop-dev.ps1'}
        return PROJECT / 'scripts' / scripts[name]

    def _powershell(self, script):
        if not script.is_file():
            raise FileNotFoundError(f'启动脚本不存在：{script}')
        flags = subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0
        command = "[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); & '" + str(script).replace("'", "''") + "'"
        # A preview child may retain inherited Windows pipe handles; a file avoids
        # waiting for pipe EOF after the PowerShell launcher has already exited.
        with tempfile.TemporaryFile(mode='w+t', encoding='utf-8', errors='replace') as capture:
            result = subprocess.run(['powershell.exe', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', command],
                                    cwd=PROJECT, stdout=capture, stderr=subprocess.STDOUT,
                                    creationflags=flags, timeout=900 if script.name == 'start-dev.ps1' else 90)
            capture.seek(0)
            output = capture.read().strip()
        if result.returncode:
            log = Path(os.environ.get('LOCALAPPDATA', tempfile.gettempdir())) / 'VooCoo' / 'Weika' / 'logs' / 'local-service-last-error.log'
            log.parent.mkdir(parents=True, exist_ok=True)
            log.write_text(output, encoding='utf-8')
            lines = output.splitlines()
            first = next((line.strip() for line in lines if re.search(
                r'Error:|错误：|Could not resolve|Cannot find module|failed to load config', line, re.I)), '')
            reason = '\n'.join(lines[-12:])[-1200:] or '脚本启动失败'
            if first and first not in reason:
                reason = first[:350] + '\n' + reason
            raise RuntimeError(f'{reason}\n完整日志：{log}（退出码 {result.returncode}）')
        return output

    def _refresh_local(self, schedule=True):
        if not self.local_checking:
            self.local_checking = True
            def check():
                try:
                    raw = self._powershell(PROJECT / 'scripts' / 'local-dev-status.ps1')
                    self.events.put(('local_status', json.loads(raw)))
                except Exception as error:
                    self.events.put(('local_check_error', str(error)))
            threading.Thread(target=check, daemon=True).start()
        if schedule:
            self.root.after(5000, self._refresh_local)

    def _local_action(self, name):
        key = name.removeprefix('stop_')
        if key in self.local_busy:
            return
        restart_editor = False
        if name == 'editor':
            try:
                status = json.loads(self._powershell(self._local_script('editor').with_name('local-dev-status.ps1')))
                selected, _ = current_customer_root()
                running = status.get('editorDataRoot')
                if status.get('editor') == 'running' and selected and (
                    not running or os.path.normcase(os.path.normpath(running)) != os.path.normcase(os.path.normpath(str(selected)))
                ):
                    if not messagebox.askyesno('编辑器数据目录冲突',
                        f'正在运行的编辑器使用：{running or "未知目录"}\n当前选定目录：{selected}\n\n'
                        '请先保存编辑器中尚未提交的修改。确认停止当前项目的编辑器并按选定目录重新启动？', parent=self.root):
                        return
                    restart_editor = True
            except Exception as error:
                messagebox.showerror('无法检查编辑器状态', str(error), parent=self.root)
                return
        self.local_busy.add(key)
        self.local_status[key].set('停止中' if name.startswith('stop_') else '启动中')
        buttons = {'editor': self.editor_button, 'stop_editor': self.stop_editor_button, 'web': self.web_button, 'stop_web': self.stop_web_button}
        buttons[name].configure(state='disabled')
        def run():
            try:
                if restart_editor:
                    self._powershell(self._local_script('stop_editor'))
                output = self._powershell(self._local_script(name))
                self.events.put(('local_done', (name, output)))
            except Exception as error:
                self.events.put(('local_error', (name, str(error))))
        threading.Thread(target=run, daemon=True).start()

    def _poll(self):
        try:
            while True:
                kind, value = self.events.get_nowait()
                if kind == 'log':
                    self._log(value)
                elif kind == 'done':
                    self.busy = False
                    self.active_operation = None
                    message, self.last_output = value
                    self.open_result_button.configure(state='normal' if self.last_output else 'disabled')
                    self._log(message)
                    self.status.set('当前状态：完成')
                    self.refresh()
                    messagebox.showinfo('操作完成', message, parent=self.root)
                elif kind == 'error':
                    self.busy = False
                    if self.active_operation:
                        try:
                            record_operation(*self.active_operation, '生成失败')
                        except Exception as log_error:
                            self._log(f'失败记录写入失败：{log_error}')
                        self.active_operation = None
                    self._log('错误：' + value)
                    self.status.set('当前状态：失败')
                    self.refresh()
                    messagebox.showerror('操作失败', f'{value}\n请检查日志、输出目录和部署版本记录后处理。', parent=self.root)
                elif kind == 'local_status':
                    self.local_checking = False
                    self.refresh_customer_root(value)
                    labels = {'stopped': '未启动', 'starting': '启动中', 'running': '运行中', 'occupied': '启动失败（端口被其他程序占用）'}
                    self.service_badge.set(('编辑器运行中' if value.get('editor') == 'running' else '编辑器未启动') + ' · ' + ('预览运行中' if value.get('web') == 'running' else '预览未启动'))
                    for key in ('editor', 'web'):
                        if key not in self.local_busy:
                            label = labels.get(value.get(key), '启动失败（状态未知）')
                            self.local_status[key].set(label)
                elif kind == 'local_check_error':
                    self.local_checking = False
                    self._log('服务状态检查失败：' + value)
                elif kind in ('local_done', 'local_error'):
                    name, detail = value
                    key = name.removeprefix('stop_')
                    self.local_busy.discard(key)
                    button = {'editor': self.editor_button, 'stop_editor': self.stop_editor_button, 'web': self.web_button, 'stop_web': self.stop_web_button}[name]
                    button.configure(state='normal')
                    self.local_status[key].set('启动失败' if kind == 'local_error' else '未启动' if name.startswith('stop_') else '运行中')
                    self._log(('错误：' if kind == 'local_error' else '') + detail)
                    if kind == 'local_error':
                        messagebox.showerror('本地服务操作失败', detail, parent=self.root)
                    self._refresh_local(False)
        except queue.Empty:
            pass
        self.root.after(100, self._poll)

    def close(self):
        if self.busy and not messagebox.askyesno('构建仍在运行', '关闭将终止正在运行的构建。已生成的临时文件可能需要人工检查。确定关闭？', parent=self.root):
            return
        process = self.process
        if process and process.poll() is None:
            if os.name == 'nt':
                subprocess.run(['taskkill', '/PID', str(process.pid), '/T', '/F'], capture_output=True)
            else:
                process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
        self.root.destroy()


def main():
    startup = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    try:
        root = tk.Tk()
        Manager(root)
        root.update()
        if startup:
            startup.write_text(json.dumps({'status': 'ready'}), encoding='utf-8')
        root.mainloop()
    except Exception as error:
        error_log = LOCAL_DATA / 'logs' / 'release-manager-error.log'
        error_log.parent.mkdir(parents=True, exist_ok=True)
        error_log.write_text(traceback.format_exc(), encoding='utf-8')
        if startup:
            startup.write_text(json.dumps({'status': 'error', 'message': str(error)}, ensure_ascii=False), encoding='utf-8')
        raise


if __name__ == '__main__':
    main()
