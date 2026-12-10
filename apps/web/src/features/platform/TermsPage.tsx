// Owned by platform. The Terms of Service, from the prototype (#v-terms), linked in the footer.
import { LegalPage, type LegalSection } from './LegalPage';

export const TERMS: LegalSection[] = [
  {
    title: 'Not medical advice',
    body: 'Stepzero gives general fitness and nutrition guidance. It is not a medical service and does not replace a doctor, dietitian or physiotherapist. Stop any exercise that causes pain and seek advice. If you have a medical condition, are pregnant, or have a history of eating disorders, talk to a professional before following any calorie target.',
  },
  { title: 'Who can use it', body: 'You must be 18 or older. One account per person; keep your password private.' },
  {
    title: 'How plans are made',
    body: "Plans follow a coaching method used with its author's permission. Targets come from rules applied to your logs (weight trend, steps, workouts). Calorie targets never go below an estimate of your basal needs. AI suggestions are checked by these rules but can be wrong: use your judgment.",
  },
  { title: 'Friends and messages', body: 'Be respectful. You can remove a friend or block a user at any time. We may suspend accounts that harass others.' },
  { title: 'Shopping', body: "Prices in the basket are estimates. Purchases happen on the retailer's service, under its terms. Check allergens on product labels." },
  { title: 'Changes and termination', body: 'We may update these terms and will tell you in the app. You can close your account at any time.' },
];

export function TermsPage() {
  return <LegalPage title="Terms of Service" word="TERMS" sections={TERMS} />;
}
