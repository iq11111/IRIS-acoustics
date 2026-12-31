# IRIS Wavecraft 29.2 Preview №14 · v29.2-preview.14

## Для тестировщиков

Предварительная сборка. Сначала сохраните копию проекта и оставьте под рукой предыдущую версию. Стабильная 1.9 и [Preview №13](PREVIEW13.md) доступны отдельно. Из 96 задач готовы 25, ещё 35 выполнены частично или проходят проверку, 36 остаются в очереди.

### Что проверить на своём проекте

1. В Car, Home или Full откройте копию JSON. В «Сигнале» задайте разные крутизны ФВЧ и ФНЧ. Проверьте амплитуду, фазу и задержку, затем выключите фильтры. Сравните сохранённый и повторно открытый проект, графики и CSV.
2. В простом прямоугольном ЗЯ или ФИ перетащите головку на чертеже и в 3D. Проверьте просветы от наружных контуров и временное отключение магнита клавишей Ctrl. Распределение ряда требует явного применения. Сверьте реальные вырезы, стороны и размеры в миллиметрах. Проверьте отказ при пересечении и отмену. В ФИ отдельно проверьте трубы, скругления и перегородки прямой щели. Доступность зависит от формы, крепления и типа канала.
3. В мастере откройте «Волноводы». ЧВ, складной и передний рупоры остаются разными моделями. В ЧВ сравните длину, сечение и частоты ¼ и ¾ волны с графиком. Это ориентиры. В лабиринте Рогожина сравните положения головки. Зеркала и поворот корпуса ограничены поддерживаемой геометрией.
4. В «Порт» БП4 и параллельного БП6 сравните прямую трубу и прямую щель. Для БП6 проверьте обе камеры отдельно. Последовательный БП6 и Г-щель этим тестом не охватываются. Наружную изобарическую пару диффузор к диффузору проверяйте в простом ЗЯ или ФИ на подходящей боковине прямоугольника либо на фасаде заднего клина. В ФИ для этих переносов нужна одна прямая круглая труба на фасаде без раструба.
5. В Compact проверьте обычный проект с одной головкой. Расширенные инструменты конструктора доступны в других редакциях.

**Отдельно сохраняемые исследования** включают индивидуальную толщину стенок простого ЗЯ/ФИ с оценкой панелей и размерными схемами, внутренний тандем ЗЯ с конечной связующей камерой и измеренными объёмами, скругление одного поворота и прямой ЧВ с линейным изменением площади. В ЧВ откройте «Канал» для сравнения профилей. Эти варианты не меняют основной раскрой. Их схемы не готовы для производства. Одномерный расчёт требует проверки измерениями, особенно для потерь, шума и хода.

При ошибке укажите редакцию, браузер, размеры, действия, ожидаемый и фактический результат. Удалите персональные данные из примера перед отправкой.

## Tester notes

Pre-release build. Keep a copy of your original project and previous app. Of 96 tracked items, 25 are complete, 35 are partial or under review and 36 are queued.

* In Car, Home or Full, open a copy of a JSON project. In Signal, set independent high-pass and low-pass slopes. Compare response, phase and delay with bypass. Save, reopen and compare plots and CSV.
* Try moving a driver in the drawing and 3D of a simple rectangular sealed or vented box. Check edge clearances, Ctrl to suspend snapping, row distribution preview, collision refusal and undo. Compare actual holes and dimensions in mm. Check port flares, tubes and straight slot dividers where supported.
* Open Waveguides in the wizard. Quarter wave, folded horn and front horn retain their own models. Check QW length and cross-section. Quarter and three-quarter wave markers are ideal references. Compare driver positions on the Rogozhin line. Mirrors and rotation depend on supported geometry.
* In Port, compare straight tubes and straight slots for BP4 and both chambers of parallel BP6. Series BP6 and L-shaped slots are outside this scope. External face-to-face isobaric pairs have limited support on rectangular side walls or on the front of a rear wedge, sealed or vented with one straight unflared round front tube.
* In Compact, check an ordinary single-driver project. Advanced editor tools are limited to the other editions.

**Separate studies with their own saves** cover individual panel thickness and conditional plate estimates for simple sealed or vented boxes, an internal sealed tandem with a finite coupling chamber and measured volumes, one rounded return and a straight QW line with linear area variation under Channel. These studies leave the main cutting plan unchanged. Their drawings are unsuitable for production. Validate predictions with measurements before relying on loss, noise or excursion estimates.

Report edition, browser, dimensions, steps, expected and actual behaviour. Remove personal data from any shared example.
