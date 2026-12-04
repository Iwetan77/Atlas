import { Redirect } from 'expo-router';

// The website shows /onboarding while a new account is being set up. Opened again once that's done
// (a reload, a bookmark), it goes home.
export default function Onboarding() {
  return <Redirect href="/" />;
}
