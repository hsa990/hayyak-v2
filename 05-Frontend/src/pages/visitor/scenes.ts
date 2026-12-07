// Where each visitor is when they use Hayyak, so the demo reads as a real trip, not a screen.
// Fictional people and situations, matched to the seed data (all on the operator's Umrah 15 days plan). Arabic, for the audience.
import type { Persona } from './personas'

export type Mood = 'home' | 'night' | 'evening' | 'day'

export interface Scene {
  place: string
  /** Local time shown on the phone's status bar */
  clock: string
  when: string
  situation: string
  mood: Mood
}

export const SCENES: Record<Persona['id'], { before: Scene; after: Scene }> = {
  siti: {
    before: { place: 'سورابايا، إندونيسيا · في البيت', clock: '20:15', when: 'قبل الرحلة بثلاثة أيام', situation: 'تجهّز شريحتها قبل أن تسافر، بلغتها وعلى إنترنت البيت.', mood: 'home' },
    after: { place: 'مطار الملك عبدالعزيز، جدة', clock: '02:40', when: 'هبطت للتو · عمرة 15 يوماً', situation: 'الشريحة لم تُفعّل بعد. لا خط سعودي، معها واي فاي المطار فقط.', mood: 'night' },
  },
  aslam: {
    before: { place: 'لاهور، باكستان · في البيت', clock: '22:05', when: 'قبل الرحلة بأسبوع', situation: 'يختار باقة تكفي رحلة العمرة كاملة قبل أن يسافر.', mood: 'home' },
    after: { place: 'فندق قرب الحرم، مكة', clock: '21:30', when: 'اليوم 9 من 15', situation: 'يريد أن يتصل بأهله الليلة، ورصيده على وشك النفاد.', mood: 'evening' },
  },
  budi: {
    before: { place: 'جاكرتا، إندونيسيا · في البيت', clock: '19:40', when: 'قبل الرحلة بخمسة أيام', situation: 'يجهّز شريحته قبل أن يسافر، بلغته.', mood: 'home' },
    after: { place: 'المدينة المنورة', clock: '16:05', when: 'اليوم 13 من 15', situation: 'يعود إلى بلده بعد يومين، والإنترنت توقف فجأة.', mood: 'day' },
  },
}
