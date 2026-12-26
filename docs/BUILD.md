# Сборка без сервера

Откройте терминал в корне этой ветки. Для Windows вместо `python3` подходит `py -3`. Нужен Python 3.10+ со стандартной библиотекой. Сборщик не устанавливает пакеты и не обращается в сеть. Не меняйте окончания строк в src.

## 1. Обычная Preview

```sh
python3 tools/build.py
python3 tools/build.py --check
```

Откройте `dist/IRIS-29.1.html` через файловый менеджер. По умолчанию процесс создаёт и проверяет только эту версию. При наличии старой копии OCR в dist она не обновляется без явного параметра. Не используйте содержимое dist целиком для публикации.

## 2. Preview с локальным OCR

При наличии разрешённой оригинальной версии 29.1 со сканером укажите путь к ней. В примере каталог baseline расположен **рядом** с репозиторием. Сборщик проверит SHA-256 до обработки и возьмёт только блок движка, лицензий и моделей из исходного HTML. Прочие данные оригинала в Preview не переносятся.

```sh
python3 tools/build.py --ocr-from ../baseline/IRIS-29.1-OCR.html
python3 tools/build.py --ocr-from ../baseline/IRIS-29.1-OCR.html --check
```

Дополнительно появится `dist/IRIS-29.1-OCR.html`. Оба HTML самостоятельны. Подключение OCR не меняет байты основной версии. Установка пакетов OCR или подключение CDN во время запуска не требуется.

## 3. Локальная сверка оригинала

Сохраните исходные `IRIS-29.1.html` и `IRIS-29.1-OCR.html` вне репозитория. Не передавайте эти файлы в публичный CI. На проверенной исходной ревизии выполните

```sh
python3 tools/build.py --baseline-dir ../baseline
python3 tools/build.py --baseline-dir ../baseline --check
```

Полученные копии находятся только в `private/verified/`. Совпадение хешей обязательно. После переноса с изменением генерируемого текста точное сравнение ожидаемо остановится. Для такой правки сравнивайте с отдельно сохранённым оригиналом по физическим и браузерным тестам, не подменяйте хеши.

## 4. Проверки

```sh
python3 tools/audit.py
python3 tests/builder.py
node tests/physics.cjs
python3 -m pip install playwright==1.55.0
python3 -m playwright install chromium
python3 tests/browser.py --standard-only
python3 tests/catalog.py
```

Для браузерных тестов используйте отдельное Python-окружение. Только установка инструментов может потребовать интернета. Если Chromium уже установлен, задайте переменную окружения `CHROMIUM_PATH` с путём к исполняемому файлу. На Linux для OCR полезен DejaVu Sans. При наличии обеих версий дополнительно выполните

```sh
node tests/physics.cjs dist/IRIS-29.1-OCR.html
python3 tests/browser.py
node tests/physics.cjs private/verified/IRIS-29.1.html
node tests/physics.cjs private/verified/IRIS-29.1-OCR.html
python3 tests/browser.py private/verified
```

Не выполняйте тесты из недоверенных веток с доступом к личным данным. Автономные HTML содержат исполняемый JavaScript. Для регрессии используйте только проверенные контрольные входы. `python3 tools/package.py` формирует ZIP исходников Preview из явного списка. Проверяйте его содержимое и diff до загрузки. Сборки, локальные ресурсы, метаданные Git и файлы пользователей в список не входят.

## 5. Необязательная проверка MCP

После проверки стандартной Preview установите Node.js 22+ и Edge либо укажите исполняемый файл Chromium через `IRIS_BROWSER_PATH`. Установка Playwright для Python не устанавливает клиентские зависимости Node.js.

```sh
npm ci --prefix tools/mcp --ignore-scripts
npm test --prefix tools/mcp
npm audit --prefix tools/mcp --omit=dev
```

Для отдельного прогона 175 методов выполните `npm run test:methods --prefix tools/mcp`. Эта проверка также входит в `npm test`. В отчёте Node.js каждый метод имеет своё имя. Дополнительно учитывается родительский тест `iris_module`. [Что проверяется](VALIDATION.md).

Отдельно запустить тест дополнительных инструментов можно командой `node --test tools/mcp/workshop.test.js`. Распознавание в MCP проверяется на синтетическом PNG. Для этого не нужна отдельная OCR-сборка приложения.

Первая и последняя команды обращаются к реестру npm. Тесты запускают stdio-клиент, локальный сервер, сборщик и браузер. Используйте отдельное доверенное окружение. В Windows для вывода тестов Python в PowerShell при ошибке кодировки задайте `$env:PYTHONIOENCODING='utf-8'`. В zip входят исходники и lock-файл, без node_modules и пользовательских расчётов. Проверки MCP выполняются отдельно от стандартного workflow. [Настройка клиента](MCP.md).
