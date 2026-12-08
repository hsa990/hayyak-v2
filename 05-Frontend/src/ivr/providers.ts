// Saudi providers shown on the IVR pages. Logos are the public-domain text logos already in public/logos
// (Wikimedia Commons, see public/credits.html); Lebara and Salam appear as names only.
// Showing them implies no partnership and no live integration: every operator connection here is simulated.
export interface Provider { id: string; name: string; logo?: string; color?: string }
export const PROVIDERS: Provider[] = [
  { id: 'stc', name: 'stc', logo: 'logos/stc.svg' },
  { id: 'mobily', name: 'Mobily', logo: 'logos/mobily.svg' },
  { id: 'zain', name: 'Zain', logo: 'logos/zain.svg' },
  { id: 'virgin', name: 'Virgin Mobile', logo: 'logos/virgin.svg' },
  { id: 'lebara', name: 'Lebara' },
  { id: 'salam', name: 'Salam Mobile' },
]
