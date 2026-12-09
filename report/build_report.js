const fs = require('fs');
const path = require('path');
const D = require('docx');
const { Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, AlignmentType,
  HeadingLevel, BorderStyle, ShadingType, PageBreak, Footer, PageNumber, LevelFormat } = D;

const ROOT = path.join(__dirname, '..');
const A = (p) => path.join(ROOT, 'report_assets', p);
const r2 = JSON.parse(fs.readFileSync(path.join(ROOT, 'bench/results_2m.json')));
const r10 = JSON.parse(fs.readFileSync(path.join(ROOT, 'bench/results_10m.json')));
const FONT = 'Times New Roman';

const run = (t, o = {}) => new TextRun({ text: t, font: FONT, size: 28, ...o });
const P = (t, o = {}) => new Paragraph({
  alignment: AlignmentType.JUSTIFIED, spacing: { line: 360, after: 0 }, indent: { firstLine: 709 },
  children: Array.isArray(t) ? t : [run(t)], ...o });
const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 240 }, keepNext: true,
  alignment: AlignmentType.LEFT, children: [new TextRun({ text: t, font: FONT, size: 28, bold: true })] });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 160 }, keepNext: true,
  indent: { firstLine: 709 }, children: [new TextRun({ text: t, font: FONT, size: 28, bold: true })] });
const B = (t) => new Paragraph({ numbering: { reference: 'bul', level: 0 }, alignment: AlignmentType.JUSTIFIED,
  spacing: { line: 360, after: 0 }, children: [run(t)] });
const CAP = (t) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 80, after: 240, line: 276 },
  children: [run(t, { size: 24 })] });
const TCAP = (t) => new Paragraph({ alignment: AlignmentType.LEFT, keepNext: true, spacing: { before: 160, after: 80, line: 276 },
  children: [run(t, { size: 24 })] });
const NOTE = (t) => new Paragraph({ spacing: { line: 360, before: 80, after: 80 }, indent: { firstLine: 709 },
  children: [run(t, { highlight: 'yellow' })] });

function png(name, wPx) {
  const buf = fs.readFileSync(A(name));
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  return new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 0 },
    children: [new ImageRun({ type: 'png', data: buf, transformation: { width: wPx, height: Math.round(wPx * h / w) },
      altText: { title: name, description: name, name } })] });
}

const bd = { style: BorderStyle.SINGLE, size: 4, color: '808080' };
const borders = { top: bd, bottom: bd, left: bd, right: bd };
function table(widths, header, rows) {
  const total = widths.reduce((a, b) => a + b, 0);
  const cell = (t, i, head) => new TableCell({ borders, width: { size: widths[i], type: WidthType.DXA },
    shading: head ? { fill: 'E7ECF3', type: ShadingType.CLEAR, color: 'auto' } : undefined,
    margins: { top: 50, bottom: 50, left: 90, right: 90 },
    children: [new Paragraph({ alignment: i === 0 ? AlignmentType.LEFT : AlignmentType.CENTER, spacing: { line: 276 },
      children: [run(String(t), { size: 22, bold: head })] })] });
  return new Table({ width: { size: total, type: WidthType.DXA }, columnWidths: widths,
    rows: [new TableRow({ tableHeader: true, children: header.map((h, i) => cell(h, i, true)) }),
      ...rows.map(r => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, i, false)) }))] });
}
function code(file, strip = false) {
  const txt = fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\s+$/, '');
  return txt.split('\n').map(l => new Paragraph({ spacing: { line: 240, after: 0 }, indent: { left: 0 },
    children: [new TextRun({ text: l.length ? l : ' ', font: 'Courier New', size: 18 })] }));
}
const f = (x, n = 2) => x.toFixed(n).replace('.', ',');
const q = (r, k) => r.queries[k];
const Q = { Q1_revenue_by_hour_borough: 'Q1. Выручка и средний чек по часам и районам',
  Q2_top10_zones_by_revenue: 'Q2. Топ-10 зон по выручке', Q3_daily_trend: 'Q3. Динамика по дням' };
const benchRows = (r) => Object.keys(Q).map(k => [Q[k], f(q(r, k).raw.median_s, 3), f(q(r, k).star.median_s, 3),
  f(q(r, k).mart.median_s, 3), f(q(r, k).speedup_mart_vs_raw, 1) + '×', f(q(r, k).speedup_mart_vs_star, 1) + '×']);
