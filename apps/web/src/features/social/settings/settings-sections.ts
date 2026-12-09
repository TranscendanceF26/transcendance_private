// Owned by crew. The Settings page renders every other pillar's SettingsSection (plan: "Your plan", platform: "Your data").
// registry.ts only defines the type, so we collect the lists here: each of those pillars exports
// `settingsSections: SettingsSection[]` from its features/<pillar>/routes.tsx. A missing file or export is simply skipped.
import type { SettingsSection } from '../../../app/registry';

type PillarModule = { settingsSections?: SettingsSection[] };

const modules = import.meta.glob<PillarModule>(['../plan/routes.tsx', '../platform/routes.tsx'], { eager: true });

const all: SettingsSection[] = Object.values(modules)
  .flatMap((m) => m.settingsSections ?? [])
  .sort((a, b) => a.order - b.order);

export function useSettingsSections(): SettingsSection[] {
  return all;
}
