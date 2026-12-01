import { N, R1, R2, R3, TOL, TYPE_COLORS, TYPE_NAMES } from "../game/model";
import { IconClose } from "./Icons";

function Rule({ color, title, range, children }: { color: string; title: string; range: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-1.5 h-3 w-3 shrink-0 rounded-full" style={{ background: color }} />
      <div>
        <div className="text-[14px] font-semibold text-[#1f2937]">
          {title} <span className="tnum font-normal text-[#6b7280]">({range})</span>
        </div>
        <p className="mt-0.5 text-[13px] leading-relaxed text-[#374151]">{children}</p>
      </div>
    </div>
  );
}

export function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1f2937]/40 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-[660px] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[20px] font-semibold text-[#1f2937]">Как это работает</h2>
            <p className="text-[13px] text-[#6b7280]">прототип · три типа настройки · всё действует только в будущее</p>
          </div>
          <button onClick={onClose} className="cursor-pointer rounded-lg p-1.5 text-[#6b7280] hover:bg-[#f0efea] hover:text-[#1f2937]" aria-label="Закрыть">
            <IconClose />
          </button>
        </div>

        <p className="mb-4 text-[13px] leading-relaxed text-[#374151]">
          Цель — привести <b>текущую</b> кривую к <b>целевой</b> во всех {N} точках (|Δ| ≤ {TOL}). Начальная кривая — случайная; целевая построена из случайных
          значений трёх настроек, поэтому достижима точно. Слайдеры стоят под точками; каждая настройка распространяется только вперёд.
        </p>

        <div className="flex flex-col gap-4">
          <Rule color={TYPE_COLORS.v1} title={TYPE_NAMES.v1} range={`${R1.min}…+${R1.max}`}>
            В своей точке сдвигает кривую на полное значение сразу (на графике — оранжевая стрелка). За 3 шага спадает примерно в 10 раз, после остаётся
            постоянный хвост 10% значения — навсегда. Сильна «здесь и сейчас», но далеко не дотягивается.
          </Rule>
          <Rule color={TYPE_COLORS.v2} title={TYPE_NAMES.v2} range={`${R2.min}…+${R2.max}`}>
            В своей точке эффекта нет. Со следующей появляется растущий тренд (0.05·d) и колебания с растущей амплитудой — действует далеко и сильно, но
            «качает» кривую всё сильнее. Выравнивает текущий оптимум ценой расхождения после.
          </Rule>
          <Rule color={TYPE_COLORS.s} title={TYPE_NAMES.s} range={`${R3.min}…${R3.max}`}>
            Со следующей точки фиксирует накопленный сдвиг: всё настроенное раньше продолжает действовать постоянным уровнем, затухания и колебания
            прекращаются. Значение — доля фиксации (1 = полностью). Гасит биения и удерживает достигнутое.
          </Rule>
        </div>

        <div className="mt-5 rounded-xl bg-[#f7f6f2] p-4 text-[13px] leading-relaxed text-[#374151]">
          <div className="mb-1 font-semibold text-[#1f2937]">Управление</div>
          <ul className="flex flex-col gap-1">
            <li>
              <b>A</b> — выровнять выбранную точку 1й (если не хватает диапазона, игра подскажет), <b>[</b> / <b>]</b> — предыдущая / следующая точка.
            </li>
            <li>Слайдер — перетаскивание; стрелки — точный шаг, Home/End — пределы, двойной клик — сброс в 0.</li>
            <li>Клик по точке или колонке выбирает её; в панели справа можно ввести точное значение.</li>
          </ul>
        </div>
        <div className="mt-3 rounded-xl bg-[#f7f6f2] p-4 text-[13px] leading-relaxed text-[#374151]">
          <div className="mb-1 font-semibold text-[#1f2937]">Вклад настроек</div>
          Внизу — вклад каждой настройки (сдвиг относительно начальной кривой); серый пунктир — требуемый суммарный сдвиг (цель − начальная). Когда три вклада
          в сумме дают серую линию, кривые совпадают. «Проверка» справа показывает, можно ли совпасть без 3й настройки.
        </div>

        <div className="mt-5 flex justify-end">
          <button
            onClick={onClose}
            className="h-9 cursor-pointer rounded-lg bg-[#1f2937] px-4 text-[13px] font-medium text-white hover:bg-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f2937]/30"
          >
            Понятно
          </button>
        </div>
      </div>
    </div>
  );
}