const bw = [3000, 1180, 1180, 1180, 1400, 1415];
const bh = ['Запрос', 'Сырая, с', 'Звезда, с', 'Витрина, с', 'Витрина к сырой', 'Витрина к звезде'];

const c = [];
// ---- титульный лист
const center = (t, o = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { line: 360 }, children: [run(t, o)] });
c.push(center('Федеральное государственное автономное образовательное учреждение высшего образования'),
  center('«Дальневосточный федеральный университет»', { bold: true }),
  center('Кафедра / школа: [указать]'), center(''), center(''), center(''),
  center('КУРСОВОЙ ПРОЕКТ', { bold: true, size: 32 }),
  center('по дисциплине «Компьютерные методы анализа больших данных»'), center(''),
  center('Проектирование аналитического хранилища и BI-отчёта для анализа больших данных на примере «Поездки такси Нью-Йорка (NYC TLC Yellow Taxi)»', { bold: true }),
  center(''), center(''), center(''), center(''),
  new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { line: 360 }, children: [run('Выполнила: студентка магистратуры')] }),
  new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { line: 360 }, children: [run('направление «Прикладная математика и информатика»')] }),
  new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { line: 360 }, children: [run('Шут Марина [группа]')] }),
  new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { line: 360 }, children: [run('Руководитель: [ФИО, должность]')] }),
  center(''), center(''), center(''), center('Владивосток, 2026'),
  new Paragraph({ children: [new PageBreak()] }));

// ---- содержание (ручное)
c.push(H1('СОДЕРЖАНИЕ'));
['Введение', '1 Описание датасета', '2 Выбор СУБД и стека технологий', '3 Проектирование модели хранилища',
  '4 Загрузка и очистка данных', '5 Витрины данных', '6 Сравнение времени выполнения запросов',
  '7 BI-дашборд', '8 Анализ результатов и выводы', 'Заключение', 'Список источников',
  'Приложение А. DDL модели', 'Приложение Б. SQL заполнения звезды', 'Приложение В. SQL витрин',
  'Приложение Г. Скрипт загрузки (PySpark)', 'Приложение Д. Состав репозитория и запуск']
  .forEach(t => c.push(new Paragraph({ spacing: { line: 360 }, children: [run(t)] })));
c.push(new Paragraph({ children: [new PageBreak()] }));

// ---- введение
c.push(H1('ВВЕДЕНИЕ'),
  P('Аналитические запросы к «сырым» данным большого объёма выполняются медленно, а результаты неудобны для бизнес-пользователей. Типовое решение — аналитическое хранилище: данные приводятся к модели «звезда», а часто используемые агрегаты материализуются в витринах, к которым подключается BI-инструмент.'),
  P('Цель работы — на примере данных о поездках такси пройти путь от сырых данных до аналитического отчёта с выводами. Задачи: выбрать датасет объёмом не менее 10 тыс. строк; выбрать и обосновать СУБД; спроектировать мини-хранилище по модели «звезда»; построить витрины на распределённом движке Spark; развернуть BI-инструмент Apache Superset и построить дашборд; сравнить время запросов к сырой модели и к витрине; сформулировать выводы.'),
  P('Проект воспроизводим: все скрипты, DDL и конфигурация Docker приведены в приложениях и репозитории проекта.'));

// ---- 1 датасет
c.push(H1('1 ОПИСАНИЕ ДАТАСЕТА'),
  H2('1.1 Источник и структура'),
  P('За основу взят набор Yellow Taxi Trip Records Комиссии по такси и лимузинам Нью-Йорка (NYC TLC), который публикуется помесячно в формате Parquet [1]. Запись описывает одну поездку: время посадки и высадки, зоны посадки и высадки (PULocationID, DOLocationID), расстояние, количество пассажиров, тип оплаты и составляющие стоимости.'),
  P('Важное ограничение. При выполнении работы среда разработки не имела доступа к внешним источникам открытых данных, поэтому реальные файлы TLC загрузить не удалось. Использован синтетический датасет, сгенерированный скриптом data/generate_data.py с точным соответствием схеме колонок TLC (названия, типы, помесячные Parquet-файлы). Загрузчик etl/load_dwh.py без изменений принимает и реальные файлы yellow_tripdata_YYYY-MM.parquet; для перехода на реальные данные достаточно положить их в каталог data/raw/trips.'),
  P('Генератор закладывает в данные правдоподобные закономерности: утренний и вечерний пики по будням, иной профиль выходных, сезонность по месяцам и дням недели, длинные и дорогие поездки из/в аэропорты, чаевые только при оплате картой, а также около 0,6 % некорректных записей (нулевое расстояние, отрицательный тариф, высадка раньше посадки) для демонстрации очистки. Поэтому выводы разделов 7–8 иллюстрируют работу метода и не являются утверждениями о реальном Нью-Йорке.'),
  H2('1.2 Объём и лицензия'));
