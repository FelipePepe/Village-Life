"use client";

import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useVillageStore } from "@/store/villageStore";
import { runSimulationStep } from "@/hooks/useAgentTick";
import { SIMULATION_MINUTES_PER_YEAR } from "@/lib/simulation";

const GAME_MONTHS = [
  { short: "Ene", long: "Enero" },
  { short: "Feb", long: "Febrero" },
  { short: "Mar", long: "Marzo" },
  { short: "Abr", long: "Abril" },
  { short: "May", long: "Mayo" },
  { short: "Jun", long: "Junio" },
  { short: "Jul", long: "Julio" },
  { short: "Ago", long: "Agosto" },
  { short: "Sep", long: "Septiembre" },
  { short: "Oct", long: "Octubre" },
  { short: "Nov", long: "Noviembre" },
  { short: "Dic", long: "Diciembre" },
] as const;
const GAME_DAYS_PER_MONTH = 30;
const GAME_DAYS_PER_YEAR = GAME_MONTHS.length * GAME_DAYS_PER_MONTH;
const WEEKDAY_NAMES = ["Lun", "Mar", "Mie", "Jue", "Vie", "Sab", "Dom"] as const;

export function VillageTopBar({
  compact = false,
  variant = "panel",
}: {
  compact?: boolean;
  variant?: "panel" | "header";
}) {
  const { user } = useAuth();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const agents = useVillageStore((s) => s.agents);
  const simulationTimeMinutes = useVillageStore((s) => s.simulationTimeMinutes);
  const skipToDawn = useVillageStore((s) => s.skipToDawn);
  const villagePhase = useVillageStore((s) => s.villagePhase);
  const assemblyStatus = useVillageStore((s) => s.assemblyStatus);
  const resources = useVillageStore((s) => s.resources);
  const expansionState = useVillageStore((s) => s.expansionState);
  const isHeader = variant === "header";

  const agentList = Object.values(agents);
  const sleepers = agentList.filter((agent) => agent.id !== "guard");
  const allSleeping =
    sleepers.length > 0 &&
    sleepers.every((agent) => agent.status === "sleeping");
  const minutesOfDay = ((simulationTimeMinutes % 1440) + 1440) % 1440;
  const hours = Math.floor(minutesOfDay / 60);
  const minutes = minutesOfDay % 60;
  const timeLabel = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  const calendarDate = getGameCalendarDate(simulationTimeMinutes);
  const calendarCells = buildCalendarGrid(calendarDate);

  const phaseLabel =
    villagePhase === "year0"
      ? assemblyStatus === "deliberating"
        ? "Año 0 · Asamblea"
        : assemblyStatus === "gathering"
          ? "Año 0 · Reuniendo"
          : "Año 0"
      : null;

  if (isHeader && !user) {
    return null;
  }

  return (
    <>
      <div className={isHeader
        ? "flex min-w-0 flex-wrap items-center justify-end gap-2"
        : `shrink-0 border-b border-slate-800 bg-slate-950/95 backdrop-blur ${compact ? "px-3 py-2" : "px-4 py-3"}`
      }>
        <div className={`${compact && !isHeader ? "flex flex-col items-stretch gap-2" : "flex flex-wrap items-center gap-3"}`}>
          {!isHeader && (
            <div className={`${compact ? "" : "mr-2 min-w-[150px]"}`}>
              <div className="text-[10px] font-mono uppercase tracking-[0.25em] text-slate-500">Village Life</div>
              <div className={`${compact ? "text-xs" : "text-sm"} font-semibold text-white`}>Simulacion aldeana</div>
            </div>
          )}

          <div className={`grid ${compact && !isHeader ? "grid-cols-2 gap-2" : "grid-flow-col auto-cols-max gap-3"}`}>
            <Metric label="Hora" value={timeLabel} valueClass="text-white" compact={compact} />
            <button
              type="button"
              onClick={() => setCalendarOpen(true)}
              className="rounded-md border border-slate-700/80 bg-slate-900/70 px-2 py-1 text-left transition-colors hover:border-cyan-400/40 hover:bg-slate-800/80"
              aria-haspopup="dialog"
              aria-expanded={calendarOpen}
            >
              <div className={`grid ${compact && !isHeader ? "grid-cols-3 gap-2" : "grid-flow-col auto-cols-max gap-3"}`}>
                <Metric label="Anio" value={String(calendarDate.year)} valueClass="text-cyan-300" compact={compact} />
                <Metric label="Mes" value={calendarDate.month.short} valueClass="text-sky-300" compact={compact} />
                <Metric label="Dia" value={String(calendarDate.day)} valueClass="text-violet-300" compact={compact} />
              </div>
            </button>
            <Metric label="Madera" value={String(resources.wood)} valueClass="text-amber-300" compact={compact} />
            <Metric label="Presion" value={String(expansionState.housingPressure)} valueClass="text-rose-300" compact={compact} />
            <Metric label="Expansion" value={`Etapa ${expansionState.stage}`} valueClass="text-emerald-300" compact={compact} />
          </div>

          {phaseLabel && (
            <div className="rounded-md border border-amber-400/30 bg-amber-500/15 px-2 py-1 text-[10px] font-mono text-amber-100">
              {phaseLabel}
            </div>
          )}

          {expansionState.pendingProposal && (
            <div className="rounded-md border border-rose-400/30 bg-rose-500/10 px-2 py-1 text-[10px] font-mono text-rose-100">
              Expansion {expansionState.pendingProposal.edge} pendiente
            </div>
          )}

          {allSleeping && (
            <button
              onClick={() => {
                skipToDawn();
                void runSimulationStep({ skipToDawn: true });
              }}
              className={`${compact ? "" : "ml-auto "}rounded-md border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-[10px] font-mono text-amber-100 transition-colors hover:bg-amber-500/25`}
            >
              Saltar al alba
            </button>
          )}
        </div>
      </div>
      {calendarOpen && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
            aria-label="Cerrar calendario"
            onClick={() => setCalendarOpen(false)}
          />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-2">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Calendario de juego"
              className="w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-xl border border-slate-700 bg-slate-950/95 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2.5">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.3em] text-slate-500">Calendario del pueblo</div>
                  <div className="text-sm font-semibold text-white">
                    Dia {calendarDate.day} de {calendarDate.month.long}, ano {calendarDate.year}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCalendarOpen(false)}
                  className="rounded-md px-2 py-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3 px-3 py-3">
                <div className="hidden gap-2 sm:grid sm:grid-cols-3">
                  <CalendarSummaryCard label="Fecha actual" value={`Dia ${calendarDate.day} · ${calendarDate.month.long}`} accent="text-violet-300" />
                  <CalendarSummaryCard label="Ano de simulacion" value={`Ano ${calendarDate.year}`} accent="text-cyan-300" />
                  <CalendarSummaryCard label="Hora actual" value={timeLabel} accent="text-white" />
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-mono uppercase tracking-[0.25em] text-slate-500">Calendario mensual</div>
                      <div className="text-xs font-semibold text-white sm:text-sm">
                        {calendarDate.month.long} · Ano {calendarDate.year}
                      </div>
                    </div>
                    <div className="rounded-md border border-slate-800 bg-slate-900/70 px-1.5 py-1 text-[9px] font-mono text-slate-400">
                      30 dias por mes
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-1">
                    {WEEKDAY_NAMES.map((weekday) => (
                      <div
                        key={weekday}
                        className="rounded-md bg-slate-900/70 px-1 py-1 text-center text-[9px] font-mono uppercase tracking-wide text-slate-500"
                      >
                        {weekday}
                      </div>
                    ))}
                  </div>

                  <div className="mt-1 grid grid-cols-7 gap-1">
                    {calendarCells.map((cell, index) => (
                      <div
                        key={`${cell.day}-${index}`}
                        className={`min-h-9 rounded-md border px-1 py-1.5 text-center font-mono text-[11px] ${
                          cell.inCurrentMonth
                            ? cell.isCurrent
                              ? "border-violet-400/60 bg-violet-500/15 text-violet-200"
                              : "border-slate-800 bg-slate-900/70 text-slate-200"
                            : "border-slate-900 bg-slate-950/80 text-slate-600"
                        }`}
                      >
                        <div>{cell.day}</div>
                        {cell.isCurrent && (
                          <div className="mt-0.5 text-[8px] uppercase tracking-wide text-violet-300">
                            Hoy
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}

function Metric({
  label,
  value,
  valueClass,
  compact = false,
}: {
  label: string;
  value: string;
  valueClass?: string;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "min-w-0" : "min-w-[56px]"}>
      <div className="text-[9px] font-mono uppercase tracking-widest text-slate-500">{label}</div>
      <div className={`text-sm font-mono font-bold ${valueClass ?? "text-slate-200"}`}>{value}</div>
    </div>
  );
}

function CalendarSummaryCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-3">
      <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500">{label}</div>
      <div className={`mt-1 text-sm font-semibold ${accent}`}>{value}</div>
    </div>
  );
}

function getGameCalendarDate(simulationTimeMinutes: number) {
  const year = Math.floor(simulationTimeMinutes / SIMULATION_MINUTES_PER_YEAR);
  const minutesIntoYear =
    ((simulationTimeMinutes % SIMULATION_MINUTES_PER_YEAR) + SIMULATION_MINUTES_PER_YEAR) %
    SIMULATION_MINUTES_PER_YEAR;
  const dayOfYear =
    Math.min(
      GAME_DAYS_PER_YEAR,
      Math.floor((minutesIntoYear / SIMULATION_MINUTES_PER_YEAR) * GAME_DAYS_PER_YEAR) + 1
    );
  const monthIndex = Math.floor((dayOfYear - 1) / GAME_DAYS_PER_MONTH);
  const day = ((dayOfYear - 1) % GAME_DAYS_PER_MONTH) + 1;

  return {
    year,
    monthIndex,
    month: GAME_MONTHS[monthIndex],
    day,
    dayOfYear,
  };
}

function buildCalendarGrid(calendarDate: ReturnType<typeof getGameCalendarDate>) {
  const absoluteMonthIndex = calendarDate.year * GAME_MONTHS.length + calendarDate.monthIndex;
  const firstWeekday = absoluteMonthIndex * (GAME_DAYS_PER_MONTH % WEEKDAY_NAMES.length) % WEEKDAY_NAMES.length;
  const leadingDays = firstWeekday;
  const totalCells = Math.ceil((leadingDays + GAME_DAYS_PER_MONTH) / WEEKDAY_NAMES.length) * WEEKDAY_NAMES.length;
  const trailingDays = totalCells - leadingDays - GAME_DAYS_PER_MONTH;
  const previousMonthDayCount = GAME_DAYS_PER_MONTH;

  return [
    ...Array.from({ length: leadingDays }, (_, index) => ({
      day: previousMonthDayCount - leadingDays + index + 1,
      inCurrentMonth: false,
      isCurrent: false,
    })),
    ...Array.from({ length: GAME_DAYS_PER_MONTH }, (_, index) => ({
      day: index + 1,
      inCurrentMonth: true,
      isCurrent: index + 1 === calendarDate.day,
    })),
    ...Array.from({ length: trailingDays }, (_, index) => ({
      day: index + 1,
      inCurrentMonth: false,
      isCurrent: false,
    })),
  ];
}
