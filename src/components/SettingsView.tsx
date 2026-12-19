import { Moon, Music, Smartphone, Sun, Volume2 } from 'lucide-react';
import { BOARD_THEMES, SNAKE_SKINS } from '../config/assets';
import { soundEngine } from '../audio/soundEngine';
import type {
  BoardThemeId,
  DpadVisibility,
  GameSettings,
  SensitivityId,
  SnakeSkinId,
  SpeedPresetId,
} from '../types/game';

interface SettingsViewProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
  icon,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 text-slate-500 dark:text-slate-400">{icon}</div>
        <div>
          <div className="text-sm font-semibold text-slate-900 dark:text-white">{label}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">{description}</div>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
          checked ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-white/15'
        }`}
      >
        <span
          className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsView({ settings, onUpdateSettings }: SettingsViewProps) {
  const boardThemeList = Object.values(BOARD_THEMES);
  const skinList = Object.values(SNAKE_SKINS);

  return (
    <section className="mx-auto w-full max-w-4xl px-4 pb-16 pt-6 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
        Settings
      </h1>
      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
        Customize audio, controls, visuals, and skins. All preferences save automatically on this device.
      </p>

      {/* Audio & haptics */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white px-6 py-2 dark:border-white/10 dark:bg-[#0D1217]">
        <div className="divide-y divide-slate-200 dark:divide-white/10">
          <ToggleRow
            label="Sound Effects"
            description="Arcade pickup chimes, UI ticks, collision drops, and fanfares."
            checked={settings.sfxEnabled}
            onChange={(next) => {
              onUpdateSettings({ sfxEnabled: next });
              if (next) soundEngine.playClick();
            }}
            icon={<Volume2 className="h-4 w-4" aria-hidden="true" />}
          />
          <ToggleRow
            label="Background Music"
            description="Subtle synthesized arcade loop during active sessions."
            checked={settings.musicEnabled}
            onChange={(next) => {
              soundEngine.unlock();
              onUpdateSettings({ musicEnabled: next });
            }}
            icon={<Music className="h-4 w-4" aria-hidden="true" />}
          />
          <ToggleRow
            label="Vibration Feedback"
            description="Short tactile pulses on food pickups and collisions on supported phones."
            checked={settings.vibrationEnabled}
            onChange={(next) => {
              onUpdateSettings({ vibrationEnabled: next });
              if (next) soundEngine.vibrate(25);
            }}
            icon={<Smartphone className="h-4 w-4" aria-hidden="true" />}
          />
        </div>
      </div>

      {/* Appearance & Gameplay controls */}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#0D1217]">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Interface Theme</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Switch between dark arcade and crisp daylight contrast.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onUpdateSettings({ theme: 'dark' });
              }}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
                settings.theme === 'dark'
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5'
              }`}
            >
              <Moon className="h-4 w-4" aria-hidden="true" /> Dark
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onUpdateSettings({ theme: 'light' });
              }}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
                settings.theme === 'light'
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5'
              }`}
            >
              <Sun className="h-4 w-4" aria-hidden="true" /> Light
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#0D1217]">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Game Speed Preset</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Tunes baseline movement pace across all modes.
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {(
              [
                { id: 'chill', label: 'Chill' },
                { id: 'standard', label: 'Standard' },
                { id: 'turbo', label: 'Turbo' },
              ] as Array<{ id: SpeedPresetId; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onUpdateSettings({ speedPreset: opt.id });
                }}
                className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
                  settings.speedPreset === opt.id
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#0D1217]">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Swipe Sensitivity</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Distance required to register a touch swipe on the board.
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {(
              [
                { id: 'low', label: 'Low' },
                { id: 'medium', label: 'Medium' },
                { id: 'high', label: 'High' },
              ] as Array<{ id: SensitivityId; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onUpdateSettings({ sensitivity: opt.id });
                }}
                className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
                  settings.sensitivity === opt.id
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#0D1217]">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">On-Screen D-Pad</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Control visibility of directional touch buttons below the board.
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {(
              [
                { id: 'auto', label: 'Mobile' },
                { id: 'always', label: 'Always' },
                { id: 'off', label: 'Hidden' },
              ] as Array<{ id: DpadVisibility; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onUpdateSettings({ dpadMode: opt.id });
                }}
                className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
                  settings.dpadMode === opt.id
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Board themes */}
      <div className="mt-8">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Board Themes
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {boardThemeList.map((theme) => {
            const active = settings.boardTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onUpdateSettings({ boardTheme: theme.id as BoardThemeId });
                }}
                className={`rounded-2xl border p-4 text-left transition ${
                  active
                    ? 'border-emerald-500 bg-emerald-500/[0.07]'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-[#0D1217] dark:hover:border-white/25'
                }`}
              >
                <div
                  className="mb-3 flex h-12 items-center justify-center gap-2 rounded-xl border"
                  style={{
                    backgroundColor: theme.bg,
                    borderColor: theme.wallColor,
                  }}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: theme.foodColor, boxShadow: `0 0 8px ${theme.foodGlow}` }}
                  />
                  <span
                    className="h-3 w-3 rotate-45"
                    style={{ backgroundColor: theme.bonusColor, boxShadow: `0 0 8px ${theme.bonusGlow}` }}
                  />
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">{theme.name}</div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {theme.description}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Snake skin collection */}
      <div className="mt-8">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Snake Skins
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {skinList.map((skin) => {
            const active = settings.snakeSkin === skin.id;
            return (
              <button
                key={skin.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onUpdateSettings({ snakeSkin: skin.id as SnakeSkinId });
                }}
                className={`rounded-2xl border p-4 text-left transition ${
                  active
                    ? 'border-emerald-500 bg-emerald-500/[0.07]'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-[#0D1217] dark:hover:border-white/25'
                }`}
              >
                <div className="mb-3 flex h-10 items-center justify-center rounded-xl bg-slate-950 px-3">
                  <div
                    className={`h-3.5 w-full ${skin.pixelated ? 'rounded-none' : 'rounded-full'}`}
                    style={{
                      background: `linear-gradient(90deg, ${skin.bodyEnd} 0%, ${skin.bodyStart} 60%, ${skin.headColor} 100%)`,
                      boxShadow: `0 0 12px ${skin.glowColor}`,
                    }}
                  />
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">{skin.name}</div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {skin.description}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
