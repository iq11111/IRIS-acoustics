# IRIS Wavecraft · приёмка волнового канала 3Д-1

Нужен только Node.js 24. Эталонная среда использует v24.24.0. Сеть, дополнительные пакеты, браузер, Python, Git и права администратора не требуются. Сначала сверьте результат `Get-FileHash .\IRIS-3E-PC.zip -Algorithm SHA256` с контрольной суммой в отдельном отчёте. Манифест внутри архива проверяет целостность файлов, но сам по себе не доказывает подлинность отправителя.

Распакуйте PC в новый каталог с коротким путём. Выполняйте команды из **IRIS-3E**, где лежат `jobs`, `targets.json`, `source-manifest.json` и `source`. Не допускайте замены переводов строк в исходниках. Упаковщик подставляет значения в `README-PC.md` из шаблона в Git.

| Объект | Зафиксированное значение |
| --- | --- |
| Родитель 3Г-2 | `03c1c6ed3c6b5cbbaff3ec7f9c6355467d833023` |
| Ревизия | `@revision@` |
| Дерево | `@tree@` |
| SHA-256 src/core и src/modules по Q0 | `@sourceSHA256@` |
| Отдельный SHA-256 src/geometry | `@geometrySHA256@` |

## Целостность и быстрый прогон

~~~powershell
node --version
node source/tools/chambers/accept.cjs --wave verify
if ($LASTEXITCODE -ne 0) { throw "Source or inputs differ" }
node --test --test-concurrency=1 source/tests/wave.cjs source/tests/wave-transport.cjs
if ($LASTEXITCODE -ne 0) { throw "Targeted tests failed" }
~~~

Требуются `ok=true` для четырёх пакетов и 13 пройденных тестов. Проверяются исходники, последовательность заданий, целевые значения, диагностика и хеши.

## Четыре полных отчёта

Для формата `iris.compute.jobs/1` с входами `iris.waveguide.si/1` предназначен комплектный запускатор с ключом `--wave`. Он использует те же модели, что и автономный HTML. Подставлять проект v29 в SI нельзя. Для загрузки таких проектов используйте Full. В каждом пакете работает до восьми потоков. В отчёте сохраняется исходный порядок и полные кривые.

~~~powershell
$accept = 'source/tools/chambers/accept.cjs'
foreach ($batch in @('control','smoke','matrix','guards')) {
    $file = "$batch-full.json"
    $log = "$batch-acceptance.json"
    if ((Test-Path $file) -or (Test-Path $log)) { throw "Use a fresh directory for $batch" }
    $receipt = node $accept --wave run $batch $file 8
    if ($LASTEXITCODE -ne 0) { throw "Failed $batch" }
    $receipt | Set-Content -Encoding UTF8 $log
    $receipt
}
~~~

Сверка отчётов без повторного запуска рабочего решателя выполняется следующей командой. Эталонная полная система будет решена повторно.

~~~powershell
foreach ($batch in @('control','smoke','matrix','guards')) {
    node source/tools/chambers/accept.cjs --wave compare $batch "$batch-full.json"
    if ($LASTEXITCODE -ne 0) { throw "Mismatch in $batch" }
}
~~~

| Партия | Заданий | pass | blocked | Точек | Ожидаемый результат |
| --- | ---: | ---: | ---: | ---: | --- |
| control | 40 | 39 | 1 | 706 | Точные хеши 4 Q0, 9 из 3В, 14 из 3Г и 12 ПИ, один VERSION_MISMATCH |
| smoke | 8 | 8 | 0 | 70 | Постоянный и ступенчатый канал, эталон поля |
| matrix | 96 | 96 | 0 | 1 632 | Разные точки питания, источники, геометрия, нагрузки и потери |
| guards | 6 | 0 | 6 | 0 | Указанные причины и пути полей, без расчёта |
| Всего | 150 | 143 | 7 | 2 408 | Ноль ошибок исполнения |

Во всех четырёх сводках требуется `ok=true`. В отчёте Q0 счётчик `failed` включает ожидаемые блокировки. Успешная приёмка требует `errors=0` и точного совпадения каждого статуса. В случае расхождения сохраните файлы и версию Node, не меняйте цели. Время `elapsed_ms` включает запуск пула и расчёт. Запись файла и внешняя сверка учитываются отдельно. Для проверки верните четыре полных отчёта, сводки, вывод тестов, версию Node и название ОС.

Пакеты smoke и matrix сравниваются с независимой системой по всем частотам. Три характерные точки записаны и в `targets.json`. Величина `oracle.maxFraction` измеряет долю разрешённого численного отклонения. Значение не должно превышать 1. Допуски заданы в `source/tests/wave-acceptance.json`. Баланс мощности и расхода проверяется отдельно. Точность модели в реальном корпусе требует измерений.

## Примеры через CLI

~~~powershell
node source/tools/chambers/solve.cjs source/examples/wave-flow.json flow-result.json
if ($LASTEXITCODE -ne 0) { throw "Cannot solve flow example" }
node source/tools/chambers/solve.cjs source/examples/qw-drive.json drive-result.json
if ($LASTEXITCODE -ne 0) { throw "Cannot solve voltage example" }
~~~

Выходные файлы должны быть новыми. В `iris.waveguide.result/1` проверяйте статус каждой строки до чтения `response`. В задаче заданного расхода нет микрофонного поля. При возбуждении напряжением доступны электрические величины и вклады поршня и устья. Подробнее см. [описание модели и границ применимости](STAGE3E.md).
