// Owned by platform. The Privacy Policy, from the prototype (#v-privacy), linked in the footer.
import { LegalPage, type LegalSection } from './LegalPage';

export const PRIVACY: LegalSection[] = [
  { title: 'Who we are', body: 'Stepzero is a student project built at 42. Its team acts as data controller for the data described here. Contact: privacy@stepzero.example.' },
  {
    title: 'What we collect',
    body: 'Account data (email, hashed password). Profile data you give at onboarding: age, sex, height, weight, goal, activity, training availability, equipment, food preferences, allergies, budget. Daily logs: weight, steps, workouts, meal adherence. Messages you send to the AI coach and to friends. Health-related answers are special-category data under GDPR article 9 and are processed only with your explicit consent, given at onboarding and withdrawable at any time.',
  },
  { title: 'Why', body: 'Only to build and adapt your training and meal plan, compute your targets and shopping list, and show your progress. We do not sell data, show ads, or use your data to train AI models.' },
  { title: 'Friends', body: "Friends you accept see your streak, your online status and whether you hit today's targets. They never see your weight, calories or health answers." },
  { title: 'AI processing', body: 'Your coach messages and the relevant parts of your profile are sent to an AI model provider to generate answers and adapt your plan. You can delete any remembered item in Settings.' },
  {
    title: 'Claude and Carrefour',
    body: "If you connect Stepzero to Claude, Claude can read your plan and shopping list after you sign in to authorise it. Orders are placed by you, through Carrefour's own service, under Carrefour's terms. We never see payment details.",
  },
  { title: 'Emails', body: 'We email you only about your account: for example when you download your data or delete your account.' },
  { title: 'Retention', body: 'Data is kept while your account is active. Deleting your account erases your data within 30 days, backups included.' },
  {
    title: 'Your rights',
    body: 'Access, rectification, export (Settings, Download my data), erasure (Settings, Delete my account), restriction and objection. You can complain to your data protection authority (CNIL in France).',
  },
  { title: 'Security', body: 'HTTPS everywhere, salted password hashes, secrets outside the code, access limited to your own data.' },
];

export function PrivacyPage() {
  return <LegalPage title="Privacy Policy" word="GDPR" sections={PRIVACY} />;
}
