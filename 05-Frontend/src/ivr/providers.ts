// Saudi providers shown on the IVR pages. Logos are the public-domain text logos already in public/logos
// (Wikimedia Commons, see public/credits.html); Lebara and Salam appear as names only.
// Showing them implies no partnership and no live integration: every operator connection here is simulated.
/** Shown next to every operator name or logo: the judges include these operators' own people */
export const DEMO_ONLY = { ar: 'للعرض فقط · لا شراكة ولا تكامل', en: 'Demo only · no partnership or integration' }
export interface Provider { id: string; name: string; logo?: string; color?: string }
export const PROVIDERS: Provider[] = [
  { id: 'stc', name: 'stc', logo: 'logos/stc.svg' },
  { id: 'mobily', name: 'Mobily', logo: 'logos/mobily.svg' },
  { id: 'zain', name: 'Zain', logo: 'logos/zain.svg' },
  { id: 'virgin', name: 'Virgin Mobile', logo: 'logos/virgin.svg' },
  { id: 'lebara', name: 'Lebara' },
  { id: 'salam', name: 'Salam Mobile' },
]
