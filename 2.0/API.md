# WebSAOS API 2.0 — API операционной системы для приложений

Приложения WebSAOS 2.0 — это обычные HTML-страницы (HTML + CSS + JS в одном файле).
Они запускаются в **песочнице** (`<iframe sandbox>` без `allow-same-origin`) и не имеют
прямого доступа к ОС: ни `parent.VFS`, ни `parent.document` для них недоступны.
Единственный канал связи с системой — объект **`saos`**, который ОС автоматически
добавляет в код приложения при запуске.

> Все методы асинхронные и возвращают `Promise`. При ошибке (нет разрешения,
> файл не найден, неизвестный метод) промис отклоняется с `Error`.

---

## Быстрый старт

```html
<!doctype html>
<html>
<head><meta charset="utf-8"><style>body{font-family:system-ui;padding:20px}</style></head>
<body>
  <h1>Моё приложение</h1>
  <button onclick="hello()">Поздороваться</button>
  <pre id="out"></pre>

  <script>
    async function hello() {
      const info = await saos.system.info();          // { version, user, uptime, ... }
      await saos.notify('Привет, ' + info.user + '!', 'success');

      // личное хранилище приложения (переживает перезагрузку)
      const visits = ((await saos.storage.get('visits')) || 0) + 1;
      await saos.storage.set('visits', visits);

      document.getElementById('out').textContent = JSON.stringify({ ...info, visits }, null, 2);
    }
  </script>
</body>
</html>
```

Сохраните файл как `.html` и установите: **Менеджер приложений → «Установить из файла»**
(или перетащите файл в Файловый менеджер → ПКМ → «Установить как приложение»).
`.js`-файлы тоже поддерживаются — они оборачиваются в минимальную HTML-страницу.

---

## Пространства имён

| Пространство | Назначение | Разрешение |
|---|---|---|
| `saos.notify` | уведомления ОС (тосты + центр уведомлений) | `notify` |
| `saos.window` | управление собственным окном | `window` |
| `saos.dialog` | системные диалоги alert / confirm / prompt | `dialog` |
| `saos.system` | сведения о системе | `system` |
| `saos.storage` | личное хранилище приложения (ключ → значение) | `storage` |
| `saos.game` | таблицы рекордов | `game` |
| `saos.theme` | темы и CSS-переменные ОС | `theme` |
| `saos.fs` | файлы пользователя (виртуальная ФС) | `fs` |
| `saos.apps` | список и запуск приложений | `apps` |

---

## Справочник методов

### `saos.notify`
```js
await saos.notify('Текст уведомления', 'info' | 'success' | 'error')  // → true
```

### `saos.window`
```js
await saos.window.setTitle('Новое имя')        // → true
await saos.window.setSize(640, 480)            // → true (число = px, можно '80%')
await saos.window.close()                      // → true, окно закрывается
const id = await saos.window.getId()           // → 'run-app_xxx'
```

### `saos.dialog`
```js
await saos.dialog.alert('Сообщение', 'Заголовок')              // → true
const ok = await saos.dialog.confirm('Удалить файл?', 'Подтверждение')  // → boolean
const name = await saos.dialog.prompt('Как вас зовут?', '', 'Ввод')     // → string | null
```

### `saos.system`
```js
const info = await saos.system.info();
// { version: '2.0', user: 'Admin', uptime: 123, preset: 'winxp', online: true }
```

### `saos.storage`
Данные изолированы по пользователю и по приложению, хранятся в IndexedDB.
```js
await saos.storage.set('ключ', { any: 'json-значение' })   // → true
const v = await saos.storage.get('ключ')                   // → значение | undefined
await saos.storage.remove('ключ')                          // → true
const keys = await saos.storage.keys()                     // → ['ключ', ...]
```

### `saos.game`
```js
const rank = await saos.game.submitScore('snake', 120)   // → 1..10 или null (не попал в топ)
const top  = await saos.game.leaderboard('snake')        // → [{ score: 120, date: 'ISO' }, ...]
```
Если `gameId` не передан, используется id приложения.

### `saos.theme`
```js
const cur = await saos.theme.get()        // { preset, light, vars: {'--accent': '#2b8cff', ...} }
const list = await saos.theme.list()      // [{ id: 'winxp', name: 'Windows XP' }, ...]
await saos.theme.apply('winxp')           // применить пресет
await saos.theme.setVar('--accent', '#ff0000')  // изменить CSS-переменную
```

### `saos.fs`
Пути — абсолютные, каталоги заканчиваются на `/`. Родительские каталоги при записи создаются автоматически.
```js
const items = await saos.fs.list('/')     // → [{ name, path, type: 'dir'|'file', size, modified }]
const text  = await saos.fs.read('/Документы/заметка.txt')   // → string (ошибка, если нет файла)
const p     = await saos.fs.write('/Документы/заметка.txt', 'текст')  // → путь
const d     = await saos.fs.mkdir('/Новая папка')             // → '/Новая папка/'
const n     = await saos.fs.remove('/Новая папка')            // → число удалённых записей
const ex    = await saos.fs.exists('/Документы')              // → boolean
const np    = await saos.fs.move('/a.txt', '/Документы/')     // → новый путь
```

### `saos.apps`
```js
const apps = await saos.apps.list()       // → [{ id, name, icon, type }]
await saos.apps.launch('app_xxx')         // → true
```

### Прочее
```js
saos.version          // '2.0'
saos.call('system.info', [])   // прямой вызов любого метода по полному имени
```

---

## События

```js
saos.on('close', () => { /* окно приложения закрывается — сохраните данные */ });
saos.on('theme', data => { /* data: { preset, vars } — пользователь сменил тему/переменные */ });
```

---

## Разрешения

Каждое приложение имеет список **выданных** и **отклонённых** разрешений.
* По умолчанию (при установке из файла) выдаются: `notify, window, dialog, system, storage, game`.
* При первом обращении к группе без разрешения (`fs`, `apps`, `theme` и любые другие)
  ОС показывает диалог: *«Приложение X запрашивает доступ — Файлы: читать и изменять файлы пользователя»*.
  Ответ пользователя запоминается для этого приложения.
* Посмотреть/изменить разрешения можно в **Редакторе приложения** (чекбоксы «Разрешения API»).
* Если разрешение отклонено, метод отклоняется с ошибкой `Приложению запрещён доступ: …`.

---

## Режим совместимости с 1.13 («доверный»)

Приложения, перенесённые из версии 1.13, помечены как **доверенные** (`sandbox: false`):
их iframe получает `allow-same-origin`, и они по-прежнему могут обращаться к `parent.VFS`
напрямую (в редакторе — снимок «Изолировать (песочница)», в заголовке окна — значок ⚠️).
Новые приложения по умолчанию изолированы (🔒). Перевести старое приложение на API можно,
сняв флажок в редакторе и заменив обращения к `parent.*` на `saos.*`.

---

## Протокол (если нужен доступ не из JS)

Если вы встраиваете что-то своё и не можете использовать `saos`, мост устроен так:

```js
// из iframe → ОС
parent.postMessage({ __saos: 'call', id: 1, method: 'fs.read', args: ['/файл.txt'] }, '*');
// из ОС → iframe
{ __saos: 'result', id: 1, ok: true,  result: '...' }
{ __saos: 'result', id: 1, ok: false, error: 'Файл не найден' }
{ __saos: 'event', event: 'theme', data: { preset: null, vars: {} } }
```

ОС принимает сообщения только от своих окон приложений и отвечает в то же окно.