c.push(TCAP('Таблица 1 — Характеристики датасета'),
  table([3600, 5755], ['Параметр', 'Значение'], [
    ['Строк в сырой таблице', '2 000 000 (основной прогон); 10 000 000 (масштабный тест)'],
    ['Период', '01.01.2024 – 31.12.2024, 12 помесячных Parquet-файлов'],
    ['Размер на диске (Parquet)', '≈ 48 МБ для 2 млн строк'],
    ['Колонок в сырой таблице', '14'],
    ['Справочник зон', '32 зоны, 6 районов (Manhattan, Queens, Brooklyn, Bronx, Staten Island, EWR)'],
    ['Происхождение', 'синтетические данные по схеме NYC TLC Yellow Taxi'],
    ['Лицензия', 'синтетика — свободное использование; оригинальные данные TLC публикуются как открытые данные города Нью-Йорка [1]']]));
c.push(P('Объём 2 млн строк существенно превышает требуемый минимум в 10 тыс. строк; масштабный тест на 10 млн строк использован для оценки того, как растёт выигрыш витрины.', { spacing: { before: 160, line: 360 } }));

// ---- 2 СУБД
c.push(H1('2 ВЫБОР СУБД И СТЕКА ТЕХНОЛОГИЙ'),
  P('В задании рекомендовано строить витрину на OLAP-СУБД или распределённом движке. Рассмотрены варианты, приведённые в таблице 2.'),
  TCAP('Таблица 2 — Сравнение вариантов'),
  table([2000, 2200, 2700, 2455], ['Вариант', 'Модель хранения', 'Плюсы', 'Минусы'], [
    ['PostgreSQL', 'строчная (OLTP)', 'простота, зрелость', 'медленные широкие агрегации, ограниченное масштабирование'],
    ['ClickHouse', 'колоночная (OLAP)', 'очень быстрые агрегации', 'нужен отдельный сервер; слабее поддержка сложных join'],
    ['Apache Spark SQL + Parquet', 'колоночная, распределённая', 'масштабируется кластером, единый движок для ETL и SQL, Thrift-сервер для BI', 'накладные расходы запуска JVM на малых объёмах']]),
  P('Выбран Apache Spark SQL с хранением в формате Parquet [2, 3]. Обоснование: (1) требование задания о распределённом движке; (2) один инструмент решает и задачу ETL (PySpark), и аналитические SQL-запросы, и выдачу данных BI через Thrift JDBC/ODBC-сервер; (3) колоночный Parquet читает только нужные столбцы и хорошо сжимается; (4) тот же код без изменений запускается на кластере при росте данных. BI-инструмент — Apache Superset [4]: открытый, подключается к Spark по протоколу HiveServer2 (SQLAlchemy URI hive://), легко разворачивается в Docker.', { spacing: { before: 160, line: 360 } }),
  P('На малых объёмах (миллионы строк) Spark в режиме local не обгоняет специализированные OLAP-СУБД; его преимущество — масштабируемость и единая платформа. Этот компромисс осознанно принят.'));

// ---- 3 модель
c.push(H1('3 ПРОЕКТИРОВАНИЕ МОДЕЛИ ХРАНИЛИЩА'),
  P('Выбрана модель «звезда» [5]. Факт — поездка (grain: одна поездка). Измерения: дата (dim_date), час (dim_hour), зона (dim_zone; подключается дважды в ролях зоны посадки и зоны высадки), способ оплаты (dim_payment). Время разделено на дату и час, чтобы анализ по часам не требовал функций над меткой времени.'),
  png('schema_star.png', 560), CAP('Рисунок 1 — Схема «звезда»'),
  P('Меры факта: расстояние, длительность, тариф, чаевые, сборы за проезд, итоговая сумма (total_amount). «Выручка» в работе — сумма total_amount, «средний чек» — выручка, делённая на число поездок. Полный DDL приведён в приложении А.'));

