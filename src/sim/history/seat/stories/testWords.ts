// Throne stories: names for a story's words outside a history (the tests of the story files).
import type { StoryWords } from './types.ts'

/** Words for a card outside a history. */
export const plainWords: StoryWords = {
  year: 800, us: 'Tarsa', capital: 'Oru', ruler: 'Queen Asha', name: 'Asha', female: true, age: 9, before: 'King Belo', he: 'she', him: 'her', his: 'her',
  pronouns: (f) => (f ? { he: 'she', him: 'her', his: 'her' } : { he: 'he', him: 'him', his: 'his' }),
  kin: () => 'Tarn', crowned: () => 'Tarn', stranger: () => 'Odo', realm: () => 'Vosk', town: () => 'Rilko', general: () => 'Hesk', pick: (_s, xs) => xs[0],
}
