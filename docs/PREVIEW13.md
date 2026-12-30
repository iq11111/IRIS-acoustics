# IRIS Wavecraft 29.2 Preview №13

Предварительный выпуск на GitHub. Скачайте один HTML и откройте его в браузере. Full — IRIS-29.2.html, Автозвук — IRIS-Car.html, Домашняя акустика — IRIS-Home.html, Compact — IRIS-Compact.html. Перед переходом сохраните копию проекта JSON. Сайт остаётся на №12.

В Full, Car и Home доступны следующие изменения в поддерживаемых режимах.

- R3. Динамик и устье ЧВ можно разместить на фасаде прямоугольного корпуса с одной круглой головкой без рёбер. Проверьте путь канала и зазоры.
- R5 и R6. Исправлено перекрытие деталей Г-порта в разрезе. У круглой и овальной трубы сохраняются радиусы раструбов, включая явный ноль.
- R7. При смене оформления с переносом головки изменения отменяются вместе. Если безопасной посадки нет, исходный проект сохраняется.
- R8. Незавершённые данные можно оставить в черновике. Чтобы принять вычисленную подсказку, щёлкните по пустому полю или нажмите Enter.
- R10. Мастер указывает поле с ошибкой профиля. При H1 = 5 и H2 = 22 мм предел выгиба ±4,25 мм обусловлен монотонной квадратичной моделью. Для одной головки в ЗЯ или ФИ можно явно оставить измерения эскизом без применения профиля. Старые версии могут не открыть новый эскиз.

Во всех четырёх редакциях добавлена ссылка «Помощь автору» (R9). Интернет нужен при переходе по ней. Compact рассчитан на одну головку в простом ЗЯ или ФИ. Расчёты малосигнальные, натурная проверка не завершена. Сверьте Vas в старых проектах с паспортом. Код распространяется под AGPL-3.0. Для сообщения об ошибке в [Issues](https://github.com/iq11111/IRIS-acoustics/issues) укажите редакцию, версию, минимальный проект, ожидаемый и фактический результат.

## English

GitHub prerelease only. Download one standalone HTML listed above and open it locally. Back up your JSON first. The website stays on Preview 12.

Full, Car and Home add a front quarter-wave outlet for a rectangular cabinet with one round driver and no ribs, correct L-port cutaway depth, preserve round and oval flare settings including zero and group driver relocation with the enclosure change for undo. Save incomplete wizard data as a draft. Click an empty suggested field or press Enter to accept its estimate. Profile diagnostics identify the actual field and model limit. Single-driver sealed and vented projects may explicitly keep an unused profile sketch. Older readers may reject such files.

All four editions include an optional external support link. Compact remains limited to basic single-driver sealed and vented models. Small-signal predictions still need physical validation. Check previously imported Vas against the datasheet. Source under AGPL-3.0. Please report the version, edition, minimal project, expected and observed behavior in Issues.