// ---- 4 ETL
c.push(H1('4 ЗАГРУЗКА И ОЧИСТКА ДАННЫХ'),
  P('Загрузка выполняется скриптом etl/load_dwh.py (приложение Г) в три шага: DDL (sql/01_ddl.sql), заполнение звезды (sql/02_load_star.sql), построение витрин (sql/03_marts.sql). Сырые Parquet-файлы подключаются как внешняя таблица raw_trips, справочник зон — как raw_zones.'),
  P('Очистка выполняется при заполнении факта: исключаются поездки с нулевым расстоянием, неположительным тарифом и временем высадки не позже посадки. Из 2 000 000 строк в факт попало 1 988 037; отброшено 11 963 строки (0,60 %). Для 10 000 000 строк отброшено 59 964 (0,60 %). Измерения date и hour генерируются SQL-функциями sequence/explode, измерение зон берётся из справочника.'));

// ---- 5 витрины
c.push(H1('5 ВИТРИНЫ ДАННЫХ'),
  P('Витрины строятся командой CREATE TABLE … AS SELECT поверх звезды (приложение В):'),
  B('mart_revenue_hour_zone — выручка, число поездок, средний чек, чаевые, средние расстояние и длительность. Зерно: месяц × тип дня (будни/выходные) × час × зона посадки. Содержит 18 361 строку против 1 988 037 в факте (0,9 %).'),
  B('mart_daily — показатели по дням (366 строк) для графика динамики спроса.'),
  B('mart_payment_borough — структура оплаты по районам (24 строки).'),
  P('Зерно основной витрины выбрано так, чтобы из неё без обращения к факту собирались все срезы задания (по часам, зонам и районам), а также фильтры дашборда по месяцу и типу дня. Средний чек в срезах пересчитывается как SUM(revenue)/SUM(trips), а не как среднее средних.'));

// ---- 6 бенчмарк
c.push(H1('6 СРАВНЕНИЕ ВРЕМЕНИ ВЫПОЛНЕНИЯ ЗАПРОСОВ'),
  P('Методика. Три аналитических запроса выполнены в трёх вариантах: к сырой таблице с join к справочнику зон («сырая»), к звезде и к витрине. Запросы в сырой модели содержат те же условия очистки, что и загрузка в факт, поэтому результаты всех трёх вариантов совпали (проверялось автоматически, округление до 0,1). Для каждого запроса выполнялся один прогревочный и пять замеряемых прогонов; приведена медиана. Spark 4.3 в режиме local[2], 2 ядра, 7 ГБ ОЗУ, диск — файловая система виртуальной машины.'),
  TCAP('Таблица 3 — Время запросов, 2 млн строк (медиана из 5 прогонов)'),
  table(bw, bh, benchRows(r2)),
  TCAP('Таблица 4 — Время запросов, 10 млн строк (медиана из 5 прогонов)'),
  table(bw, bh, benchRows(r10)),
  png('chart_bench.png', 600), CAP('Рисунок 2 — Время выполнения запросов'),
  P(`Витрина быстрее сырой модели в ${f(q(r2, 'Q1_revenue_by_hour_borough').speedup_mart_vs_raw, 1)}–${f(q(r2, 'Q2_top10_zones_by_revenue').speedup_mart_vs_raw, 1)} раза на 2 млн строк и в ${f(q(r10, 'Q3_daily_trend').speedup_mart_vs_raw, 1)}–${f(q(r10, 'Q2_top10_zones_by_revenue').speedup_mart_vs_raw, 1)} раза на 10 млн строк. При росте данных в 5 раз время запроса к витрине практически не изменилось (её размер почти не зависит от числа поездок: 18,4 тыс. строк в обоих случаях), тогда как время запроса к сырой таблице выросло в 2,0–2,4 раза. Звезда быстрее сырой модели за счёт очистки при загрузке и отсутствия тяжёлых преобразований времени в запросе, но уступает витрине, так как агрегирует все строки факта.`),
  P('Ограничения замеров: один узел и малое число ядер; на небольших запросах заметна доля накладных расходов планирования Spark, поэтому абсолютные значения не переносятся на кластер, а относительный выигрыш витрины зависит от её зерна.'));

