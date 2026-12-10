// Owned by crew. The Settings page renders every other pillar's SettingsSection.
// registry.ts only defines the type, so we collect the lists here: plan and platform each export
// `settingsSections: SettingsSection[]` from their features/<pillar>/routes.tsx (a missing file or export is skipped).
// While a pillar has registered nothing, DEV builds show crew's stub of its sections (prototype sample data, nothing saved).
import type { SettingsSection } from '../../../app/registry';
import { DataStub, MemoryStub, PlanStub } from './settings-stubs'; // TODO: replace with real settings sections

type PillarModule = { settingsSections?: SettingsSection[] };

const collect = (mods: Record<string, PillarModule>) => Object.values(mods).flatMap((m) => m.settingsSections ?? []);

const planSections = collect(import.meta.glob<PillarModule>('../../plan/routes.tsx', { eager: true }));
const platformSections = collect(import.meta.glob<PillarModule>('../../platform/routes.tsx', { eager: true }));

const planStubs: SettingsSection[] = [
  { id: 'stub-plan', title: 'Your plan', order: 10, element: PlanStub },
  { id: 'stub-memory', title: 'What the coach remembers', order: 20, element: MemoryStub },
];
const platformStubs: SettingsSection[] = [{ id: 'stub-data', title: 'Your data', order: 30, element: DataStub }];

const dev = import.meta.env.DEV;
const all: SettingsSection[] = [
  ...(planSections.length ? planSections : dev ? planStubs : []),
  ...(platformSections.length ? platformSections : dev ? platformStubs : []),
].sort((a, b) => a.order - b.order);

export function useSettingsSections(): SettingsSection[] {
  return all;
}
