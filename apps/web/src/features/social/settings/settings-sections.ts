// Owned by crew. The Settings page renders every other pillar's SettingsSection.
// registry.ts only defines the type, so we collect the lists here: plan and platform each export
// `settingsSections: SettingsSection[]`.
import type { SettingsSection } from '../../../app/registry';
import { planSettingsSections } from '../../plan/settings'
import { settingsSections } from '../../platform/routes';

const all: SettingsSection[] = [
  ...planSettingsSections,
  ...settingsSections,
].sort((a, b) => a.order - b.order);

export function useSettingsSections(): SettingsSection[] {
  return all;
}