// ---- 7 BI
c.push(H1('7 BI-ДАШБОРД'),
  P('Инфраструктура описана в docker-compose.yml: сервис spark (генерация/загрузка данных, ETL и Thrift-сервер на порту 10000) и сервис superset (порт 8088, драйвер PyHive). Подключение в Superset: hive://spark:10000/taxi_dwh. Порядок создания датасетов, четырёх чартов и фильтров приведён в docs/superset_dashboard.md.'),
  P('Состав дашборда: динамика спроса по дням; профиль по часам для будней и выходных; топ-10 зон по выручке; выручка и средний чек по районам. Все чарты используют витрины, а не факт.'),
  png('dashboard_mockup.png', 600), CAP('Рисунок 3 — Макет дашборда (построен в matplotlib по данным витрин)'),
  NOTE('[ВСТАВИТЬ: скриншот готового дашборда из Superset вместо макета — получите его, запустив docker compose up --build по инструкции docs/superset_dashboard.md]'));

// ---- 8 анализ
c.push(H1('8 АНАЛИЗ РЕЗУЛЬТАТОВ И ВЫВОДЫ'),
  P('Всего в факте 1 988 037 поездок на сумму 52,47 млн долларов; средний чек — 26,39 долларов.'),
  H2('8.1 Динамика и пиковые нагрузки'),
  png('chart_hours.png', 520), CAP('Рисунок 4 — Профиль спроса по часам'),
  B('Вечерний пик: 17–19 часов дают 21,1 % всех поездок; максимум — 18:00 (7,4 % всех поездок). По будням на 17–19 часов приходится 21,8 %, на утренний пик 7–9 часов — 16,0 %.'),
  B('Минимум спроса — около 04:00; интервал 02–04 часа даёт лишь 2,7 % поездок.'),
  B('Профиль выходных заметно более плоский: утреннего пика нет, а ночью (00–02) спрос выше, чем в будни.'),
  png('chart_daily.png', 520), CAP('Рисунок 5 — Динамика числа поездок по дням'),
  B('Число поездок в сутки колеблется от 4 128 до 6 693 (в среднем 5 432). Среднее в будни (5 554) примерно на 8 % выше, чем по выходным (5 124).'),
  B('По месяцам минимум приходится на февраль (137 тыс. поездок), максимум — на октябрь (182 тыс.).'),
  H2('8.2 Зоны и районы'),
  png('chart_zones.png', 520), CAP('Рисунок 6 — Топ-10 зон посадки по выручке'),
  B('Аэропорты (JFK, LaGuardia, Newark) дают 11,2 % поездок, но 30,7 % выручки; один JFK — 18,0 % выручки при 5,5 % поездок. Причина — высокий средний чек: 58,8–86,6 долларов против 20,6 в остальных зонах.'),
  B('Топ-5 зон дают 45,7 % выручки, топ-10 — 65,6 %: выручка сильно сконцентрирована.'),
  png('chart_borough.png', 520), CAP('Рисунок 7 — Выручка по районам'),
  B('Manhattan — 58,4 % выручки, Queens (за счёт аэропортов) — 32,3 %; Brooklyn — 6,0 %; остальные районы вместе — менее 4 %.'),
  H2('8.3 Оплата'),
  B('74,0 % поездок оплачены картой, 23,0 % — наличными; чаевые зафиксированы только при оплате картой и составляют около 13,4 % от стоимости поездки без чаевых.'),
  H2('8.4 Практические выводы'),
  B('Для планирования парка пиковую нагрузку следует закладывать на 17–19 часов будних дней и отдельно на 07–09 часов; ночью ресурсы можно сокращать.'),
  B('Для повышения выручки приоритетны аэропортовые направления и центральные зоны Manhattan.'),
  B('Для BI-контура витрины дают ускорение в 5–15 раз относительно сырых данных при тех же результатах, поэтому интерактивные дашборды должны строиться на них, а не на факте.'),
  P('Замечание: перечисленные закономерности частично заданы параметрами генератора, поэтому работа демонстрирует, что построенный конвейер корректно восстанавливает их из данных; для содержательных выводов о реальных поездках требуется повторить расчёт на файлах TLC.', { spacing: { before: 120, line: 360 } }));

