# IRIS Wavecraft 3Д-3 · Независимый повтор на ПК

Распакуйте частный архив в чистый короткий каталог. Сначала проверьте SHA-256 всего ZIP по отдельному сообщению. Используйте Node.js v24.24.0, входы уже в СИ. Для этих команд достаточно файлов архива. Браузер, сервер, npm и подключение к сети не требуются. Не помещайте отчёты внутрь source.

| Объект | Значение |
|---|---|
| Ревизия | `@revision@` |
| Прямой родитель | `0266759f5e4d872190d9efcc2ac34c1007ce4996` |
| Дерево | `@tree@` |
| Ядро и модули | `@sourceSHA256@` |
| Геометрия | `@geometrySHA256@` |

Из корня IRIS-3E3 выполните в PowerShell следующий блок. Результаты останутся в новом каталоге с уникальным именем. При ошибке последовательность останавливается, старые измерения остаются на месте.

~~~powershell
$ErrorActionPreference = 'Stop'
$entry = 'source/tools/chambers/accept.cjs'
$out = 'accept-' + [Guid]::NewGuid().ToString('N')
New-Item -ItemType Directory -Path $out | Out-Null
function Invoke-IrisGuideCheck {
    param([string]$Label,[string[]]$Parameters)
    $text = & node $entry --rogozhin @Parameters
    if ($LASTEXITCODE -ne 0) { throw "IRIS $Label failed" }
    $data = ($text -join [Environment]::NewLine) | ConvertFrom-Json
    if ($data.ok -ne $true) { throw "IRIS $Label not accepted" }
    $text | Set-Content -LiteralPath (Join-Path $out "$Label.json") -Encoding UTF8
    Write-Host ($text -join [Environment]::NewLine)
    return $data
}
$verify = Invoke-IrisGuideCheck -Label verify -Parameters @('verify')
if ($verify.revision -ne '@revision@' -or $verify.tree -ne '@tree@') { throw 'Revision mismatch' }
$tests = Invoke-IrisGuideCheck -Label test -Parameters @('test')
if ($tests.passed -ne 37) { throw 'Test count' }
foreach ($batch in @('control','smoke','matrix','guards','preset','rejected')) {
    $file = Join-Path $out "$batch-full.json"
    $run = Invoke-IrisGuideCheck -Label "$batch-run" -Parameters @('run',$batch,$file,'8')
    $check = Invoke-IrisGuideCheck -Label "$batch-compare" -Parameters @('compare',$batch,$file)
    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash
    if ($hash -ne $run.fileSHA256 -or $hash -ne $check.fileSHA256) { throw "Changed report $batch" }
    if ($run.orderedOutputSHA256 -ne $check.orderedOutputSHA256) { throw "Output order $batch" }
}
Write-Host "Reports in $out"
~~~

Для одиночного прогона после verify и test используйте новое имя отчёта в каждой попытке.

~~~sh
node source/tools/chambers/accept.cjs --rogozhin verify
node source/tools/chambers/accept.cjs --rogozhin test
node source/tools/chambers/accept.cjs --rogozhin run preset preset-full.json 8
node source/tools/chambers/accept.cjs --rogozhin compare preset preset-full.json
~~~

| Партия | Заданий | pass | blocked | Частот | Назначение |
|---|---:|---:|---:|---:|---|
| control | 52 | 51 | 1 | 844 | Обязательные точные выходы прошлых этапов и VERSION_MISMATCH |
| smoke | 8 | 8 | 0 | 48 | Предельные случаи 3Д-2 |
| matrix | 64 | 64 | 0 | 1088 | Конус, экспонента, затухание и активные головки |
| guards | 8 | 0 | 8 | 0 | Запрещённые сочетания 3Д-2 |
| preset | 24 | 24 | 0 | 281 | Четыре геометрии, 8 идеальных вводов и 16 активных проектов |
| rejected | 4 | 0 | 4 | 0 | Лишняя головка, неизвестная модель, неверное условие устья и неподдерживаемое сечение |
| **Итого** | **160** | **147** | **13** | **2261** | **Ожидается 0 ошибок** |

Все сводки должны иметь ok=true, все полные отчёты errors=0. Партия rejected использует четыре потока, остальные до восьми. В формате Q0 счётчик failed включает ожидаемые blocked. Блокировка должна иметь согласованные id, код, поле и причину, без расчётной кривой. Неверная геометрия с возвратом на предыдущий отрезок проверяется отдельно как ошибка.

В пакетах iris.compute.jobs/1 содержатся готовые SI-входы и старые модульные контрольные примеры. Проект v29 открывается в Full. Не подавайте его в этот обработчик. При запуске вновь проверяются все файлы, шесть списков заданий, замороженный набор 3Д-2, численное воспроизведение его 702 образцов, отдельные хеши ядра и геометрии. Четыре прежних списка входов закреплены без изменений. Контрольный orderedOutputSHA256 должен быть `f5916bf3b12c927ec8f37ca647e0dec5efd46328031b5349dfa4f7ede15201c9`.

Для новых ответов внутренний reportSHA256 относится к содержимому до добавления этого поля. fileSHA256 относится ко всем записанным байтам. Сравнивайте при повторном чтении именно тот файл, который выдал run. Продолжительность и сведения о системе входят в его состав, поэтому между отдельными запусками меняется SHA полного файла. Численные отклонения при повторной генерации сравниваются только у согласованных измеримых полей в пределах прежнего допуска переноса. Независимая комплексная система проверяет каждую точку дополнительно. maxFraction показывает долю допуска, израсходованную самым большим отклонением. Для зачёта нужно значение не больше единицы. Физическая точность определяется отдельно по измерениям.

[Модель, ограничения и запуск через интерфейс](STAGE3E3.md)
