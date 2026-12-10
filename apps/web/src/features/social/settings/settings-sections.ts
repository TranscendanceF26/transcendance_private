// Owned by crew. The Settings page renders every other pillar's SettingsSection.
// registry.ts only defines the type, so we collect the lists here: plan and platform each export
// `settingsSections: SettingsSection[]` from their features/<pillar>/routes.tsx (a missing file or export is skipped).
// While a pillar has registered nothing, DEV builds show crew's stub of its sections (prototype sample data, nothing saved).
import type { SettingsSection } from '../../../app/registry';
import { DataStub } from './settings-stubs'; // TODO: replace with real settings sections
import { planSettingsSections } from '../../plan/settings'

type PillarModule = { settingsSections?: SettingsSection[] };

const collect = (mods: Record<string, PillarModule>) => Object.values(mods).flatMap((m) => m.settingsSections ?? []);

const platformStubs: SettingsSection[] = [{ id: 'stub-data', title: 'Your data', order: 30, element: DataStub }];

const dev = import.meta.env.DEV;
const all: SettingsSection[] = [
  ...planSettingsSections,
  ...platformStubs,
].sort((a, b) => a.order - b.order);

export function useSettingsSections(): SettingsSection[] {
  return all;
}
