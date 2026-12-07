// Voice call copy in the visitor's language. Flow follows the report's figure 8:
// call 900 (proposed short number) → speak in your language → Hayyak understands → confirm by voice → done.
// TODO: Yasser to review in 06-Demo/LANGUAGE_QA.md.
import type { AppLang } from './appText'

export const CALL_TEXT: Record<AppLang, {
  idleTitle: string
  idleSub: string
  call: string
  printed: string
  ringing: string
  free: string
  responding: string
  greet: string
  you: string
  listening: string
  mute: string
  speaker: string
  keypad: string
  end: string
  ended: string
}> = {
  id: {
    idleTitle: 'Telepon Hayyak',
    idleSub: 'Tanpa internet. Bicara dalam bahasa Anda.',
    call: 'Panggil 900',
    printed: 'Nomor ini juga tercetak di kartu grup Anda.',
    ringing: 'Memanggil…',
    free: 'Simulasi panggilan',
    responding: 'Hayyak menjawab…',
    greet: 'Halo, ini Hayyak. Silakan ceritakan masalah Anda.',
    you: 'Anda',
    listening: 'Mendengarkan…',
    mute: 'Bisu',
    speaker: 'Speaker',
    keypad: 'Tombol',
    end: 'Akhiri',
    ended: 'Panggilan selesai',
  },
  ur: {
    idleTitle: 'حیّاک کو کال کریں',
    idleSub: 'انٹرنیٹ کے بغیر۔ اپنی زبان میں بات کریں۔',
    call: '900 پر کال',
    printed: 'یہ نمبر آپ کے گروپ کارڈ پر بھی لکھا ہے۔',
    ringing: 'کال ہو رہی ہے…',
    free: 'ڈیمو کال',
    responding: 'حیّاک جواب دے رہا ہے…',
    greet: 'السلام علیکم، میں حیّاک ہوں۔ اپنا مسئلہ بتائیں۔',
    you: 'آپ',
    listening: 'سن رہا ہوں…',
    mute: 'خاموش',
    speaker: 'اسپیکر',
    keypad: 'کی پیڈ',
    end: 'ختم',
    ended: 'کال ختم ہو گئی',
  },
  en: {
    idleTitle: 'Call Hayyak',
    idleSub: 'No internet needed. Speak your language.',
    call: 'Call 900',
    printed: "It's also printed on your group card.",
    ringing: 'Calling…',
    free: 'Simulated call',
    responding: 'Hayyak is responding…',
    greet: "Hello, this is Hayyak. Tell me what's wrong.",
    you: 'You',
    listening: 'Listening…',
    mute: 'Mute',
    speaker: 'Speaker',
    keypad: 'Keypad',
    end: 'End',
    ended: 'Call ended',
  },
}

export const GREET_AR = 'مرحباً، معك حيّاك. أخبرني بمشكلتك.'

