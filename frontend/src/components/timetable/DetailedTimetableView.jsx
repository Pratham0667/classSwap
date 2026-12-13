import { CalendarDays, ChevronLeft, ChevronRight, MapPin, UserRound } from "lucide-react";
import EmptyState from "../common/EmptyState.jsx";
import { TIMETABLE_BREAKS, TIMETABLE_PERIODS, WEEKDAYS } from "../../constants/timetableDemoData.js";

function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function shiftedDate(dateKey, days) {
  const next = new Date(`${dateKey}T12:00:00`);
  next.setDate(next.getDate() + days);
  return localDateKey(next);
}

function mondayForDate(dateKey) {
  const monday = new Date(`${dateKey}T12:00:00`);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return localDateKey(monday);
}

function formatDay(dateKey) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(new Date(`${dateKey}T12:00:00`));
}

function classTypeLabel(type) {
  const labels = { THEORY: "Theory", LAB: "Lab", STUDIO: "Practical" };
  return labels[String(type ?? "").toUpperCase()] ?? type ?? "Class";
}

function ClassCard({ entry, showFaculty }) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-slate-900">
            {entry.subject_name ?? entry.subject ?? "—"}
          </h3>
          {entry.subject_code && (
            <p className="mt-0.5 text-xs text-slate-500">{entry.subject_code}</p>
          )}
        </div>
        <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
          {classTypeLabel(entry.class_type ?? entry.classType)}
        </span>
      </div>
      <div className="mt-2 space-y-1 text-xs text-slate-600">
        {showFaculty && (
          <p className="flex items-center gap-1.5">
            <UserRound size={12} aria-hidden="true" />
            <span className="truncate">{entry.faculty_name ?? entry.faculty ?? "—"}</span>
          </p>
        )}
        <p className="flex items-center gap-1.5">
          <CalendarDays size={12} aria-hidden="true" />
          <span>{entry.section_name ?? entry.section ?? "—"}</span>
        </p>
        <p className="flex items-center gap-1.5">
          <MapPin size={12} aria-hidden="true" />
          <span className="truncate">{entry.classroom ?? entry.room ?? "—"}</span>
        </p>
      </div>
    </article>
  );
}

