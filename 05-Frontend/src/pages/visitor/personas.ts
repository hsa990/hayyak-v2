import { PERSONAS } from '../../shared/types'
import type { AppLang } from './appText'

export interface Persona {
  id: keyof typeof PERSONAS
  name: string
  msisdn: string
  flag: string
  /** The visitor's language: the app's whole UI is in it */
  lang: AppLang
  /** Sample messages from 06-Demo / 05-Frontend README, offered in order as "try" chips */
  samples: string[]
  /** Demo only: days left on the plan, to show the departure reminder.
   *  TODO: replace with the line's plan expiry once the contract has one (Obai / Riyadh). */
  planDaysLeft?: number
}

export const PERSONA_LIST: Persona[] = [
  { id: 'siti', name: 'Siti Rahayu', msisdn: PERSONAS.siti, flag: '🇮🇩', lang: 'id', samples: ['Kartu SIM saya tidak bisa dipakai', 'Sudah'] },
  { id: 'aslam', name: 'Muhammad Aslam', msisdn: PERSONAS.aslam, flag: '🇵🇰', lang: 'ur', samples: ['میرا بیلنس ختم ہو گیا ہے', 'جی'] },
  { id: 'budi', name: 'Budi Santoso', msisdn: PERSONAS.budi, flag: '🇮🇩', lang: 'id', samples: ['internet tidak jalan'], planDaysLeft: 2 },
]
