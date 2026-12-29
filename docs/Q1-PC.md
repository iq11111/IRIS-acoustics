# Независимая проверка Q1 на ПК

Используйте один ZIP IRIS-Q1-PC. Сверьте SHA-256 с отдельной квитанцией до запуска. Распакуйте в новую короткую папку и откройте в ней каталог IRIS-Q1. Рабочее дерево Git, браузеры, исходные данные пользователей и установленные пакеты не нужны. Снимок содержит исходники той же ревизии, комплект контроля и две копии манифестов npm только для изолированной установки проверяющих инструментов.

| Поле | Значение |
| --- | --- |
| Commit | `@revision@` |
| Tree | `@tree@` |
| Родитель | `@parent@` |
| Ядро и модули | `@sourceSHA256@` |
| Геометрия | `@geometrySHA256@` |

## Автономный контроль

Нужны Node.js 24 (образец 24.24.0) и Python 3.12. Пример команд для PowerShell приведён ниже. Если Python вызывается через python.exe, замените `py.exe -3.12` на `python.exe`. Используйте `-B`, не включайте `-O`, оставьте source без дополнительных файлов. Отчёт создаётся только под новым именем. При ненулевом коде прекратите прогон и сохраните причину.

```powershell
node.exe source/tools/q1/accept.cjs verify
if ($LASTEXITCODE -ne 0) { throw "Manifest" }
node.exe --test --test-concurrency=1 source/tests/q1-contract.cjs
if ($LASTEXITCODE -ne 0) { throw "Runtime" }
py.exe -3.12 -B source/tests/q1-selection.py
if ($LASTEXITCODE -ne 0) { throw "Selection" }
py.exe -3.12 -B source/tools/q0/select-tests.py selftest
if ($LASTEXITCODE -ne 0) { throw "Q0" }
py.exe -3.12 -B source/tools/q1/builds.py
if ($LASTEXITCODE -ne 0) { throw "Products" }
node.exe source/tools/q1/accept.cjs run control-full.json 8
if ($LASTEXITCODE -ne 0) { throw "Run" }
node.exe source/tools/q1/accept.cjs compare control-full.json
if ($LASTEXITCODE -ne 0) { throw "Compare" }
Get-FileHash -Algorithm SHA256 -LiteralPath .\control-full.json
```

Ожидаются 5 тестов контракта, 5 тестов выбора, успешный selftest и четыре точных SHA-256 сборок. Условие для расчёта — 51 pass, 1 ожидаемый blocked VERSION_MISMATCH, 0 ошибок, 844 частотные точки и `parity.exact=51`. В сыром отчёте поле failed включает ожидаемую блокировку. Производитель расчётов сохранён от 3Д. Последовательность выходов имеет SHA-256 `f5916bf3b12c927ec8f37ca647e0dec5efd46328031b5349dfa4f7ede15201c9`. Для разных запусков время и SHA файла отчёта отличаются. Сверьте локальный SHA файла с fileSHA256, выведенным compare.

Контрольный список взят из 3Д-3. Упорядоченные входы и 51 исторический ответ проверяются точно. При независимом восстановлении предыдущих целей сохраняется переносимый допуск для 702 комплексных сравнений, maxFraction ≤ 1. Пакет не преобразует проект v29 в нормализованный вход. Сеть для выполнения этих команд не требуется.

## Проверка статических типов

TypeScript нужен только здесь. Используйте проверенный lock-файл в checks. Первая команда обращается к реестру npm, если пакетов нет в локальном кеше. При заполненном кеше добавьте `--offline`. В source ничего не устанавливайте.

```powershell
npm.cmd ci --prefix checks --include=dev --ignore-scripts --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw "Dev dependencies" }
node.exe checks/node_modules/typescript/bin/tsc --version
if ($LASTEXITCODE -ne 0) { throw "Compiler" }
node.exe checks/node_modules/typescript/bin/tsc --project source/tools/q1/tsconfig.json --noEmit --pretty false
if ($LASTEXITCODE -ne 0) { throw "Types" }
node.exe source/tools/q1/accept.cjs verify
if ($LASTEXITCODE -ne 0) { throw "Final integrity" }
```

Версия компилятора 5.9.3. Код выхода 0 включает проверку 13 ожидаемых статических ошибок. Сохраните исходный control-full.json, SHA, краткий вывод команд и версии среды вне source. Контракт и точный способ отдельного повтора истории из закрытого Git bundle описаны в исходниках, файл docs/Q1.md. Селектор только формирует рекомендации. Для Q1 не требуется запуск всей браузерной матрицы или публикация.