export default function DetailedTimetableView({
  entries,
  view,
  onViewChange,
  date,
  onDateChange,
  showFaculty,
  showViewToggle = true,
  emptyTitle,
  emptyDescription,
  title,
  subtitle,
}) {
  const currentDate = new Date(`${date}T12:00:00`);
  const weekdayNumber = currentDate.getDay() === 0 ? 7 : currentDate.getDay();
  const weekdayName = WEEKDAYS.find((item) => item.value === weekdayNumber)?.name;
  const selectedDateEntries = entries.filter((entry) => entry.day === weekdayName);
  const monday = mondayForDate(date);
  const weekDays = WEEKDAYS.map((day, index) => ({
    ...day,
    date: shiftedDate(monday, index),
  }));
  const gridStyle = { gridTemplateColumns: "100px repeat(5, minmax(170px, 1fr))" };
  const schedulePeriods = TIMETABLE_PERIODS.flatMap((period) => {
    const matchingBreak = TIMETABLE_BREAKS.find((item) => item.afterPeriod === period.number);
    return matchingBreak
      ? [{ type: "period", period }, { type: "break", breakPeriod: matchingBreak }]
      : [{ type: "period", period }];
  });
  const step = view === "day" ? 1 : 7;

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-slate-100 px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-label={`Previous ${view === "day" ? "day" : "week"}`}
            onClick={() => onDateChange(shiftedDate(date, -step))}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onDateChange(localDateKey(new Date()))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Today
          </button>
          <input
            type="date"
            aria-label="Selected timetable date"
            value={date}
            onChange={(event) => onDateChange(event.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          />
          <button
            type="button"
            aria-label={`Next ${view === "day" ? "day" : "week"}`}
            onClick={() => onDateChange(shiftedDate(date, step))}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          {showViewToggle && (
            <div className="ml-1 flex rounded-lg border border-slate-200 p-1" role="group" aria-label="Timetable view">
              {["day", "week"].map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => onViewChange(option)}
                  aria-pressed={view === option}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${
                    view === option ? "bg-indigo-700 text-white" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {view === "day" ? (
        <div className="divide-y divide-slate-100">
          {selectedDateEntries.length === 0 ? (
            <div className="p-5">
              <EmptyState title={emptyTitle} description={emptyDescription} />
            </div>
          ) : (
            schedulePeriods.map((row) => {
              if (row.type === "break") {
                return (
                  <div key={`break-${row.breakPeriod.afterPeriod}`} className="grid grid-cols-[88px_minmax(0,1fr)] bg-amber-50/60">
                    <div className="border-r border-amber-100 px-3 py-2 text-[11px] font-medium text-slate-500">
                      {row.breakPeriod.start}–{row.breakPeriod.end}
                    </div>
                    <div className="px-4 py-2 text-xs font-semibold text-amber-800">{row.breakPeriod.name}</div>
                  </div>
                );
              }

              const { period } = row;
              const periodEntries = selectedDateEntries.filter(
                (entry) => Number(entry.period ?? entry.period_number) === period.number,
              );

              return (
                <div key={`period-${period.number}`} className="grid grid-cols-[88px_minmax(0,1fr)]">
                  <div className="border-r border-slate-100 bg-slate-50/70 px-3 py-4">
                    <p className="text-xs font-bold text-slate-800">Period {period.number}</p>
                    <p className="mt-1 text-[11px] text-slate-500">{period.start}–{period.end}</p>
                  </div>
                  <div className="grid gap-3 p-3 sm:grid-cols-2">
                    {periodEntries.map((entry, index) => (
                      <ClassCard
                        key={entry.id ?? `${period.number}-${index}`}
                        entry={entry}
                        showFaculty={showFaculty}
                      />
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[950px]">
            <div className="grid border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600" style={gridStyle}>
              <div className="px-3 py-3">Period / Time</div>
              {weekDays.map((day) => (
                <div key={day.name} className="border-l border-slate-200 px-3 py-3">
                  <span className="block text-slate-800">{day.name}</span>
                  <span className="mt-0.5 block font-normal text-slate-500">{formatDay(day.date)}</span>
                </div>
              ))}
            </div>
            {schedulePeriods.map((row) => row.type === "break" ? (
              <div
                key={`week-break-${row.breakPeriod.afterPeriod}`}
                className="grid border-b border-amber-100 bg-amber-50/60"
                style={gridStyle}
              >
                <div className="px-3 py-2 text-[11px] text-slate-500">
                  {row.breakPeriod.start}–{row.breakPeriod.end}
                </div>
                {weekDays.map((day) => (
                  <div key={`${day.name}-break-${row.breakPeriod.afterPeriod}`} className="border-l border-amber-100 px-2 py-2 text-[11px] font-semibold text-amber-800">
                    {row.breakPeriod.name}
                  </div>
                ))}
              </div>
            ) : (
              <div
                key={`week-period-${row.period.number}`}
                className="grid border-b border-slate-100"
                style={gridStyle}
              >
                <div className="px-3 py-3">
                  <p className="text-xs font-semibold text-slate-800">Period {row.period.number}</p>
                  <p className="mt-1 text-[11px] text-slate-500">{row.period.start}–{row.period.end}</p>
                </div>
                {weekDays.map((day) => {
                  const periodEntries = entries.filter(
                    (entry) =>
                      entry.day === day.name
                      && Number(entry.period ?? entry.period_number) === row.period.number,
                  );
                  return (
                    <div
                      key={`${day.name}-period-${row.period.number}`}
                      className="h-28 overflow-y-auto border-l border-slate-100 p-1.5"
                    >
                      <div className="space-y-1.5">
                        {periodEntries.map((entry, index) => (
                          <ClassCard
                            key={entry.id ?? `${day.name}-${row.period.number}-${index}`}
                            entry={entry}
                            showFaculty={showFaculty}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
            {entries.length === 0 && (
              <div className="p-5">
                <EmptyState title={emptyTitle} description={emptyDescription} />
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
