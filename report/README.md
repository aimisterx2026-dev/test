# Шаблон дашборда-отчёта (один файл)

`dashboard.html` — самодостаточная страница-отчёт: hero-число, плитки KPI,
графики, шкалы, таблицы, таймлайн, выводы, источники. Без CDN и сборки,
печатается в A4, есть светлая и тёмная тема.

Редактируется **ровно один блок** внизу файла:

```html
<script id="dashboard-data" type="application/json"> … </script>
```

## Схема данных

```jsonc
{
  "meta": { "title", "subtitle", "date", "author", "period", "footer" },
  "blocks": [ … ],          // порядок блоков = порядок на странице
  "sources": ["строка", …]
}
```

Общие поля любого блока: `type`, `title`, `subtitle`, `note` (сноска под
блоком), `span` (ширина в колонках сетки из 12: 3 / 4 / 6 / 8 / 12).

| `type` | Поля |
|---|---|
| `hero` | `label`, `value`, `unit`, `caption`, `delta:{value,period,unit,good}` |
| `kpis` | `items:[{label,value,unit,delta,spark:[…],note}]` |
| `bars` | `series:[{name}]`, `data:[{label,values:[…]}]`, `unit`, `xlabel` |
| `line` | `x:[…]`, `series:[{name,values:[…],forecast}]`, `unit`, `zero` |
| `donut` | `data:[{label,value}]`, `center:{value,label}`, `unit` |
| `meters` | `data:[{label,value,max,status,note}]`, `unit` |
| `table` | `columns:[…]`, `rows:[[…]]` |
| `timeline` | `data:[{date,title,text,status}]` |
| `cards` | `data:[{tag,title,text,status}]` |
| `text` | `html` |

`status` ∈ `good` / `warning` / `serious` / `critical` — цвет плюс подпись.
`delta.good:false` означает «рост — это плохо» (например, срок поставки).

## Что делает шаблон сам

- считает оси, тики, доли и проценты;
- рисует SVG-графики с тултипом и кроссхэйром;
- прячет легенду при одном ряде и показывает при двух и более;
- под каждым графиком раскрывает `Таблица данных` (доступность и печать);
- переключает тему кнопкой и следует системной;
- готовит печать: `@page A4`, блоки не разрезаются.

Метод, по которому выбираются блоки и цвета, — в `../SCENARIO.md`.
