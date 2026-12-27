import { X, RotateCcw } from 'lucide-react';
import { VARIANT_INFO } from '../game/constants.ts';
import { TRANSLATIONS } from '../game/i18n.ts';
import type {
  Difficulty,
  GameMode,
  GameVariant,
  HudSnapshot,
  Player,
  RuleConfig,
} from '../game/types.ts';

export type DrawerTab = 'settings' | 'history' | 'rules' | 'stats';

interface SideDrawerProps {
  open: boolean;
  tab: DrawerTab;
  snapshot: HudSnapshot;
  onClose: () => void;
  onTabChange: (tab: DrawerTab) => void;
  onModeChange: (mode: GameMode) => void;
  onHumanSideChange: (side: Player) => void;
  onDifficultyChange: (difficulty: Difficulty) => void;
  onVariantChange: (variant: GameVariant) => void;
  onUpdateRules: (partial: Partial<RuleConfig>) => void;
  onToggleCoords: (show: boolean) => void;
  onToggleValidTargets: (show: boolean) => void;
  onToggleNatureAnimations: (show: boolean) => void;
  onResetStats: () => void;
}

export function SideDrawer({
  open,
  tab,
  snapshot,
  onClose,
  onTabChange,
  onModeChange,
  onHumanSideChange,
  onDifficultyChange,
  onVariantChange,
  onUpdateRules,
  onToggleCoords,
  onToggleValidTargets,
  onToggleNatureAnimations,
  onResetStats,
}: SideDrawerProps) {
  if (!open) return null;

  const t = TRANSLATIONS[snapshot.language];
  const tabs: Array<{ id: DrawerTab; label: string }> = [
    { id: 'settings', label: t.tabSetup },
    { id: 'history', label: t.tabNotation },
    { id: 'rules', label: t.tabRules },
    { id: 'stats', label: t.tabStats },
  ];

  // Group notation into numbered move rows
  const moveRows: Array<{
    num: number;
    light?: string;
    dark?: string;
    lightMill?: boolean;
    darkMill?: boolean;
  }> = [];
  for (const m of snapshot.moveHistory) {
    if (m.player === 'light') {
      moveRows.push({
        num: moveRows.length + 1,
        light: m.notation,
        lightMill: m.millLines.length > 0,
      });
    } else if (moveRows.length === 0) {
      moveRows.push({
        num: 1,
        dark: m.notation,
        darkMill: m.millLines.length > 0,
      });
    } else {
      const last = moveRows[moveRows.length - 1];
      if (!last.dark) {
        last.dark = m.notation;
        last.darkMill = m.millLines.length > 0;
      } else {
        moveRows.push({
          num: moveRows.length + 1,
          dark: m.notation,
          darkMill: m.millLines.length > 0,
        });
      }
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/45"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={
        tab === 'settings'
          ? t.titleSetup
          : tab === 'history'
          ? t.titleNotation
          : tab === 'rules'
          ? t.titleRules
          : t.titleStats
      }
    >
      <aside
        className="hud-surface relative flex h-full w-full max-w-[390px] flex-col text-[#f4ede2]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#dab986]/20 px-5 py-4">
          <h2 className="font-display text-2xl font-semibold tracking-wide text-[#f6e8ce]">
            {tab === 'settings'
              ? t.titleSetup
              : tab === 'history'
              ? t.titleNotation
              : tab === 'rules'
              ? t.titleRules
              : t.titleStats}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-md text-[#ccb99b] transition-colors hover:bg-white/10 hover:text-[#fff5e4] focus-visible:outline-2 focus-visible:outline-[#d9b166]"
            aria-label={t.closePanel}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="flex gap-1 border-b border-[#dab986]/15 px-4 py-2.5">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`flex-1 whitespace-nowrap rounded-md px-2 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#d9b166] ${
                tab === item.id
                  ? 'bg-[#d9b166] text-[#1d140e]'
                  : 'text-[#cdb999] hover:bg-white/5 hover:text-[#f6e8ce]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="wood-scroll flex-1 overflow-y-auto px-5 py-5 text-sm">
          {tab === 'settings' && (
            <div className="space-y-6">
              <section className="space-y-2.5">
                <p className="text-xs font-medium text-[#cbb48f]">{t.opponentMode}</p>
                <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-black/25 p-1">
                  {(
                    [
                      ['pvai', t.modePvai],
                      ['pvp', t.modePvp],
                      ['aivai', t.modeAivai],
                    ] as Array<[GameMode, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onModeChange(val)}
                      className={`whitespace-nowrap rounded-md py-2 text-xs font-medium transition-colors ${
                        snapshot.mode === val
                          ? 'bg-[#e2c286] text-[#1c130d]'
                          : 'text-[#c9b494] hover:text-[#f7ead4]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </section>

              {snapshot.mode === 'pvai' && (
                <section className="space-y-2.5">
                  <p className="text-xs font-medium text-[#cbb48f]">{t.yourPieces}</p>
                  <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-black/25 p-1">
                    {(
                      [
                        ['light', t.whiteFirst],
                        ['dark', t.blackSecond],
                      ] as Array<[Player, string]>
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => onHumanSideChange(val)}
                        className={`whitespace-nowrap rounded-md py-2 text-xs font-medium transition-colors ${
                          snapshot.humanSide === val
                            ? 'bg-[#e2c286] text-[#1c130d]'
                            : 'text-[#c9b494] hover:text-[#f7ead4]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-[#a99474]">
                    {snapshot.humanSide === 'light'
                      ? t.youStartWhiteHint
                      : t.snowWhiteStartsWhiteHint}
                  </p>
                </section>
              )}

              {snapshot.mode !== 'pvp' && (
                <section className="space-y-2.5">
                  <p className="text-xs font-medium text-[#cbb48f]">{t.aiStrength}</p>
                  <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-black/25 p-1">
                    {(
                      [
                        ['novice', t.difficultyLabels.novice],
                        ['club', t.difficultyLabels.club],
                        ['master', t.difficultyLabels.master],
                      ] as Array<[Difficulty, string]>
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => onDifficultyChange(val)}
                        className={`whitespace-nowrap rounded-md py-2 text-xs font-medium transition-colors ${
                          snapshot.difficulty === val
                            ? 'bg-[#e2c286] text-[#1c130d]'
                            : 'text-[#c9b494] hover:text-[#f7ead4]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              <section className="space-y-2.5">
                <p className="text-xs font-medium text-[#cbb48f]">{t.variant}</p>
                <div className="space-y-1.5">
                  {(['classic9', 'lasker10', 'morabaraba12'] as GameVariant[]).map((v) => {
                    const info = VARIANT_INFO[v];
                    const localized = t.variants[v];
                    const active = snapshot.rules.variant === v;
                    return (
                      <button
                        key={v}
                        type="button"
                        onClick={() => onVariantChange(v)}
                        className={`w-full rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                          active
                            ? 'border-[#d9b166] bg-[#d9b166]/14 text-[#f8ecd6]'
                            : 'border-[#dab986]/15 bg-black/15 text-[#cbb698] hover:border-[#dab986]/35'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-medium text-sm">{localized.name}</span>
                          <span className="font-mono-tabular whitespace-nowrap text-[11px] text-[#cbb48f]">
                            {t.menSuffix(info.pieces)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#b9a384]">
                          {localized.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-3 border-t border-[#dab986]/15 pt-4">
                <p className="text-xs font-medium text-[#cbb48f]">{t.houseRules}</p>
                <ToggleRow
                  label={t.ruleFlying}
                  checked={snapshot.rules.allowFlying}
                  onChange={(v) => onUpdateRules({ allowFlying: v })}
                />
                <ToggleRow
                  label={t.ruleBreakMill}
                  checked={snapshot.rules.allowCaptureFromMillWhenAllInMill}
                  onChange={(v) => onUpdateRules({ allowCaptureFromMillWhenAllInMill: v })}
                />
                <ToggleRow
                  label={t.ruleThreefold}
                  checked={snapshot.rules.enableThreefoldRepetition}
                  onChange={(v) => onUpdateRules({ enableThreefoldRepetition: v })}
                />
                <ToggleRow
                  label={t.ruleFiftyMove}
                  checked={snapshot.rules.enableFiftyMoveDraw}
                  onChange={(v) => onUpdateRules({ enableFiftyMoveDraw: v })}
                />
                <ToggleRow
                  label={t.ruleCoords}
                  checked={snapshot.showCoordinates}
                  onChange={onToggleCoords}
                />
                <ToggleRow
                  label={t.ruleValidTargets}
                  checked={snapshot.showValidTargets}
                  onChange={onToggleValidTargets}
                />
                <ToggleRow
                  label={t.ruleNatureAnimations}
                  checked={snapshot.showNatureAnimations}
                  onChange={onToggleNatureAnimations}
                />
              </section>
            </div>
          )}

          {tab === 'history' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-[#dab986]/15 pb-3 text-xs text-[#cbb48f]">
                <span>{t.movesCount}: {snapshot.moveHistory.length}</span>
                <span>{t.fiftyMoveClock}: {snapshot.halfMoveClock}/50</span>
                <span>{t.repeatMax}: {snapshot.positionRepeatMax}/3</span>
              </div>

              {moveRows.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#b9a384]">
                  {t.noMovesYet}
                </p>
              ) : (
                <table className="w-full text-left font-mono-tabular text-xs">
                  <thead>
                    <tr className="border-b border-[#dab986]/15 text-[#b9a384]">
                      <th className="w-10 py-2 font-normal">#</th>
                      <th className="py-2 font-normal">{t.white}</th>
                      <th className="py-2 font-normal">{t.black}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {moveRows.map((row) => (
                      <tr
                        key={row.num}
                        className="border-b border-white/5 last:border-b-0"
                      >
                        <td className="py-2 text-[#9e896d]">{row.num}.</td>
                        <td
                          className={`py-2 ${
                            row.lightMill ? 'font-medium text-[#f7c95e]' : 'text-[#efe2cc]'
                          }`}
                        >
                          {row.light ?? '—'}
                        </td>
                        <td
                          className={`py-2 ${
                            row.darkMill ? 'font-medium text-[#f7c95e]' : 'text-[#d9c5a6]'
                          }`}
                        >
                          {row.dark ?? ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              <p className="border-t border-[#dab986]/15 pt-3 text-[11px] leading-relaxed text-[#a89275]">
                {t.notationKey} <span className="font-mono-tabular text-[#d9c5a6]">d4</span> {t.keyPlace} ·{' '}
                <span className="font-mono-tabular text-[#d9c5a6]">a4-b4</span> {t.keySlide} ·{' '}
                <span className="font-mono-tabular text-[#d9c5a6]">c3~g7</span> {t.keyFly} ·{' '}
                <span className="font-mono-tabular text-[#d9c5a6]">!</span> {t.keyMill} ·{' '}
                <span className="font-mono-tabular text-[#d9c5a6]">!!</span> {t.keyDoubleMill} ·{' '}
                <span className="font-mono-tabular text-[#d9c5a6]">×e5</span> {t.keyCapture}.
              </p>
            </div>
          )}

          {tab === 'rules' && (
            <div className="space-y-5 leading-relaxed text-[#dcd0bc]">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#f3dfb9]">
                  {t.rulesObjectiveTitle}
                </h3>
                <p className="mt-1 text-xs text-[#cab596]">
                  {t.rulesObjectiveBody}
                </p>
              </div>

              <div className="space-y-2 border-t border-[#dab986]/15 pt-4">
                <h3 className="font-display text-lg font-semibold text-[#f3dfb9]">
                  {t.rulesPhasesTitle}
                </h3>
                <p className="text-xs text-[#cab596]">
                  <strong className="text-[#f4e5c8]">{t.rulesPhase1Title}</strong> {t.rulesPhase1Body}
                </p>
                <p className="text-xs text-[#cab596]">
                  <strong className="text-[#f4e5c8]">{t.rulesPhase2Title}</strong> {t.rulesPhase2Body}
                </p>
                <p className="text-xs text-[#cab596]">
                  <strong className="text-[#f4e5c8]">{t.rulesPhase3Title}</strong> {t.rulesPhase3Body}
                </p>
              </div>

              <div className="space-y-2 border-t border-[#dab986]/15 pt-4">
                <h3 className="font-display text-lg font-semibold text-[#f3dfb9]">
                  {t.rulesMillsTitle}
                </h3>
                <p className="text-xs text-[#cab596]">
                  {t.rulesMillsBody1}
                </p>
                <p className="text-xs text-[#cab596]">
                  {t.rulesMillsBody2Prefix}
                  <strong className="text-[#f4e5c8]">{t.rulesMillsBody2Strong}</strong>
                  {t.rulesMillsBody2Suffix}
                </p>
              </div>

              <div className="space-y-2 border-t border-[#dab986]/15 pt-4">
                <h3 className="font-display text-lg font-semibold text-[#f3dfb9]">
                  {t.rulesShortcutsTitle}
                </h3>
                <div className="grid grid-cols-2 gap-y-1.5 text-xs text-[#cab596]">
                  <span>{t.shortcutUndoRedo}</span>
                  <span className="font-mono-tabular text-right text-[#f4e5c8]">U / Y</span>
                  <span>{t.shortcutHint}</span>
                  <span className="font-mono-tabular text-right text-[#f4e5c8]">H</span>
                  <span>{t.shortcutCamera}</span>
                  <span className="font-mono-tabular text-right text-[#f4e5c8]">C</span>
                  <span>{t.shortcutDock}</span>
                  <span className="font-mono-tabular text-right text-[#f4e5c8]">D</span>
                  <span>{t.shortcutMute}</span>
                  <span className="font-mono-tabular text-right text-[#f4e5c8]">M</span>
                  <span>{t.shortcutNew}</span>
                  <span className="font-mono-tabular text-right text-[#f4e5c8]">R</span>
                </div>
              </div>
            </div>
          )}

          {tab === 'stats' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-x-6 gap-y-4 border-b border-[#dab986]/15 pb-5">
                <StatCell label={t.statGames} value={snapshot.stats.gamesPlayed} />
                <StatCell label={t.statDraws} value={snapshot.stats.draws} />
                <StatCell label={t.statWhiteWins} value={snapshot.stats.winsLight} />
                <StatCell label={t.statBlackWins} value={snapshot.stats.winsDark} />
                <StatCell label={t.statPlayerWins} value={snapshot.stats.playerWins} />
                <StatCell label={t.statAiWins} value={snapshot.stats.aiWins} />
                <StatCell label={t.statCurrentStreak} value={snapshot.stats.currentStreak} />
                <StatCell label={t.statBestStreak} value={snapshot.stats.bestStreak} />
                <StatCell label={t.statMills} value={snapshot.stats.millsFormed} />
                <StatCell label={t.statDoubleMills} value={snapshot.stats.doubleMills} />
              </div>

              <button
                type="button"
                onClick={onResetStats}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#dab986]/25 py-2.5 text-xs font-medium text-[#d9c4a3] transition-colors hover:bg-white/5 hover:text-[#fff4e0]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t.resetRecord}
              </button>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 text-xs text-[#dfd1ba]">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[#d9b166] ${
          checked ? 'bg-[#d9b166]' : 'bg-white/15'
        }`}
      >
        <span
          className={`block h-3.5 w-3.5 rounded-full bg-[#1b140e] transition-transform ${
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          }`}
        />
      </button>
    </label>
  );
}

function StatCell({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-[11px] text-[#baa485]">{label}</p>
      <p className="font-mono-tabular mt-0.5 text-2xl font-medium text-[#f6e8ce]">
        {value}
      </p>
    </div>
  );
}