// ---- заключение
c.push(H1('ЗАКЛЮЧЕНИЕ'),
  P('В работе построен полный конвейер аналитики: синтетический набор поездок такси (2 млн и 10 млн строк) загружен в Spark, очищен, преобразован в модель «звезда» и три витрины; для визуализации подготовлена среда Superset в Docker. Сравнение показало, что витрина ускоряет типовые запросы в 5,5–8,4 раза на 2 млн строк и в 11,5–14,7 раза на 10 млн строк при идентичных результатах, а время запроса к ней почти не зависит от объёма исходных данных.'),
  P('Направления развития: переход на реальные файлы TLC; инкрементальная загрузка по месяцам и оркестрация в Airflow; партиционирование факта по дате; сравнение с ClickHouse.'));

// ---- источники
c.push(H1('СПИСОК ИСТОЧНИКОВ'));
['NYC Taxi & Limousine Commission. TLC Trip Record Data [Электронный ресурс]. URL: https://www.nyc.gov/site/tlc/about/tlc-trip-record-data.page',
  'Apache Spark Documentation: Spark SQL, DataFrames and Datasets Guide [Электронный ресурс]. URL: https://spark.apache.org/docs/latest/sql-programming-guide.html',
  'Apache Parquet Documentation [Электронный ресурс]. URL: https://parquet.apache.org/docs/',
  'Apache Superset Documentation [Электронный ресурс]. URL: https://superset.apache.org/docs/intro',
  'Kimball R., Ross M. The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling. 3rd ed. Wiley, 2013.',
  'Docker Documentation: Docker Compose [Электронный ресурс]. URL: https://docs.docker.com/compose/']
  .forEach((s, i) => c.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { line: 360 }, indent: { firstLine: 709 },
    children: [run(`${i + 1}. ${s}`)] })));

// ---- приложения
const app = (t, file) => { c.push(new Paragraph({ children: [new PageBreak()] }), H1(t), ...code(file)); };
app('ПРИЛОЖЕНИЕ А. DDL МОДЕЛИ (sql/01_ddl.sql)', 'sql/01_ddl.sql');
app('ПРИЛОЖЕНИЕ Б. SQL ЗАПОЛНЕНИЯ ЗВЕЗДЫ (sql/02_load_star.sql)', 'sql/02_load_star.sql');
app('ПРИЛОЖЕНИЕ В. SQL ВИТРИН (sql/03_marts.sql)', 'sql/03_marts.sql');
app('ПРИЛОЖЕНИЕ Г. СКРИПТ ЗАГРУЗКИ (etl/load_dwh.py)', 'etl/load_dwh.py');
c.push(new Paragraph({ children: [new PageBreak()] }), H1('ПРИЛОЖЕНИЕ Д. СОСТАВ РЕПОЗИТОРИЯ И ЗАПУСК'), ...code('README.md'),
  P('Состав: data/generate_data.py (генератор), etl/load_dwh.py, sql/*.sql, bench/benchmark.py и результаты замеров bench/results_*.json, report_assets/make_charts.py, docker-compose.yml с docker/spark и docker/superset, docs/superset_dashboard.md.'));

const doc = new Document({
  creator: 'Шут М.', title: 'Курсовой проект: хранилище и BI для данных о поездках такси',
  styles: { default: { document: { run: { font: FONT, size: 28 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 28, bold: true }, paragraph: { spacing: { before: 240, after: 240 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 28, bold: true }, paragraph: { spacing: { before: 200, after: 160 }, keepNext: true, outlineLevel: 1 } }] },
  numbering: { config: [{ reference: 'bul', levels: [{ level: 0, format: LevelFormat.BULLET, text: '–', alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 1069, hanging: 360 } } } }] }] },
  sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1701, right: 850 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 24 })] })] }) },
    children: c }] });
Packer.toBuffer(doc).then(b => { fs.writeFileSync(path.join(ROOT, 'report/Kursovoy_proekt_taxi_dwh.docx'), b); console.log('ok'); });
