# IRIS Wavecraft · приёмка пассивного излучателя 3Г-2

Для ПК достаточно Node.js 24. Эталонная среда использует v24.24.0. Программа работает локально, без установки npm-пакетов, Python, Git, прав администратора, браузера или доступа к сети. Сверьте SHA-256 всего **IRIS-3D2-PC.zip** с суммой в переданном отдельно отчёте. На Windows для этого подходит `Get-FileHash .\IRIS-3D2-PC.zip -Algorithm SHA256`. Внутренний манифест сам по себе не удостоверяет происхождение архива.

Распакуйте один архив в пустой каталог с коротким путём. Выполняйте команды из **IRIS-3D2** рядом с `jobs`, `targets.json`, `source-manifest.json` и `source`. Не меняйте файлы и переводы строк внутри `source`. Метки в шаблоне инструкции Git подставляются при упаковке в `README-PC.md`.

| Проверяемый объект | Зафиксированное значение |
| --- | --- |
| Родитель 3Г | `1fcd67ed561552de9519e54fc4bbba382b2843e9` |
| Ревизия | `@revision@` |
| Дерево | `@tree@` |
| SHA-256 src/core и src/modules по Q0 | `@sourceSHA256@` |
| Отдельный SHA-256 src/geometry | `@geometrySHA256@` |

### 1. Целостность и быстрый прогон

~~~powershell
node --version
$accept = 'source/tools/chambers/accept.cjs'
node $accept --pr verify
if ($LASTEXITCODE -ne 0) { throw "Source or inputs differ" }
node --test --test-concurrency=1 source/tests/passive.cjs source/tests/passive-transport.cjs
if ($LASTEXITCODE -ne 0) { throw "Targeted tests failed" }
~~~

Ключ `--pr` выбирает профиль 3Г-2. Проверяются все файлы, последовательность заданий, сверочные значения и обе контрольные суммы. Ожидаются `ok=true`, три пакета и 11 пройденных тестов. Внутри теста ошибочных входов намеренно возникает одна диагностируемая ошибка рабочего потока. В трёх итоговых отчётах таких ошибок быть не должно.

### 2. Приёмка с полными кривыми

Файлы заданий следуют `iris.compute.jobs/1`. Для этой версии `iris.chambers.si/1` используйте включённый запускатор с профилем ПИ. Старый Compute может не поддерживать эту топологию. Входные сети используют СИ. Файлы проекта v29 загружаются в HTML отдельно. Вычисления выполняются в пуле до восьми рабочих потоков в фиксированном порядке результатов. Кривые сохраняются автоматически.

~~~powershell
$accept = 'source/tools/chambers/accept.cjs'
foreach ($batch in @('control','smoke','matrix')) {
    $file = "$batch-full.json"
    $log = "$batch-acceptance.json"
    if ((Test-Path $file) -or (Test-Path $log)) { throw "Use a fresh directory for $batch" }
    $receipt = node $accept --pr run $batch $file 8
    if ($LASTEXITCODE -ne 0) { throw "Failed $batch" }
    $receipt | Set-Content -Encoding UTF8 $log
    $receipt
}
~~~

Чтобы проверить уже готовые отчёты без пересчёта производственным ядром, выполните следующий блок. Независимая система уравнений будет рассчитана ещё раз.

~~~powershell
foreach ($batch in @('control','smoke','matrix')) {
    node source/tools/chambers/accept.cjs --pr compare $batch "$batch-full.json"
    if ($LASTEXITCODE -ne 0) { throw "Mismatch in $batch" }
}
~~~

| Партия | Заданий | pass | blocked | Точек | Ожидаемый контроль |
| --- | ---: | ---: | ---: | ---: | --- |
| control | 28 | 27 | 1 | 466 | 4 Q0, 9 из 3В, 14 из 3Г с точными хешами и одна заявленная несовместимая версия |
| smoke | 8 | 8 | 0 | 160 | Пример 30 л, шесть стенок, нулевое возбуждение |
| matrix | 72 | 72 | 0 | 1 440 | Шесть стенок × три груза × четыре режима |
| Всего | 108 | 107 | 1 | 2 066 | Ноль ошибок исполнения |

Требуется `ok=true` во всех трёх сводках. Поле Q0 `failed` включает преднамеренную блокировку `PROJECT_BLOCKED` по причине `box.vented VERSION_MISMATCH`. Для control единственно верны `failed=1`, `blocked=1`, `errors=0`. При расхождении точного хеша сохраните полный отчёт и версию Node. Не меняйте эталоны. В новых тестах `oracle.maxFraction` измеряет долю допуска. Допускается значение ≤ 1. Остатки мощности и расхода ограничены отдельно. Время `elapsed_ms` включает запуск пула и расчёт, исключает запись и внешнее сравнение. Передайте для проверки три полных отчёта и три сводки с указанием ОС и `node --version`.

### 3. Один проект через CLI

~~~powershell
node source/tools/chambers/solve.cjs source/examples/pr-single.json pr-result.json
if ($LASTEXITCODE -ne 0) { throw "Cannot solve SI network" }
~~~

Выходной файл должен быть новым. Проверьте `model=chambers.pr/1`, `volume.net_m3≈0.03`, `alignment.fb_Hz≈47.724502644180816`, четыре поля `rows[i].heads`, `rows[i].passive`, `rows[i].radiation`, `rows[i].energy`. Количество воздуховодов равно нулю. Допущения, границы расчёта и отличия от многомембранного варианта редактора описаны в [STAGE3D2.md](STAGE3D2.md). Это проверка кода и малосигнальной математики. Физические измерения на реальном корпусе остаются отдельным этапом.
