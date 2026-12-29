# IRIS Wavecraft 29.2 Preview №12

[Выбрать редакцию / Choose an edition](https://iq11111.github.io/IRIS-acoustics/) · [Исходники / Source](https://github.com/iq11111/IRIS-acoustics/tree/preview/29.2-12) · [Issues](https://github.com/iq11111/IRIS-acoustics/issues) · AGPL-3.0-only

## Русский

**Перед переходом сохраните копию проекта.** В Full, Автозвуке и Домашней акустике теперь можно переключаться между оформлениями и возвращаться к своим размерам, головкам, порту и сигналу. Точка у кнопки означает сохранённый вариант. «Сравнить» запоминает снимок A. Окно A/B позволяет добавить ещё два снимка с названиями, в том числе из других JSON. Настройки активного варианта можно менять независимо. Пределы шкалы и полосу частот можно закрепить отдельно для графика. Стрелки показывают выход за границу. В одном проекте общие название, курсор, шкалы и список снимков.

У каждого снимка свои условия и опора АЧХ. Перед сравнением проверьте напряжение RMS, фильтры, угол и расстояние в окне A/B. Обычный CSV выгружает активный вариант. JSON включает сохранённые входы других вариантов. При открытии снимки пересчитываются. Старые версии могут потерять дополнительные данные при повторном сохранении. Не отправляйте чужие измерения или личные данные в составе JSON.

Со времени №11 исправлена индикация напряжения на клеммах в «Среде». Для SPL указаны условия расчёта. Достоверный пересчёт показания прибора в салоне по одной цифре SPL невозможен. Уточнено отображение прогиба панелей на поддерживаемых корпусах. Это расчётная оценка. Отсутствующая модель помечается отдельно.

**Границы Preview.** Compact рассчитан на одну головку, прямоугольный ЗЯ или базовый ФИ с одной прямой круглой трубой. В трёх конструкторах базовая модель общей камеры поддерживает 1–10 одинаковых головок. Дополнительные модели экспериментальны. Для допустимой геометрии доступны прямые и Г-образные щели, БП4 и параллельный БП6, одиночный пассивный излучатель, ЧВ и фронтальный рупор. Пресет Рогожина использует одно положение корпуса и одну точку ввода в канал. Проверяйте активный метод в конкретном проекте. Вне подтверждённых конфигураций остаются прежние модели или ограничения. Последовательный БП6 и изобарик с отдельной камерой между головками доступны в новом расчётном ядре через СИ и CLI. Старый экран изобарика не выполняет эту новую модель.

Расчёт малосигнальный. Нагрев группы головок, панели, салон и помещение имеют отдельные допущения. Натурная проверка не завершена. В ранее импортированных проектах сверьте Vas с паспортом. 0,0582 м³ соответствует 58,2 л. При сообщении об ошибке приложите номер сборки и редакцию, браузер, минимальный обезличенный JSON, шаги, ожидаемый и фактический результат с единицами.

## English

**Keep a copy of your project before upgrading.** Full, Car Audio and Home Acoustics remember each enclosure setup. A dot marks a saved alignment. Compare pins A. Open A/B to name and add up to three snapshots, including the active enclosure of another JSON file. Changing the live enclosure leaves the pins intact. Each graph can keep its vertical limits and an optional frequency window. Arrows flag out-of-range data. Project title, analysis cursor, scales and pins are shared.

Compare each trace at its own RMS voltage, distance, angle, filters and response reference. CSV still exports the live setup. JSON carries saved inputs and recomputes traces when opened. Earlier versions can drop the extra data on save. Check all stored inputs before sharing a file.

This preview corrects the terminal voltage display in Environment, clarifies SPL conditions and extends panel deflection maps for supported geometries. Panel results, cabin and room predictions and multi-driver heating are estimates. An open-field model cannot by itself predict a measured in-car peak.

**Scope.** Compact covers one driver in a rectangular sealed or single straight round vented box. The three editors support 1–10 identical drivers sharing one chamber for those basic designs. Experimental paths cover eligible straight or bent slots, BP4, parallel BP6, a single passive radiator, quarter-wave lines and front horns. The Rogozhin preset has one orientation and one feed. Check the active method. Other cases retain legacy methods or explicit limitations. The new series BP6 and finite-chamber isobaric networks require native SI input via the CLI. The existing isobaric editor uses the earlier model.

These are small-signal calculations. Physical validation is incomplete. Recheck imported Vas against the datasheet. 0.0582 m³ equals 58.2 L. For issues, include the edition, build, browser, a minimal anonymized JSON file, steps, expected and actual values with units.

[Сценарий R2 / R2 test case](R2.md) · [Сборка / Build](BUILD.md) · [Редакции / Editions](EDITIONS.md) · [Модели / Models](MODELS.md) · [Измерения / Measurements](MEASUREMENTS.md)
